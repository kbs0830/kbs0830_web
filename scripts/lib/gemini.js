// @ts-check
// Antigravity CLI（agy）呼叫 Gemini 的純函式：解析額度、擋金鑰、組 prompt。給 scripts/ask-gemini.js 用（2026-12-07）。
// 為什麼要包一層：使用者要求「每次調動 gemini 都要跟 claude 一樣思考用量跟模型，並且監控 gemini 用量」。

/** 剩餘額度低於這個百分比就不送。2026-12-07 使用者：「在 google 重置時間到之前合理的分配使用，最多 97%」 */
const MIN_REMAINING = 3;

/**
 * 解析 `agy usage` 的輸出（每行：分類\t項目\t剩餘%\t重置時間）
 * @param {string} text
 * @returns {{ group: string, window: string, remaining: number, resetAt: string }[]}
 */
function parseUsage(text) {
  return text
    .split(/\r?\n/)
    .map((line) => line.split("\t").map((s) => s.trim()))
    .filter((cols) => cols.length >= 4 && /%$/.test(cols[2]))
    .map(([group, window, pct, resetAt]) => ({ group, window, remaining: Number(pct.replace("%", "")), resetAt }));
}

/**
 * Gemini 額度是否夠：5 小時與每週都要高於 MIN_REMAINING
 * @param {ReturnType<typeof parseUsage>} rows
 */
function geminiQuotaOk(rows) {
  const gem = rows.filter((r) => r.group.startsWith("Gemini"));
  if (gem.length === 0) return { ok: false, reason: "讀不到 Gemini 額度（agy usage 格式變了或沒登入）" };
  const low = gem.find((r) => r.remaining <= MIN_REMAINING);
  return low ? { ok: false, reason: `${low.window} 只剩 ${low.remaining}%（${low.resetAt} 重置）` } : { ok: true, reason: "" };
}

// 送出前擋：金鑰、私鑰、FR24 分享金鑰、.env 形式的密碼。不完整，只是最後一道；送什麼仍要先自己看過。
const SECRET_PATTERNS = [
  /\b[A-Z0-9_]*(SECRET|TOKEN|API_KEY|APIKEY|PASSWORD|PASSWD)[A-Z0-9_]*\s*[=:]\s*\S{6,}/,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /fr24key/i,
  /\bAIza[0-9A-Za-z_-]{30,}/, // Google API key
  /\bsk-[A-Za-z0-9_-]{20,}/, // OpenAI／Anthropic 形式
  /\bgh[pousr]_[A-Za-z0-9]{30,}/, // GitHub token
];

/** @param {string} text @returns {string | null} 命中的規則（不回傳內容本身） */
function findSecret(text) {
  const hit = SECRET_PATTERNS.find((re) => re.test(text));
  return hit ? String(hit) : null;
}

/** Windows 命令列上限 32,767 字元，扣掉其他參數留餘裕 */
const MAX_PROMPT_CHARS = 30_000;

/**
 * 組 prompt：內容直接放進文字（agy 在 headless 模式會想用工具讀 stdin，被自動拒絕後回空字串——2026-12-07 實測）
 * @param {string} task @param {string} [content] @param {string[]} [images] 截圖檔名（已複製到工作資料夾）
 */
function buildPrompt(task, content, images = []) {
  // 有圖：只准用 view_file 看工作資料夾裡這幾張（工作資料夾是只放這些圖的暫存資料夾；plan 模式下 view_file 讀工作資料夾不用另外開權限，2026-12-07 實測）
  const rule = images.length
    ? `只准用 view_file 看工作資料夾裡的這幾張圖：${images.join("、")}。不要用其他工具、不要執行指令、不要開瀏覽器、不要上網。\n`
    : "不要使用任何工具、不要讀檔或執行指令，只根據這段訊息回答。\n";
  const head = rule + task;
  return content ? `${head}\n===== 內容開始 =====\n${content}\n===== 內容結束 =====` : head;
}

/**
 * 每週額度怎麼分：到重置前平均每天還能用幾 %（留 MIN_REMAINING 不用）
 * @param {number} remaining 每週剩餘 % @param {string} resetAt ISO 時間 @param {number} [now]
 */
function dailyBudget(remaining, resetAt, now = Date.now()) {
  const days = Math.max((Date.parse(resetAt) - now) / 86400_000, 0.25);
  return { days: Math.round(days * 10) / 10, perDay: Math.max(Math.floor(((remaining - MIN_REMAINING) / days) * 10) / 10, 0) };
}

module.exports = { MIN_REMAINING, dailyBudget, MAX_PROMPT_CHARS, parseUsage, geminiQuotaOk, findSecret, buildPrompt };
