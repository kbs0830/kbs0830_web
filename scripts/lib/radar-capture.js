// @ts-check
// 雷達「捕捉率／遺失率」（2026-12-03，使用者：「我雷達遺失率有多少?幫我做在雷達網站內」）。
// 三種遺失分開算：
//   1. 漏接航班（主數字）：小港時刻表上「已起飛／已抵達」的班次，自家接收器有沒有收到。只算「接收器有在記錄」的時段，
//      記錄器沒開、接收器離線的小時整段扣掉，時段邊界前後 5 分鐘的班次也不算（邊界誤差不是漏接）。
//   2. 停機時間：接收器離線（沒回應或沒在收訊號）的比例，來源是 radar.json 每 2 秒一次的輪詢。
//   3. 沒解到航班號：收到的飛機裡沒有呼號（算不出航空公司）的比例。私人機、軍機、直升機本來就沒有航班號，不全是漏解。
// 純函式，不碰檔案；讀檔、快取在 src/features/radar/lib/radar-capture.ts。只有比例與班數，不放座標、距離、方位。

const { iataFlight } = require("./airline-codes");
const { parseCsvLine } = require("./radar-enrich");

const POLL_MS = 2000; // radar.js 每 2 秒問一次接收器
const EDGE_MS = 5 * 60_000; // 時段邊界前後 5 分鐘的班次不計入
const FULL_HOUR_RATIO = 0.9; // 一小時的輪詢數達到應有的 90% 才算「整小時有在記錄」
const MIN_HOUR_UPTIME = 98; // 該小時在線率低於這個就整小時扣掉（每小時 CSV 沒有更細的離線時間，只能整小時扣）
const SEEN_SLACK_MS = 45 * 60_000; // 雷達看到的區間前後 45 分鐘內的表定／實際時間，算同一班

/** 國內航線的地點（時刻表上的 place）；其餘都算國際。小港的國內線只有離島、東部、西部幾個點 */
const DOMESTIC_PLACES = ["金門", "澎湖", "七美", "望安", "南竿", "北竿", "東沙", "花蓮", "台東", "臺東", "蘭嶼", "綠島", "恆春", "台北", "臺北", "松山", "台中", "臺中", "台南", "臺南", "嘉義", "桃園"];
/** @param {string} place */
const isDomestic = (place) => DOMESTIC_PLACES.some((p) => String(place || "").startsWith(p));

/** 簡單的 CSV 全文解析（一行一筆，不處理跨行欄位——我們的 CSV 沒有）→ 物件陣列 @param {string} text */
function parseCsv(text) {
  const lines = String(text || "").replace(/^﻿/, "").split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const header = parseCsvLine(lines[0]);
  return lines.slice(1).map((l) => {
    const cells = parseCsvLine(l);
    /** @type {Record<string, string>} */
    const o = {};
    header.forEach((h, i) => (o[h] = cells[i] ?? ""));
    return o;
  });
}

/**
 * 每小時 CSV → 「有在記錄」的時間區間（毫秒，已合併）。
 *   - 整小時：輪詢數 ≥ 應有的 90% 且在線率 ≥ 98%
 *   - 當天第一個有輪詢的小時（記錄器剛上線）：從「小時結束 − 輪詢數 × 2 秒」開始算，同樣要求在線率 ≥ 98%
 *   - 進行中的小時：結束時間用 now
 *   - 其他（記錄器中途斷、在線率不足）：整小時扣掉
 * @param {Record<string, string>[]} hourly @param {number} nowMs
 * @returns {[number, number][]}
 */
function coverageWindows(hourly, nowMs) {
  /** @type {[number, number][]} */
  const out = [];
  let seenAny = false;
  for (const r of hourly) {
    const start = Date.parse(r.hour_start);
    if (!Number.isFinite(start)) continue;
    const end = Math.min(start + 3600_000, nowMs);
    if (end <= start) continue;
    const polls = Number(r.polls) || 0;
    const uptime = r.uptime_pct === "" ? 0 : Number(r.uptime_pct);
    const first = !seenAny && polls > 0;
    if (polls > 0) seenAny = true;
    if (polls <= 0 || !(uptime >= MIN_HOUR_UPTIME)) continue;
    if (polls >= ((end - start) / POLL_MS) * FULL_HOUR_RATIO) out.push([start, end]);
    else if (first) out.push([Math.max(start, end - polls * POLL_MS), end]);
  }
  out.sort((a, b) => a[0] - b[0]);
  /** @type {[number, number][]} */
  const merged = [];
  for (const w of out) {
    const last = merged[merged.length - 1];
    if (last && w[0] <= last[1] + 1000) last[1] = Math.max(last[1], w[1]);
    else merged.push([w[0], w[1]]);
  }
  return merged;
}

/** 這個時間點前後 5 分鐘都在同一段記錄區間裡嗎 @param {[number, number][]} wins @param {number} t */
const covered = (wins, t) => wins.some(([a, b]) => t - EDGE_MS >= a && t + EDGE_MS <= b);

/** @param {string} hm @param {string} date → 毫秒（台灣時間） */
const hmMs = (date, hm) => Date.parse(`${date}T${hm}:00+08:00`);

/**
 * 當天雷達看到的班號 → 看到的時間區間。callsign 轉 IATA；khh_op 有值就記方向。
 * @param {Record<string, string>[]} rows
 * @returns {Map<string, { from: number; to: number; op: string }[]>}
 */
function seenByCode(rows) {
  /** @type {Map<string, { from: number; to: number; op: string }[]>} */
  const m = new Map();
  for (const r of rows) {
    const from = Date.parse(r.first_seen);
    const to = Date.parse(r.last_seen);
    if (!Number.isFinite(from) || !Number.isFinite(to)) continue;
    const codes = new Set([r.flight_no, r.callsign ? iataFlight(r.callsign) : null].filter(Boolean));
    for (const c of codes) {
      const list = m.get(/** @type {string} */ (c)) || [];
      list.push({ from, to, op: r.khh_op === "arrival" || r.khh_op === "departure" ? r.khh_op : "" });
      m.set(/** @type {string} */ (c), list);
    }
  }
  return m;
}

/**
 * 算一天的漏接。
 * @param {{ date: string; board: Record<string, { code: string; dir: "dep" | "arr"; place: string; sched: string; changed: string | null; kind: string }> | null | undefined;
 *   flights: Record<string, string>[]; hourly: Record<string, string>[]; nowMs: number }} p
 */
function missedFlights({ date, board, flights, hourly, nowMs }) {
  const wins = coverageWindows(hourly, nowMs);
  const seen = seenByCode(flights);
  const split = {
    dep: { n: 0, got: 0 },
    arr: { n: 0, got: 0 },
    dom: { n: 0, got: 0 },
    intl: { n: 0, got: 0 },
  };
  /** @type {{ code: string; dir: "dep" | "arr"; place: string; time: string; domestic: boolean }[]} */
  const missed = [];
  let n = 0;
  let got = 0;
  for (const e of Object.values(board || {})) {
    if (e.kind !== "done") continue;
    const hm = e.changed || e.sched;
    const t = hmMs(date, hm);
    if (!Number.isFinite(t) || !covered(wins, t)) continue;
    const dom = isDomestic(e.place);
    const hit = (seen.get(e.code) || []).some((s) => t >= s.from - SEEN_SLACK_MS && t <= s.to + SEEN_SLACK_MS && (!s.op || s.op === (e.dir === "arr" ? "arrival" : "departure")));
    n++;
    split[e.dir].n++;
    split[dom ? "dom" : "intl"].n++;
    if (hit) {
      got++;
      split[e.dir].got++;
      split[dom ? "dom" : "intl"].got++;
    } else missed.push({ code: e.code, dir: e.dir, place: e.place, time: hm, domestic: dom });
  }
  missed.sort((a, b) => a.time.localeCompare(b.time));
  const coveredMin = Math.round(wins.reduce((s, [a, b]) => s + (b - a), 0) / 60_000);
  return { n, got, split, missed, coveredMin };
}

/**
 * 一天的捕捉紀錄（會存進 data/radar-capture.json）。
 * radarDay：radar.js 的 days[date]（polls、online、unique、airlines）。
 * @param {{ date: string; board: any; flights: Record<string, string>[]; hourly: Record<string, string>[]; radarDay: any; nowMs: number }} p
 */
function computeDay(p) {
  const m = missedFlights(p);
  const rd = p.radarDay || {};
  const polls = Number(rd.polls) || 0;
  const unique = Number(rd.unique) || 0;
  const named = Object.values(rd.airlines || {}).reduce((s, v) => s + (Number(v) || 0), 0);
  const pct = (/** @type {number} */ a, /** @type {number} */ b) => (b > 0 ? Math.round((a / b) * 1000) / 10 : null);
  return {
    date: p.date,
    scheduled: m.n,
    caught: m.got,
    capturePct: pct(m.got, m.n),
    split: m.split,
    missed: m.missed,
    coveredMin: m.coveredMin,
    polls,
    online: Number(rd.online) || 0,
    downtimePct: polls > 0 ? Math.round((1 - (Number(rd.online) || 0) / polls) * 1000) / 10 : null,
    aircraft: unique,
    noCallsign: Math.max(0, unique - named),
    noCallsignPct: pct(Math.max(0, unique - named), unique),
    updatedAt: p.nowMs,
  };
}

module.exports = { parseCsv, coverageWindows, missedFlights, computeDay, isDomestic, DOMESTIC_PLACES, EDGE_MS };
