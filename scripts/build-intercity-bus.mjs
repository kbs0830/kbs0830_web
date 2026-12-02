// 西部幹線國道客運整理腳本（2026-12-02）：交通部「公路客運」開放資料（TDX／PTX 運輸資料流通服務，政府資料開放授權條款第 1 版）
// → public/intercity-bus/west.json（網站直接讀這份，不在執行時打 API）。
// 用法：node scripts/build-intercity-bus.mjs   （要網路；不寫入任何金鑰——這個端點不用金鑰）
//
// 資料來源：舊版 PTX 端點 https://ptx.transportdata.tw/MOTC/v2/Bus/{Route,StopOfRoute,Schedule}/InterCity
//   （2026-12-02 實測匿名可用；新版 tdx.transportdata.tw/api/basic 要金鑰，回 401。哪天舊端點下線，這支就要換成帶金鑰的版本）
// 做法：
//  1. 每個站牌用座標歸到最近的城市中心（半徑內才算；林口、楊梅這類中途站不屬於任何城市，直接略過）
//  2. 每一班（trip）依站序，找出「A 城第一個站 → 之後第一個到 B 城的站」：發車時間、行車分鐘
//  3. 只留「國道客運」：路線的 Headsign 有國道／高速公路，或整條路線起訖直線距離 ≥ 150 km，或這一段直線 ≥ 60 km 且平均時速 ≥ 50 km/h（走省道到不了；例：台中↔嘉義的國光 1870 Headsign 沒寫國道）
//  4. 平日＝週三有開、假日＝週日有開（表定；連假加班車與特殊日期以業者公告為準，這裡不處理 SpecialDays）
import fs from "node:fs/promises";
import path from "node:path";

const BASE = "https://ptx.transportdata.tw/MOTC/v2/Bus";
const OUT = path.join(import.meta.dirname, "..", "public", "intercity-bus", "west.json");

// [代碼, 緯度, 經度, 半徑 km]
const CITIES = [
  ["TPE", 25.047, 121.517, 13],
  ["TYN", 24.993, 121.301, 12],
  ["APT", 25.077, 121.232, 4],
  ["HSZ", 24.8, 120.97, 12],
  ["TXG", 24.15, 120.67, 15],
  ["CYI", 23.48, 120.45, 10],
  ["TNN", 22.99, 120.2, 12],
  ["KHH", 22.64, 120.3, 14],
];
const MIN_SPAN_KM = 150;

const km = (a, b, c, d) => {
  const r = Math.PI / 180;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};
function cityOf(p) {
  if (!p) return null;
  let best = null;
  let bd = Infinity;
  for (const [k, la, lo, r] of CITIES) {
    const d = km(p.PositionLat, p.PositionLon, la, lo);
    if (d < r && d < bd) {
      bd = d;
      best = k;
    }
  }
  return best;
}
const toMin = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

async function get(name) {
  const res = await fetch(`${BASE}/${name}/InterCity?$format=JSON`, { signal: AbortSignal.timeout(240_000) });
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

const [routes, stopsOfRoute, schedules] = await Promise.all([get("Route"), get("StopOfRoute"), get("Schedule")]);

// 站牌座標、路線 Headsign、業者名稱
const pos = new Map();
for (const r of stopsOfRoute) for (const s of r.Stops) if (s.StopPosition) pos.set(s.StopUID, s.StopPosition);
const headsign = new Map();
const opName = new Map();
for (const r of routes) {
  for (const s of r.SubRoutes) headsign.set(s.SubRouteUID, `${s.Headsign ?? ""} ${s.HeadsignEn ?? ""}`);
  for (const o of r.Operators) opName.set(o.OperatorCode, { zh: o.OperatorName.Zh_tw, en: o.OperatorName.En });
}

/** key "TPE>TXG" → { ops: Map, trips: [] } */
const pairs = new Map();
let asOf = "";
for (const sub of schedules) {
  if (sub.UpdateTime > asOf) asOf = sub.UpdateTime;
  const freewayText = /國道|Freeway|高速公路|中山高/.test(headsign.get(sub.SubRouteUID) ?? "");
  const op = opName.get(sub.OperatorCode);
  if (!op) continue;
  for (const t of sub.Timetables) {
    const st = t.StopTimes;
    if (st.length < 2) continue;
    const cs = st.map((s) => cityOf(pos.get(s.StopUID)));
    const first = pos.get(st[0].StopUID);
    const last = pos.get(st.at(-1).StopUID);
    if (!first || !last) continue;
    const longRoute = km(first.PositionLat, first.PositionLon, last.PositionLat, last.PositionLon) >= MIN_SPAN_KM;
    const days = (t.ServiceDay.Wednesday ? 1 : 0) | (t.ServiceDay.Sunday ? 2 : 0);
    if (!days) continue;
    const seenA = new Set();
    for (let i = 0; i < st.length; i++) {
      const a = cs[i];
      if (!a || seenA.has(a)) continue;
      seenA.add(a); // A 城只取第一個站
      const seenB = new Set([a]);
      for (let j = i + 1; j < st.length; j++) {
        const b = cs[j];
        if (!b || seenB.has(b)) continue;
        seenB.add(b); // B 城只取 A 之後第一個站；繼續往南的車，在每個後面的城市都各算一次
        let dur = toMin(st[j].ArrivalTime || st[j].DepartureTime) - toMin(st[i].DepartureTime);
        if (dur < 0) dur += 1440;
        if (dur > 720 || dur < 10) continue;
        // 國道客運：Headsign 寫國道、或整條路線 ≥ 150 km、或這一段 ≥ 60 km 且平均時速 ≥ 50（走省道到不了）
        const pa = pos.get(st[i].StopUID);
        const pb = pos.get(st[j].StopUID);
        const d = km(pa.PositionLat, pa.PositionLon, pb.PositionLat, pb.PositionLon);
        if (!freewayText && !longRoute && !(d >= 60 && d / (dur / 60) >= 50)) continue;
        const key = `${a}>${b}`;
        const p = pairs.get(key) ?? { ops: new Map(), trips: [], from: new Map(), to: new Map() };
        pairs.set(key, p);
        const opKey = op.zh;
        if (!p.ops.has(opKey)) p.ops.set(opKey, { zh: op.zh, en: op.en, routes: new Set() });
        p.ops.get(opKey).routes.add(sub.RouteName.Zh_tw);
        const opIdx = [...p.ops.keys()].indexOf(opKey);
        p.trips.push([toMin(st[i].DepartureTime), dur, opIdx, days]);
        const f = st[i].StopName.Zh_tw;
        const to = st[j].StopName.Zh_tw;
        p.from.set(f, (p.from.get(f) ?? 0) + 1);
        p.to.set(to, (p.to.get(to) ?? 0) + 1);
      }
    }
  }
}

const top = (m, n) => [...m.entries()].toSorted((x, y) => y[1] - x[1]).slice(0, n).map(([name, count]) => ({ name, count }));
const out = {
  generated: new Date().toISOString().slice(0, 10),
  scheduleUpdated: asOf.slice(0, 10),
  source: "交通部 公路客運（InterCity）路線、站序、時刻表開放資料，經 TDX／PTX 運輸資料流通服務取得",
  cities: Object.fromEntries(CITIES.map(([k]) => [k, 1])),
  pairs: Object.fromEntries(
    [...pairs.entries()].toSorted().map(([key, p]) => [
      key,
      {
        ops: [...p.ops.values()].map((o) => ({ zh: o.zh, en: o.en, routes: [...o.routes].toSorted() })),
        // [發車分鐘（自 0 點）, 行車分鐘, 業者序號, 1=平日有 2=假日有 3=都有]
        trips: p.trips.toSorted((x, y) => x[0] - y[0]),
        from: top(p.from, 4),
        to: top(p.to, 4),
      },
    ]),
  ),
};
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, `${JSON.stringify(out)}\n`);
console.log(`pairs=${pairs.size} asOf=${asOf} → ${path.relative(process.cwd(), OUT)}`);
for (const [k, p] of pairs) console.log(k, p.trips.length, [...p.ops.keys()].join("/"));
