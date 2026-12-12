// @ts-check
// 台日直飛班表的共用計算（2026-12-12）：scripts/build-air-schedule.mjs 用（tw-jp.json 的 28 天明細、tw-jp-weekly.json 的每週班次都從這裡算），
// 純函式、不碰檔案與網路，單元測試在 air-weekly.test.ts。
//
// TDX「航空 國際航線班表」實測（2026-12-12 抓一次）：台日約 1.2 萬列，每列多半是「一個班號 × 一週」，
// 桃園（TPE）出發／抵達的航線排到 IATA 冬季班表結束（2027-03-27，GK 多一天到 03-28）；
// **高雄、松山、台中、台南的航線全部只排到 2027-02-28 左右**（KHH／RMQ／TNN 的台日航線、TSA⇄HND 都是），看起來是各機場資料來源排的長度不同；
// 航空公司也有提早結束的（ZG 只到 2027-02-11）。資料沒排到的週不能當成「停飛」，所以每週班次在那些週寫 null（不知道），見 coverage()。

/** 營運班判斷：同一班起降的列裡，這些航空公司才可能是營運方（其餘如 SQ、NZ、TG、TK、EY、KL、AA、AC、MH…幾乎都是行銷共掛） */
const OPERATORS = new Set(["BR", "CI", "IT", "JX", "JL", "NH", "GK", "MM", "7G", "NU", "ZG", "AK", "FD", "SL", "TR", "VZ", "CX", "UA"]);
const DAY_KEYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const DAY = 86_400_000;

/**
 * @typedef {{ AirlineID?: string, FlightNumber: string, DepartureAirportID: string, ArrivalAirportID: string, DepartureTime: string, ArrivalTime: string,
 *   ScheduleStartDate: string, ScheduleEndDate: string, CodeShare?: { AirlineID: string, FlightNumber: string }[] | null, [day: string]: unknown }} TdxRow
 * @typedef {{ route: string, dep: string, arr: string, op: string, codes: Set<string>, cs: Set<string>, rows: TdxRow[] }} DayFlight
 * @typedef {{ source: string, builtAt: string, tdxUpdated: string, coverTo: string, weeks: string[], airlineTo: Record<string, string>, airportTo: Record<string, string>,
 *   routes: Record<string, Record<string, (number | null)[]>> }} WeeklySnapshot
 */

/** @param {string} d YYYY-MM-DD @param {number} n */
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** 星期：0＝週一…6＝週日 @param {string} d */
const dow = (d) => (new Date(`${d}T00:00:00Z`).getUTCDay() + 6) % 7;

/** @param {TdxRow} x */
const flightNo = (x) => x.FlightNumber.replace(/\s+/g, "");
/** @param {string} f */
const digits = (f) => f.replace(/^[0-9A-Z]{2}/, "").length;
/** @param {string} f */
const num = (f) => Number(f.replace(/^[0-9A-Z]{2}/, "")) || 0;

/** 同一班裡挑營運班號：只考慮 OPERATORS 的航空公司 → 班號位數少的（共掛班號多半是 4 位數 5xxx／9xxx）→ 數字小的；都不是 OPERATORS 就從全部裡挑 @param {string[]} codes */
function pickOperator(codes) {
  const pool = codes.filter((c) => OPERATORS.has(c.slice(0, 2)));
  return (pool.length ? pool : codes).toSorted((a, b) => digits(a) - digits(b) || num(a) - num(b) || a.localeCompare(b))[0];
}

/**
 * 某一天實際起飛的班：同一天同航線同起降時間的列合併成一班（共掛的行銷班號有時另外一列，CodeShare 是空的），挑出營運班號。
 * 回傳順序＝第一次出現的順序（build 腳本靠這個順序累計，改了會讓 tw-jp.json 的 from／to 以外欄位順序不同）
 * @param {TdxRow[]} rows @param {string} day YYYY-MM-DD @returns {DayFlight[]}
 */
function dayFlights(rows, day) {
  const key = DAY_KEYS[dow(day)];
  /** @type {Map<string, DayFlight>} */
  const groups = new Map();
  for (const x of rows) {
    if (x.ScheduleStartDate > day || x.ScheduleEndDate < day || !x[key]) continue;
    const route = `${x.DepartureAirportID}-${x.ArrivalAirportID}`;
    const k = `${route}|${x.DepartureTime}|${x.ArrivalTime}`;
    const g = groups.get(k) ?? { route, dep: x.DepartureTime, arr: x.ArrivalTime, op: "", codes: new Set(), cs: new Set(), rows: [] };
    g.codes.add(flightNo(x));
    for (const c of x.CodeShare ?? []) g.cs.add(`${c.AirlineID}${c.FlightNumber}`.replace(/\s+/g, ""));
    g.rows.push(x);
    groups.set(k, g);
  }
  for (const g of groups.values()) g.op = pickOperator([...g.codes]);
  return [...groups.values()];
}

/** @param {Map<string, string>} last @param {TdxRow} x @param {string} k */
const keepLast = (last, k, x) => {
  if ((last.get(k) ?? "") < x.ScheduleEndDate) last.set(k, x.ScheduleEndDate);
};
/** 比 coverTo 早結束的才列出 @param {Map<string, string>} last @param {string} coverTo */
const early = (last, coverTo) => Object.fromEntries([...last].filter(([, d]) => d < coverTo).toSorted((p, q) => p[0].localeCompare(q[0])));

/**
 * 資料排到哪天（傳台日的列）：coverTo＝各航空公司「最後一天」的眾數（大多數航空公司排到的那天；冬季班表就是季末），同票數取較晚的。
 * 比 coverTo 早結束的另外列出，那天之後是「沒資料」、不是停飛：airlineTo（航空公司，例 ZG）、airportTo（台灣機場，例 KHH——那個機場所有台日航線都只排到那天）。
 * 代價：某個台灣機場的台日航線「全部」真的同一天停掉、或某家航空整個退出台日線，會被當成沒資料（要等之後的快照才看得出來）。
 * @param {TdxRow[]} rows @param {(code: string) => boolean} isTW
 */
function coverage(rows, isTW) {
  /** @type {Map<string, string>} */
  const airline = new Map();
  /** @type {Map<string, string>} */
  const airport = new Map();
  for (const x of rows) {
    keepLast(airline, x.AirlineID || flightNo(x).slice(0, 2), x);
    for (const c of [x.DepartureAirportID, x.ArrivalAirportID]) if (isTW(c)) keepLast(airport, c, x);
  }
  /** @type {Map<string, number>} */
  const freq = new Map();
  for (const d of airline.values()) freq.set(d, (freq.get(d) ?? 0) + 1);
  const coverTo = [...freq].toSorted((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0] ?? "";
  return { coverTo, airlineTo: early(airline, coverTo), airportTo: early(airport, coverTo) };
}

/**
 * 每週班次（2026-12-12，給「台日直飛航線變化」用）：航線 × 營運班號 × 週（週一開始）→ 這週起飛幾次。
 * 週從建置日當週的週一算；建置日不是週一就從下週一（當週已過的日子 TDX 會刪掉，那週會少算）。
 * 只算整週都在 coverTo 之前的週。航空公司或台灣機場的資料比 coverTo 早結束時（airlineTo／airportTo），沒排滿的週寫 null。全部是 0／null 的班號不輸出。
 * @param {TdxRow[]} rows 台日的列
 * @param {{ today: string, coverTo: string, airlineTo: Record<string, string>, airportTo: Record<string, string> }} opt
 */
function weeklyCounts(rows, { today, coverTo, airlineTo, airportTo }) {
  const start = addDays(today, (7 - dow(today)) % 7);
  /** @type {string[]} */
  const weeks = [];
  for (let m = start; addDays(m, 6) <= coverTo; m = addDays(m, 7)) weeks.push(m);
  /** @type {Record<string, Record<string, number[]>>} */
  const counts = {};
  weeks.forEach((m, wi) => {
    for (let i = 0; i < 7; i++) {
      for (const f of dayFlights(rows, addDays(m, i))) {
        const r = (counts[f.route] ??= {});
        (r[f.op] ??= weeks.map(() => 0))[wi]++;
      }
    }
  });
  /** @type {Record<string, Record<string, (number | null)[]>>} */
  const routes = {};
  for (const route of Object.keys(counts).toSorted()) {
    for (const code of Object.keys(counts[route]).toSorted()) {
      const ends = [airlineTo[code.slice(0, 2)], ...route.split("-").map((a) => airportTo[a])].filter(Boolean).toSorted();
      const end = ends[0];
      const v = counts[route][code].map((n, i) => (end && addDays(weeks[i], 6) > end ? null : n));
      if (v.some((n) => n)) (routes[route] ??= {})[code] = v;
    }
  }
  return { weeks, routes };
}

module.exports = { OPERATORS, DAY_KEYS, addDays, dow, flightNo, pickOperator, dayFlights, coverage, weeklyCounts };
