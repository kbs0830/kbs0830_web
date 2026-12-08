// 六都＋桃園機場的國道客運整理腳本（2026-12-02）：交通部「公路客運」開放資料（TDX／PTX 運輸資料流通服務，政府資料開放授權條款第 1 版）
// → public/intercity-bus/west.json（網站直接讀這份，不在執行時打 API）。
// 用法：node scripts/build-intercity-bus.mjs   （要網路；不寫入任何金鑰——這個端點不用金鑰）
//
// 資料來源：舊版 PTX 端點 https://ptx.transportdata.tw/MOTC/v2/Bus/{Route,StopOfRoute,Schedule,RouteFare}/InterCity
//   （2026-12-02 實測匿名可用；新版 tdx.transportdata.tw/api/basic 要金鑰，回 401。哪天舊端點下線，這支就要換成帶金鑰的版本）
// 做法：
//  1. 城市＝站牌的 LocationCityCode（台北 TPE、新北 NWT、桃園 TAO、台中 TXG、台南 TNN、高雄 KHH）；桃園機場＝座標在機場 3 km 內的站（獨立一個點）
//  2. 每班車依站序，找出「A 城第一個站 → 之後第一個到 B 城的站」：發車時間、行車分鐘；台北↔新北同一生活圈不算城市對
//  3. 只留「國道客運」：路線的 Headsign 有國道／高速公路，或整條路線起訖直線距離 ≥ 150 km，或這一段直線 ≥ 25 km 且平均時速 ≥ 48 km/h（省道到不了；機場快線的 Headsign 常沒寫國道）
//  4. 平日＝週三有開、假日＝週日有開（表定；連假加班車與特殊日期不處理）
//  5. 同一業者、同一路線號碼、同樣的起訖站合成一列；票價取 RouteFare 裡「起站、訖站剛好對得上」的全票／半票（原價或不分時段），對不上就留空，不猜
//  6. 名稱（業者、路線、站名）只收中英文字、數字與常見標點，含 < > & 引號等符號的整筆丟掉（資料是第三方的，不信任）
import fs from "node:fs/promises";
import path from "node:path";
import { tdxGet } from "./lib/tdx.mjs";

const OUT = path.join(import.meta.dirname, "..", "public", "intercity-bus", "west.json");
const CODE = { TPE: "TPE", NWT: "NWT", TAO: "TYN", TXG: "TXG", TNN: "TNN", KHH: "KHH" };
const AIRPORT = [25.077, 121.232, 3];
const MIN_SPAN_KM = 150;
const SAFE = /^[\p{Script=Han}\p{L}\p{N}\s()（）・·.\-、/,]+$/u;

const km = (a, b, c, d) => {
  const r = Math.PI / 180;
  const x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
};
const toMin = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};
const get = (name) => tdxGet(`/v2/Bus/${name}/InterCity`, { timeoutMs: 280_000 });

// 一個一個抓（TDX 一秒打幾次就 429；scripts/lib/tdx.mjs 也會排隊）
const routes = await get("Route");
const stopsOfRoute = await get("StopOfRoute");
const schedules = await get("Schedule");
const fares = await get("RouteFare");

const stopInfo = new Map(); // StopUID → { pos, city }
for (const r of stopsOfRoute)
  for (const s of r.Stops) {
    const p = s.StopPosition;
    let city = CODE[s.LocationCityCode] ?? null;
    if (p && km(p.PositionLat, p.PositionLon, AIRPORT[0], AIRPORT[1]) < AIRPORT[2]) city = "APT";
    stopInfo.set(s.StopUID, { pos: p, city });
  }
const headsign = new Map();
const opName = new Map();
for (const r of routes) {
  for (const s of r.SubRoutes) headsign.set(s.SubRouteUID, `${s.Headsign ?? ""} ${s.HeadsignEn ?? ""}`);
  for (const o of r.Operators) opName.set(o.OperatorCode, { zh: o.OperatorName.Zh_tw, en: o.OperatorName.En ?? null });
}

// 票價：subRouteID|方向|起站 StopID|訖站 StopID → { s4: [全票, 半票, 優惠價], s3: …, s2: … }
const fareMap = new Map();
/** subRouteID|方向 → [{ o: 起站 StopID, d: 訖站 StopID, on, dn: 站名, fare }]（後面用來找「同城市別的站」的票價） */
const fareByRoute = new Map();
for (const f of fares) {
  for (const st of f.StageFares ?? []) {
    const bySeat = {};
    for (const x of st.Fares) {
      if (x.TicketType !== 1) continue;
      const seat = x.FareName.includes("四排") ? "s4" : x.FareName.includes("三排") ? "s3" : x.FareName.includes("兩排") ? "s2" : null;
      if (!seat || !(x.Price > 0)) continue; // Price -1＝資料裡沒有這個票價
      const e = (bySeat[seat] ??= [null, null, null]);
      const standard = /原價|不分時段/.test(x.FareName) && !/現金|刷卡|投現/.test(x.FareName);
      if (x.FareClass === 1 && standard && e[0] === null) e[0] = x.Price;
      if (x.FareClass === 1 && x.FareName.includes("優惠")) e[2] = e[2] === null ? x.Price : Math.min(e[2], x.Price);
      if (x.FareClass === 10 && /不分時段|原價/.test(x.FareName) && !/現金|刷卡|投現/.test(x.FareName) && e[1] === null) e[1] = x.Price;
    }
    for (const k of Object.keys(bySeat)) if (bySeat[k][0] === null) delete bySeat[k];
    if (!Object.keys(bySeat).length) continue;
    fareMap.set(`${f.SubRouteID}|${st.Direction}|${st.OriginStage.StopID}|${st.DestinationStage.StopID}`, bySeat);
    const rk = `${f.SubRouteID}|${st.Direction}`;
    if (!fareByRoute.has(rk)) fareByRoute.set(rk, []);
    fareByRoute.get(rk).push({ o: st.OriginStage.StopID, d: st.DestinationStage.StopID, on: st.OriginStage.StopName, dn: st.DestinationStage.StopName, fare: bySeat });
  }
}

const major = /轉運|客運|站|中心|機場|航廈/;
/** "A>B" → Map(routeKey → 路線列) */
const pairs = new Map();
let asOf = "";
for (const sub of schedules) {
  if (sub.UpdateTime > asOf) asOf = sub.UpdateTime;
  const freewayText = /國道|Freeway|高速公路|中山高/.test(headsign.get(sub.SubRouteUID) ?? "");
  const op = opName.get(sub.OperatorCode);
  if (!op || !SAFE.test(op.zh) || (op.en && !SAFE.test(op.en))) continue;
  const routeNo = String(sub.RouteName.Zh_tw);
  if (!SAFE.test(routeNo)) continue;
  for (const t of sub.Timetables) {
    const st = t.StopTimes;
    if (st.length < 2) continue;
    const info = st.map((s) => stopInfo.get(s.StopUID));
    const first = info[0]?.pos;
    const last = info.at(-1)?.pos;
    if (!first || !last) continue;
    const longRoute = km(first.PositionLat, first.PositionLon, last.PositionLat, last.PositionLon) >= MIN_SPAN_KM;
    const days = (t.ServiceDay.Wednesday ? 1 : 0) | (t.ServiceDay.Sunday ? 2 : 0);
    if (!days) continue;
    const seenA = new Set();
    for (let i = 0; i < st.length; i++) {
      const a = info[i]?.city;
      if (!a || seenA.has(a)) continue;
      seenA.add(a);
      const seenB = new Set([a]);
      for (let j = i + 1; j < st.length; j++) {
        const b = info[j]?.city;
        if (!b || seenB.has(b)) continue;
        seenB.add(b);
        if ((a === "TPE" && b === "NWT") || (a === "NWT" && b === "TPE")) continue;
        let dur = toMin(st[j].ArrivalTime || st[j].DepartureTime) - toMin(st[i].DepartureTime);
        if (dur < 0) dur += 1440;
        if (dur > 720 || dur < 10) continue;
        const pa = info[i].pos;
        const pb = info[j].pos;
        if (!pa || !pb) continue;
        const d = km(pa.PositionLat, pa.PositionLon, pb.PositionLat, pb.PositionLon);
        if (!freewayText && !longRoute && !(d >= 25 && d / (dur / 60) >= (a === "APT" || b === "APT" ? 35 : 48))) continue;
        const fromName = st[i].StopName.Zh_tw;
        const toName = st[j].StopName.Zh_tw;
        if (!SAFE.test(fromName) || !SAFE.test(toName)) continue;
        const key = `${a}>${b}`;
        const rows = pairs.get(key) ?? new Map();
        pairs.set(key, rows);
        const rk = `${op.zh}|${routeNo}|${fromName}|${toName}`;
        let row = rows.get(rk);
        if (!row) {
          const via = st
            .slice(i + 1, j)
            .map((s) => s.StopName.Zh_tw)
            .filter((n) => SAFE.test(n));
          const picked = via.length <= 6 ? via : via.filter((n) => major.test(n)).slice(0, 6);
          row = { op: op.zh, en: op.en, no: routeNo, from: fromName, to: toName, via: picked, trips: [], fare: null, fareAt: null, fareExact: false };
          rows.set(rk, row);
        }
        row.trips.push([toMin(st[i].DepartureTime), dur, days]);
        const exact = fareMap.get(`${sub.SubRouteID}|${sub.Direction}|${st[i].StopID}|${st[j].StopID}`);
        if (exact && !row.fareExact) {
          row.fare = exact;
          row.fareAt = null;
          row.fareExact = true;
        } else if (!row.fare) {
          // 起訖站剛好沒有票價時：同一班車上「起站在 A 城、訖站在 B 城」的別的站對（最靠近這一對的），票價照用但標出是哪兩站，不當成這一對的價格
          const idx = new Map(st.map((x, k) => [x.StopID, k]));
          let best = null;
          for (const c of fareByRoute.get(`${sub.SubRouteID}|${sub.Direction}`) ?? []) {
            const ci = idx.get(c.o);
            const cj = idx.get(c.d);
            if (ci === undefined || cj === undefined || ci >= cj) continue;
            if (info[ci]?.city !== a || info[cj]?.city !== b) continue;
            const gap = Math.abs(ci - i) + Math.abs(cj - j);
            if (!best || gap < best.gap) best = { gap, c };
          }
          if (best && SAFE.test(best.c.on) && SAFE.test(best.c.dn)) {
            row.fare = best.c.fare;
            row.fareAt = [best.c.on, best.c.dn];
          }
        }
      }
    }
  }
}

const hour = (ts) => {
  const h = Array(24).fill(0);
  for (const t of ts) h[Math.floor(t[0] / 60) % 24]++;
  return h;
};
const median = (a) => a.toSorted((x, y) => x - y)[Math.floor((a.length - 1) / 2)];
const outPairs = {};
for (const [key, rows] of [...pairs.entries()].toSorted((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))) {
  const list = [...rows.values()].map((r) => {
    const wd = r.trips.filter((t) => t[2] & 1);
    const base = wd.length ? wd : r.trips;
    return {
      op: r.op,
      en: r.en,
      no: r.no,
      from: r.from,
      to: r.to,
      via: r.via,
      wd: wd.length,
      su: r.trips.filter((t) => t[2] & 2).length,
      med: median(base.map((t) => t[1])),
      first: Math.min(...base.map((t) => t[0])),
      last: Math.max(...base.map((t) => t[0])),
      fare: r.fare,
      ...(r.fareAt ? { fareAt: r.fareAt } : {}),
    };
  });
  const all = [...rows.values()].flatMap((r) => r.trips);
  outPairs[key] = {
    routes: list.toSorted((x, y) => y.wd - x.wd || y.su - x.su),
    hourWd: hour(all.filter((t) => t[2] & 1)),
    hourSu: hour(all.filter((t) => t[2] & 2)),
  };
}
const out = {
  generated: new Date().toISOString().slice(0, 10),
  scheduleUpdated: asOf.slice(0, 10),
  source: "交通部 公路客運（InterCity）路線、站序、時刻表、票價開放資料，經 TDX／PTX 運輸資料流通服務取得",
  pairs: outPairs,
};
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, `${JSON.stringify(out)}\n`);
let nRoutes = 0;
let nFare = 0;
let nFareAt = 0;
for (const [k, p] of Object.entries(outPairs)) {
  nRoutes += p.routes.length;
  nFare += p.routes.filter((r) => r.fare).length;
  nFareAt += p.routes.filter((r) => r.fareAt).length;
  console.log(k, p.routes.length, "routes", p.hourWd.reduce((a, b) => a + b, 0), "wd trips");
}
console.log(`pairs=${pairs.size} routes=${nRoutes} withFare=${nFare}（其中換站 ${nFareAt}） asOf=${asOf} → ${path.relative(process.cwd(), OUT)}`);
