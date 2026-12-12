// @ts-check
// 台日直飛航線變化（2026-12-12）：比對多份每週班次快照（public/air-schedule/tw-jp-weekly.json 的 git 歷史，scripts/build-air-schedule.mjs 每週產生）→ 事件清單。
// 純函式，單元測試在 route-changes.test.ts。還沒有頁面：等快照累積夠了（調研 N5）再做。
//
// 規則：
//  - 序列＝「航線（有方向）|營運航空公司」，同一家的所有班號加總（換班號不算變化）。
//  - 時間軸：每一週取「最新一份有涵蓋這週」的快照的值；那份快照涵蓋這週但沒有這個序列＝0；null（資料沒排到）＝不知道、略過。
//    「涵蓋」要看快照的 airlineTo／airportTo：那家航空或那個台灣機場的資料排到哪天，之後的週即使快照裡沒有這個序列也不算 0。
//  - 新的值要連續 ≥2 週才算數（單週加班、年節包機不算；週間 1／2 交替也不算）：
//      0 → >0＝start（開航；之前飛過＝resumed 復航）。0 也要連續 ≥2 週才算「沒飛」：開頭只有 1 週 0 就接著飛的不算開航
//        （2026-12-12 實測：SL390 高雄→那霸 12/14 那週表定 0 班、之後每週 4 班，但高雄看板 11/26 起就有在飛——只是停一週）；
//      >0 → 0＝stop（停飛，要連續 ≥2 週 0）；>0 → 另一個 >0＝increase／decrease。
//  - 事件週＝上一段穩定值最後一週的下一週（例：0,0,3,7,7 → 第 3 週，after＝7）。
//  - seenAt：只用前 k 份快照就偵測得到（同序列、同 type、同週）的第一份快照的 builtAt。
//  - newRoute：start 事件那週的前一週，同航線其他航空公司都是 0（整條航線是新的，不是多一家飛）。

/**
 * @typedef {import("./air-weekly.js").WeeklySnapshot} WeeklySnapshot
 * @typedef {"start" | "stop" | "increase" | "decrease"} ChangeType
 * @typedef {{ type: ChangeType, route: string, from: string, to: string, airline: string, week: string, before: number, after: number,
 *   codes: string[], newRoute: boolean, resumed: boolean, seenAt: string }} RouteChange
 * @typedef {{ route: string, airline: string, codes: string[], values: Map<string, number> }} Series
 */

const { addDays } = require("./air-weekly.js");

/**
 * 這份快照對這個序列的資料排到哪天
 * @param {WeeklySnapshot} s @param {string} route @param {string} airline
 */
const coveredTo = (s, route, airline) =>
  [s.coverTo, s.airlineTo?.[airline], ...route.split("-").map((a) => s.airportTo?.[a])].filter((d) => typeof d === "string" && d !== "").toSorted()[0] ?? "";

/**
 * 合併成時間軸：序列 → 週 → 值（null 的週不放）
 * @param {WeeklySnapshot[]} snaps 依 builtAt 由舊到新
 * @returns {{ weeks: string[], series: Map<string, Series> }}
 */
function timeline(snaps) {
  const weeks = [...new Set(snaps.flatMap((s) => s.weeks))].toSorted();
  /** @type {Map<string, Series>} */
  const series = new Map();
  /** @type {Map<string, Set<string>>} */
  const codes = new Map();
  for (const s of snaps) {
    for (const [route, byCode] of Object.entries(s.routes)) {
      for (const [code, v] of Object.entries(byCode)) {
        const k = `${route}|${code.slice(0, 2)}`;
        if (!series.has(k)) series.set(k, { route, airline: code.slice(0, 2), codes: [], values: new Map() });
        const set = codes.get(k) ?? new Set();
        if (v.some((n) => n)) set.add(code);
        codes.set(k, set);
      }
    }
  }
  for (const [k, ser] of series) {
    ser.codes = [...(codes.get(k) ?? [])].toSorted();
    for (const s of snaps) {
      // 這份快照裡這個序列每週的值：同一家各班號加總；有任何班號是 null 就整週 null（不知道）
      const own = Object.entries(s.routes[ser.route] ?? {}).filter(([c]) => c.startsWith(ser.airline));
      const end = coveredTo(s, ser.route, ser.airline);
      s.weeks.forEach((w, i) => {
        if (end && addDays(w, 6) > end) return;
        const vals = own.map(([, v]) => v[i]);
        if (vals.some((n) => n === null)) return;
        // 新快照覆蓋舊快照（同一週以最新的為準）
        ser.values.set(w, vals.reduce((/** @type {number} */ a, b) => a + (b ?? 0), 0));
      });
    }
  }
  return { weeks, series };
}

/**
 * 一條序列的事件（不含 seenAt／newRoute）
 * @param {{ week: string, v: number }[]} vals 週由舊到新、已去掉 null
 * @returns {{ type: ChangeType, at: number, before: number, after: number, resumed: boolean }[]}
 */
function detect(vals) {
  /** @type {{ type: ChangeType, at: number, before: number, after: number, resumed: boolean }[]} */
  const ev = [];
  /** @type {number | undefined} */
  let level;
  let lastAt = -1;
  let flown = false;
  for (let i = 0; i < vals.length; i++) {
    const v = vals[i].v;
    if (v === level) {
      lastAt = i;
      continue;
    }
    if (i + 1 >= vals.length || vals[i + 1].v !== v) continue; // 沒連續 2 週，不算
    // 第一段穩定值＝基準，不算事件
    if (level !== undefined) {
      const type = level === 0 ? "start" : v === 0 ? "stop" : v > level ? "increase" : "decrease";
      ev.push({ type, at: lastAt + 1, before: level, after: v, resumed: type === "start" && flown });
    }
    level = v;
    lastAt = i;
    if (v > 0) flown = true;
  }
  return ev;
}

/**
 * 只看到這幾份快照時的事件（seenAt 先填最新一份的 builtAt）
 * @param {WeeklySnapshot[]} snaps
 * @returns {RouteChange[]}
 */
function eventsOf(snaps) {
  const { weeks, series } = timeline(snaps);
  /** @type {RouteChange[]} */
  const out = [];
  for (const ser of series.values()) {
    const vals = weeks.flatMap((week) => (ser.values.has(week) ? [{ week, v: /** @type {number} */ (ser.values.get(week)) }] : []));
    for (const e of detect(vals)) {
      const week = vals[e.at].week;
      const prev = weeks[weeks.indexOf(week) - 1];
      const others = [...series.values()].filter((o) => o.route === ser.route && o.airline !== ser.airline);
      const [from, to] = ser.route.split("-");
      out.push({
        type: e.type,
        route: ser.route,
        from,
        to,
        airline: ser.airline,
        week,
        before: e.before,
        after: e.after,
        codes: ser.codes,
        newRoute: e.type === "start" && prev !== undefined && others.every((o) => (o.values.get(prev) ?? 0) === 0),
        resumed: e.resumed,
        seenAt: snaps.at(-1)?.builtAt ?? "",
      });
    }
  }
  return out.toSorted((a, b) => a.week.localeCompare(b.week) || a.route.localeCompare(b.route) || a.airline.localeCompare(b.airline));
}

/**
 * 多份快照 → 事件清單（週由舊到新）；每個事件的 seenAt＝第一次偵測到它的那份快照
 * @param {WeeklySnapshot[]} snapshots 順序不拘，會依 builtAt 排
 * @returns {RouteChange[]}
 */
function routeChanges(snapshots) {
  const snaps = snapshots.toSorted((a, b) => a.builtAt.localeCompare(b.builtAt));
  /** @type {Map<string, string>} */
  const firstSeen = new Map();
  const key = (/** @type {RouteChange} */ e) => `${e.route}|${e.airline}|${e.type}|${e.week}`;
  for (let k = 1; k <= snaps.length; k++) {
    for (const e of eventsOf(snaps.slice(0, k))) if (!firstSeen.has(key(e))) firstSeen.set(key(e), e.seenAt);
  }
  return eventsOf(snaps).map((e) => ({ ...e, seenAt: firstSeen.get(key(e)) ?? e.seenAt }));
}

module.exports = { timeline, detect, eventsOf, routeChanges };
