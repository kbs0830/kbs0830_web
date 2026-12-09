// 台灣 ⇄ 日本 直飛航班表整理腳本（2026-12-06）：交通部 TDX「航空 國際航線班表（GeneralSchedule/International）」
// → public/air-schedule/tw-jp.json（網站直接讀這份，不在執行時打 API）。
// 用法：node scripts/build-air-schedule.mjs [--out <檔案>]   （要網路與 .env.local 的 TDX 金鑰；金鑰不印、不寫檔）
// 一次重建 = 1 個 TDX 請求（GeneralSchedule/International，約 4 萬列、約 10 MB）＋1 次 token。機場的國家／名稱用 public/data/airports.json（OurAirports），不另外打 Airport 端點。
//
// TDX 資料長相（2026-12-06 實測）：
//  - 每一列＝「一個航班號 × 一段週期（多半一週一列，一直排到季末）」，欄位有起訖日、週一～週日有沒有飛、起降時間、CodeShare。
//  - 共掛的行銷班號（例：長榮 BR196 同時是 NH58xx、NZ49xx、TG62xx）有時寫在營運班那列的 CodeShare 裡，有時是「另外一列」、CodeShare 是空的
//    → 同一天、同一航線、同起降時間的列要合併成一班，不然班次會被重複算 3～5 倍。
// 做法：
//  1. 只留「台灣機場 ↔ 日本機場」（國家看 airports.json），從建置當天（台灣日期）起 28 天，一天一天展開。
//  2. 同一天同航線同起降時間的列合併成一班；營運班號用規則挑（見 pickOperator），其餘班號放進 cs（共掛）。
//  3. 同航線同營運班號同起降時間的各天合起來：週幾飛、28 天內飛幾次（週班次＝次數 ÷ 4）、有效期間、共掛班號。
//  4. 班號開頭不是航空公司代碼、名稱怪怪的都不處理；航空公司中英文名在 src/features/airport-distance/lib/route-flights.ts（TDX 的 Airline 端點名稱很亂，例：MM 寫成 Euroatlantic）。
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { tdxGet } from "./lib/tdx.mjs";

const { twDate } = createRequire(import.meta.url)("./lib/tw-time.js");

const ROOT = path.join(import.meta.dirname, "..");
const outArg = process.argv.indexOf("--out");
const OUT = outArg > 0 ? path.resolve(process.argv[outArg + 1]) : path.join(ROOT, "public", "air-schedule", "tw-jp.json");
const WINDOW_DAYS = 28;
/** 營運班判斷：同一班起降的列裡，這些航空公司才可能是營運方（其餘如 SQ、NZ、TG、TK、EY、KL、AA、AC、MH…幾乎都是行銷共掛） */
const OPERATORS = new Set(["BR", "CI", "IT", "JX", "JL", "NH", "GK", "MM", "7G", "NU", "ZG", "AK", "FD", "SL", "TR", "VZ", "CX", "UA"]);
const DAY_KEYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const airports = JSON.parse(await fs.readFile(path.join(ROOT, "public", "data", "airports.json"), "utf8")).airports;
const country = new Map(airports.map((a) => [a[0], a[3]]));
const isTW = (c) => country.get(c) === "Taiwan";
const isJP = (c) => country.get(c) === "Japan";

const all = await tdxGet("/v2/Air/GeneralSchedule/International", { timeoutMs: 280_000 });
if (!Array.isArray(all) || all.length < 1000) throw new Error(`TDX 回傳列數不合理：${Array.isArray(all) ? all.length : typeof all}`);
const rows = all.filter((x) => (isTW(x.DepartureAirportID) && isJP(x.ArrivalAirportID)) || (isJP(x.DepartureAirportID) && isTW(x.ArrivalAirportID)));
if (rows.length < 500) throw new Error(`台日航班列數太少（${rows.length}），資料可能壞了，不寫檔`);
const tdxUpdated = all.reduce((m, x) => (x.UpdateTime > m ? x.UpdateTime : m), "").slice(0, 10);

const today = twDate();
const dates = Array.from({ length: WINDOW_DAYS }, (_, i) => new Date(Date.parse(`${today}T00:00:00Z`) + i * 86_400_000));
const iso = (d) => d.toISOString().slice(0, 10);
// 星期：0＝週一…6＝週日
const dow = (d) => (d.getUTCDay() + 6) % 7;

const flightNo = (x) => x.FlightNumber.replace(/\s+/g, "");
const digits = (f) => f.replace(/^[0-9A-Z]{2}/, "").length;
const num = (f) => Number(f.replace(/^[0-9A-Z]{2}/, "")) || 0;
/** 同一班裡挑營運班號：只考慮 OPERATORS 的航空公司 → 班號位數少的（共掛班號多半是 4 位數 5xxx／9xxx）→ 數字小的；都不是 OPERATORS 就從全部裡挑 */
function pickOperator(codes) {
  const pool = codes.filter((c) => OPERATORS.has(c.slice(0, 2)));
  return (pool.length ? pool : codes).toSorted((a, b) => digits(a) - digits(b) || num(a) - num(b) || a.localeCompare(b))[0];
}

// 1. 逐日展開 → 同一天同航線同起降時間合併
const flights = new Map(); // key 航線|營運班號|起|降 → 累計
for (const d of dates) {
  const day = iso(d);
  const w = dow(d);
  const groups = new Map(); // 航線|起|降 → { codes:Set, cs:Set, rows:[] }
  for (const x of rows) {
    if (x.ScheduleStartDate > day || x.ScheduleEndDate < day || !x[DAY_KEYS[w]]) continue;
    const k = `${x.DepartureAirportID}-${x.ArrivalAirportID}|${x.DepartureTime}|${x.ArrivalTime}`;
    const g = groups.get(k) ?? { codes: new Set(), cs: new Set(), rows: [] };
    g.codes.add(flightNo(x));
    for (const c of x.CodeShare ?? []) g.cs.add(`${c.AirlineID}${c.FlightNumber}`.replace(/\s+/g, ""));
    g.rows.push(x);
    groups.set(k, g);
  }
  for (const [k, g] of groups) {
    const [route, dep, arr] = k.split("|");
    const op = pickOperator([...g.codes]);
    const fk = `${route}|${op}|${dep}|${arr}`;
    const f = flights.get(fk) ?? { route, f: op, dep, arr, days: [0, 0, 0, 0, 0, 0, 0], n: 0, cs: new Set(), from: "9999", to: "0000" };
    f.days[w] = 1;
    f.n++;
    for (const c of [...g.codes, ...g.cs]) if (c !== op) f.cs.add(c);
    for (const x of g.rows.filter((r) => flightNo(r) === op)) {
      if (x.ScheduleStartDate < f.from) f.from = x.ScheduleStartDate;
      if (x.ScheduleEndDate > f.to) f.to = x.ScheduleEndDate;
    }
    flights.set(fk, f);
  }
}

// 2. 輸出：routes["TPE-FUK"] = [{ f, a, dep, arr, w:[週一..週日 0/1], n, cs, from, to }]，週班次＝n/WINDOW_DAYS*7
const routes = {};
for (const f of [...flights.values()].toSorted((a, b) => a.route.localeCompare(b.route) || a.dep.localeCompare(b.dep) || a.f.localeCompare(b.f))) {
  (routes[f.route] ??= []).push({ f: f.f, a: f.f.slice(0, 2), dep: f.dep, arr: f.arr, w: f.days, n: f.n, cs: [...f.cs].toSorted((a, b) => a.localeCompare(b)), from: f.from, to: f.to });
}
const out = {
  source: "交通部運輸資料流通服務平臺（TDX）航空 國際航線班表 GeneralSchedule/International",
  generated: today,
  tdxUpdated,
  windowDays: WINDOW_DAYS,
  windowTo: iso(dates.at(-1)),
  routes,
};
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, `${JSON.stringify(out)}\n`);

const nRoutes = Object.keys(routes).length;
const weekly = Object.values(routes).reduce((s, l) => s + l.reduce((t, f) => t + f.n, 0), 0) / (WINDOW_DAYS / 7);
console.log(`TDX ${all.length} 列 → 台日 ${rows.length} 列 → ${nRoutes} 條航線、${flights.size} 個班、每週約 ${Math.round(weekly)} 班（${today}～${out.windowTo}）→ ${path.relative(ROOT, OUT)}`);
