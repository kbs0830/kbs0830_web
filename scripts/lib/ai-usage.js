// AI 額度快照（data/ai-usage.json）讀寫：scripts/ai-usage.js、scripts/ask-gemini.js 寫，後台 /admin/workers 的「AI 額度」卡讀。CommonJS。
// 2026-12-07：使用者要在工人看板同時看 Claude 跟 Gemini 的額度。Claude 額度只有總機（get_usage 工具）讀得到，由總機寫檔；網站只讀檔、不 spawn agy。
//
// 檔案格式（數字一律是「已用 %」）：
//   { version: 1,
//     claude: { updatedAt, fiveHour: {used, resetAt}, weekly: {...}, fable?: {...} },
//     gemini: { updatedAt, fiveHour: {...}, weekly: {...} } }
// resetAt 是 ISO 字串；updatedAt 是 ISO 字串。
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { mainRoot } = require("./dispatch");

/** 快照超過這麼久沒更新就標「舊資料」 */
const STALE_MS = 30 * 60_000;
const CLAUDE_CAP = 97; // Claude 每週用到 97% 收尾
// Gemini 最多用到 97%（剩 3% 停）：跟 ask-gemini 擋送出的門檻共用同一個常數，不要各寫一份
const GEMINI_CAP = 100 - require("./gemini").MIN_REMAINING;

function aiUsageFile() {
  return process.env.AI_USAGE_FILE || path.join(process.env.DATA_DIR || path.join(mainRoot(), "data"), "ai-usage.json");
}

const pct = (v) => (Number.isFinite(v) ? Math.min(100, Math.max(0, Math.round(v * 10) / 10)) : null);
const iso = (v) => {
  const t = typeof v === "string" ? Date.parse(v) : NaN;
  return Number.isFinite(t) && t > 0 ? new Date(t).toISOString() : null;
};

/** 一格：{used, resetAt}；已用 % 不合法回 null */
function win(used, resetAt) {
  const u = pct(Number(used));
  return u === null ? null : { used: u, resetAt: iso(resetAt) };
}

/** 讀檔並整理成合法的樣子；不存在或壞掉回空殼（網頁不能因為壞資料掛掉） */
function normalize(raw) {
  const one = (src, keys) => {
    if (!src || typeof src !== "object") return null;
    const out = { updatedAt: iso(src.updatedAt) };
    for (const k of keys) out[k] = win(src[k]?.used, src[k]?.resetAt);
    return out;
  };
  return { claude: one(raw?.claude, ["fiveHour", "weekly", "fable"]), gemini: one(raw?.gemini, ["fiveHour", "weekly"]) };
}

function readAiUsage(file = aiUsageFile()) {
  try {
    return normalize(JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ file, "utf8")));
  } catch {
    return normalize(null);
  }
}

/** 整份換掉某一邊（claude／gemini），另一邊保留；寫 .tmp 再改名 */
function writeSide(side, snapshot, file = aiUsageFile()) {
  let cur = {};
  try {
    cur = JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ file, "utf8")) ?? {};
  } catch {}
  const next = { ...cur, version: 1, [side]: snapshot };
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2));
  fs.renameSync(tmp, file);
  return next;
}

/** @param {{fiveHour?: [number, string], weekly?: [number, string], fable?: [number, string]}} v 各格為 [已用%, 重置時間] */
function writeClaude(v, now = Date.now(), file = aiUsageFile()) {
  const snap = { updatedAt: new Date(now).toISOString() };
  for (const k of ["fiveHour", "weekly", "fable"]) if (v[k]) snap[k] = win(v[k][0], v[k][1]) ?? undefined;
  return writeSide("claude", snap, file);
}

/** agy usage 的 rows（parseUsage 的輸出，是「剩餘 %」）→ 已用 % 寫入 */
function writeGemini(rows, now = Date.now(), file = aiUsageFile()) {
  const gem = rows.filter((r) => r.group.startsWith("Gemini"));
  const pick = (w) => {
    const r = gem.find((x) => x.window.startsWith(w));
    return r ? win(100 - r.remaining, r.resetAt) : null;
  };
  const fiveHour = pick("Five");
  const weekly = pick("Weekly");
  if (!fiveHour && !weekly) return null; // 讀不到就不覆蓋上一份
  return writeSide("gemini", { updatedAt: new Date(now).toISOString(), fiveHour: fiveHour ?? undefined, weekly: weekly ?? undefined }, file);
}

const isStale = (updatedAt, now = Date.now()) => !updatedAt || now - Date.parse(updatedAt) > STALE_MS;

/** 到重置前，平均每天還能用幾 %（用到 cap 為止）；已超過或重置時間不明回 null */
function dailyBudget(used, resetAt, cap = GEMINI_CAP, now = Date.now()) {
  const t = resetAt ? Date.parse(resetAt) : NaN;
  if (!Number.isFinite(t) || t <= now) return null;
  const days = (t - now) / 86_400_000;
  return Math.round((Math.max(0, cap - used) / Math.max(days, 1 / 24)) * 10) / 10;
}

module.exports = { STALE_MS, CLAUDE_CAP, GEMINI_CAP, aiUsageFile, readAiUsage, writeClaude, writeGemini, isStale, dailyBudget };
