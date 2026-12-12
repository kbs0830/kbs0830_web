// 台灣 ⇄ 日本 直飛航班表整理腳本（2026-12-06）：交通部 TDX「航空 國際航線班表（GeneralSchedule/International）」
// → public/air-schedule/tw-jp.json（網站直接讀這份，不在執行時打 API）。
// 用法：node scripts/build-air-schedule.mjs [--out <檔案>] [--weekly-out <檔案>] [--raw-in <檔案>]   （要網路與 .env.local 的 TDX 金鑰；金鑰不印、不寫檔）
//   --raw-in：讀已存的 TDX 列（JSON 陣列，全部或只有台日都可以）不打 API，離線驗證用
// 同一次輸出兩份：tw-jp.json（28 天明細，網站讀）＋ tw-jp-weekly.json（2026-12-12：每週班次，航線 × 營運班號 × 週，排到季末；
//   不給網站讀，git 歷史就是「台日直飛航線變化」的快照庫，比對用 scripts/lib/route-changes.js）。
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
//  4. 每週班次（tw-jp-weekly.json）用同一套合併規則，從建置日當週（或下週）週一排到季末，見 scripts/lib/air-weekly.js 的 weeklyCounts。
//  5. 班號開頭不是航空公司代碼、名稱怪怪的都不處理；航空公司中英文名在 src/features/airport-distance/lib/route-flights.ts（TDX 的 Airline 端點名稱很亂，例：MM 寫成 Euroatlantic）。
import fs from "node:fs/promises";
import path from "node:path";
import { createRequire } from "node:module";
import { tdxGet } from "./lib/tdx.mjs";

const require = createRequire(import.meta.url);
const { twDate } = require("./lib/tw-time.js");
const { addDays, dow, flightNo, dayFlights, coverage, weeklyCounts } = require("./lib/air-weekly.js");

const ROOT = path.join(import.meta.dirname, "..");
/** @param {string} name */
const arg = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? path.resolve(process.argv[i + 1]) : null;
};
const OUT = arg("--out") ?? path.join(ROOT, "public", "air-schedule", "tw-jp.json");
const WEEKLY_OUT = arg("--weekly-out") ?? path.join(ROOT, "public", "air-schedule", "tw-jp-weekly.json");
const RAW_IN = arg("--raw-in");
const SOURCE = "交通部運輸資料流通服務平臺（TDX）航空 國際航線班表 GeneralSchedule/International";
const WINDOW_DAYS = 28;

const airports = JSON.parse(await fs.readFile(path.join(ROOT, "public", "data", "airports.json"), "utf8")).airports;
const country = new Map(airports.map((a) => [a[0], a[3]]));
const isTW = (c) => country.get(c) === "Taiwan";
const isJP = (c) => country.get(c) === "Japan";

const all = RAW_IN ? JSON.parse(await fs.readFile(RAW_IN, "utf8")) : await tdxGet("/v2/Air/GeneralSchedule/International", { timeoutMs: 280_000 });
if (!Array.isArray(all) || all.length < 1000) throw new Error(`TDX 回傳列數不合理：${Array.isArray(all) ? all.length : typeof all}`);
const rows = all.filter((x) => (isTW(x.DepartureAirportID) && isJP(x.ArrivalAirportID)) || (isJP(x.DepartureAirportID) && isTW(x.ArrivalAirportID)));
if (rows.length < 500) throw new Error(`台日航班列數太少（${rows.length}），資料可能壞了，不寫檔`);
const tdxUpdated = all.reduce((m, x) => (x.UpdateTime > m ? x.UpdateTime : m), "").slice(0, 10);

const today = twDate();
const dates = Array.from({ length: WINDOW_DAYS }, (_, i) => addDays(today, i));

// 1. 逐日展開 → 同一天同航線同起降時間合併（dayFlights，scripts/lib/air-weekly.js）
const flights = new Map(); // key 航線|營運班號|起|降 → 累計
for (const day of dates) {
  const w = dow(day);
  for (const { route, dep, arr, op, codes, cs, rows: grows } of dayFlights(rows, day)) {
    const fk = `${route}|${op}|${dep}|${arr}`;
    const f = flights.get(fk) ?? { route, f: op, dep, arr, days: [0, 0, 0, 0, 0, 0, 0], n: 0, cs: new Set(), from: "9999", to: "0000" };
    f.days[w] = 1;
    f.n++;
    for (const c of [...codes, ...cs]) if (c !== op) f.cs.add(c);
    for (const x of grows.filter((r) => flightNo(r) === op)) {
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
  source: SOURCE,
  generated: today,
  tdxUpdated,
  windowDays: WINDOW_DAYS,
  windowTo: dates.at(-1),
  routes,
};
await fs.mkdir(path.dirname(OUT), { recursive: true });
await fs.writeFile(OUT, `${JSON.stringify(out)}\n`);

// 3. 每週班次（tw-jp-weekly.json）：排到季末；航空公司資料提早結束的週寫 null。檔案只放數字，不重複 tw-jp.json 的明細
const cover = coverage(rows, isTW);
const weekly = weeklyCounts(rows, { today, ...cover });
if (weekly.weeks.length < 4) throw new Error(`每週班次只有 ${weekly.weeks.length} 週（資料排到 ${cover.coverTo}），資料可能壞了，不寫檔`);
const weeklyOut = { source: SOURCE, builtAt: today, tdxUpdated, coverTo: cover.coverTo, airlineTo: cover.airlineTo, airportTo: cover.airportTo, weeks: weekly.weeks, routes: weekly.routes };
await fs.mkdir(path.dirname(WEEKLY_OUT), { recursive: true });
await fs.writeFile(WEEKLY_OUT, `${JSON.stringify(weeklyOut)}\n`);

const nRoutes = Object.keys(routes).length;
const perWeek = Object.values(routes).reduce((s, l) => s + l.reduce((t, f) => t + f.n, 0), 0) / (WINDOW_DAYS / 7);
console.log(`TDX ${all.length} 列 → 台日 ${rows.length} 列 → ${nRoutes} 條航線、${flights.size} 個班、每週約 ${Math.round(perWeek)} 班（${today}～${out.windowTo}）→ ${path.relative(ROOT, OUT)}`);
console.log(`每週班次：${weekly.weeks[0]}～${weekly.weeks.at(-1)} 共 ${weekly.weeks.length} 週（資料排到 ${cover.coverTo}${Object.keys({ ...cover.airlineTo, ...cover.airportTo }).length ? `；提早結束：${Object.entries({ ...cover.airlineTo, ...cover.airportTo }).map(([a, d]) => `${a} ${d}`).join("、")}` : ""}）→ ${path.relative(ROOT, WEEKLY_OUT)}`);
