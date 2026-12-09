// @ts-check
// 改標題／描述前後的點擊率比對（2026-12-09）。命令列在 scripts/ctr-review.js。
// 資料：data/search-console-daily/YYYY-MM-DD.json 的 page 列（keys[0] 是路徑，clicks／impressions／position）。
// 規則：改的那一天不算（Google 重新抓的時間不一定）；前後各取同樣天數；平均排名用曝光數加權。
// 顯著性用兩比例 z 檢定（點擊／曝光）——GSC 的小站數字很小，|z| < 1.96 就當「看不出差別」，不要寫成「點擊率提升」。

const DAY = 86400_000;

/** @param {string} d YYYY-MM-DD @param {number} n */
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** 路徑比對：結尾 * 是前綴比對，其他完全相同。GSC 的 key 偶爾是完整網址，先去掉網域 @param {string} key @param {string} pattern */
function matchPage(key, pattern) {
  const p = key.replace(/^https?:\/\/[^/]+/, "") || "/";
  return pattern.endsWith("*") ? p.startsWith(pattern.slice(0, -1)) : p === pattern;
}

/**
 * 前後兩段的日期（改的那天不算）；after 會被資料最後一天截短
 * @param {string} change @param {number} n @param {string} lastAvailable
 */
function windows(change, n, lastAvailable) {
  const before = { from: addDays(change, -n), to: addDays(change, -1) };
  const afterTo = addDays(change, n) < lastAvailable ? addDays(change, n) : lastAvailable;
  const after = { from: addDays(change, 1), to: afterTo };
  return { before, after };
}

/**
 * @typedef {{keys: string[], clicks: number, impressions: number, position: number}} Row
 * @typedef {{date: string, page?: Row[], pageQuery?: Row[]}} Day
 * @typedef {{clicks: number, impressions: number, ctr: number, position: number, days: number}} Stat
 */

/**
 * 一段日期內符合 patterns 的頁面加總
 * @param {Day[]} days @param {string[]} patterns @param {{from: string, to: string}} range
 * @returns {Stat}
 */
function sumRange(days, patterns, range) {
  let clicks = 0;
  let impressions = 0;
  let posWeighted = 0;
  let n = 0;
  for (const d of days) {
    if (d.date < range.from || d.date > range.to) continue;
    n++;
    for (const r of d.page ?? []) {
      if (!patterns.some((p) => matchPage(r.keys[0], p))) continue;
      clicks += r.clicks;
      impressions += r.impressions;
      posWeighted += r.position * r.impressions;
    }
  }
  return { clicks, impressions, ctr: impressions ? clicks / impressions : 0, position: impressions ? posWeighted / impressions : 0, days: n };
}

/**
 * 兩比例 z 值（後－前）；任一邊沒曝光回 0
 * @param {Stat} a @param {Stat} b
 */
function zScore(a, b) {
  if (!a.impressions || !b.impressions) return 0;
  const p = (a.clicks + b.clicks) / (a.impressions + b.impressions);
  const se = Math.sqrt(p * (1 - p) * (1 / a.impressions + 1 / b.impressions));
  return se ? (b.ctr - a.ctr) / se : 0;
}

/**
 * 白話結論
 * @param {Stat} before @param {Stat} after
 */
function verdict(before, after) {
  if (before.impressions < 100 || after.impressions < 100) return "樣本太小（任一段曝光 < 100），先不下結論";
  const z = zScore(before, after);
  if (Math.abs(z) < 1.96) return `看不出差別（z=${z.toFixed(2)}）`;
  return `${z > 0 ? "點擊率上升" : "點擊率下降"}（z=${z.toFixed(2)}，95% 信心）`;
}

/**
 * 一段日期內某頁的搜尋字前 n 名（照曝光）
 * @param {Day[]} days @param {string[]} patterns @param {{from: string, to: string}} range @param {number} n
 */
function topQueries(days, patterns, range, n) {
  /** @type {Map<string, {clicks: number, impressions: number}>} */
  const m = new Map();
  for (const d of days) {
    if (d.date < range.from || d.date > range.to) continue;
    for (const r of d.pageQuery ?? []) {
      if (!patterns.some((p) => matchPage(r.keys[0], p))) continue;
      const cur = m.get(r.keys[1]) ?? { clicks: 0, impressions: 0 };
      cur.clicks += r.clicks;
      cur.impressions += r.impressions;
      m.set(r.keys[1], cur);
    }
  }
  return [...m].sort((a, b) => b[1].impressions - a[1].impressions).slice(0, n).map(([q, s]) => ({ query: q, ...s }));
}

module.exports = { addDays, matchPage, windows, sumRange, zScore, verdict, topQueries };
