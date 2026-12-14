// 首頁「今日市場氣氛」的純邏輯（2026-12-14，TODO「首頁每日市場氣氛」）：解析來源、算漲跌、檢查／備用氣氛句。
// 抓資料與寫檔在 scripts/market-mood.js；這支沒有 I/O，單元測試在 market-mood.test.ts。
// 使用者原話：「每天首頁可以稍微更新一下台股跟日經還有納斯達克指數，稍微用一句AI來感受一下今天的市場氣氛，不需要什麼專業分析」
// → 氣氛句只描述「今天大家心情如何」：不給買賣建議、不預測、不寫「建議」（檢查不過就用依漲跌決定的固定句子）。

/** @typedef {{ id: "taiex" | "nikkei" | "nasdaq", close: number, changePct: number, date: string, source: string }} MarketIndex */
/** @typedef {{ "zh-Hant": string, en: string, ja: string }} MoodText */

const SOURCES = {
  taiex: "TWSE",
  nikkei: "FRED (Nikkei)",
  nasdaq: "FRED (Nasdaq)",
};

/** 民國年 1151211 → 2026-12-11 */
function rocDate(s) {
  const m = /^(\d{3})(\d{2})(\d{2})$/.exec(String(s).trim());
  return m ? `${Number(m[1]) + 1911}-${m[2]}-${m[3]}` : null;
}

const num = (s) => {
  const n = Number(String(s).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};

/**
 * TWSE OpenAPI /v1/exchangeReport/MI_INDEX（每日收盤行情的指數表）→ 發行量加權股價指數。
 * 「漲跌百分比」本身帶正負號；有些日子是空的，就用「漲跌」（+／-）＋「漲跌點數」自己算。
 * @param {unknown} rows @returns {MarketIndex | null}
 */
function parseTwse(rows) {
  if (!Array.isArray(rows)) return null;
  const r = rows.find((x) => x && x["指數"] === "發行量加權股價指數");
  if (!r) return null;
  const close = num(r["收盤指數"]);
  const date = rocDate(r["日期"]);
  if (close === null || !date) return null;
  let pct = num(r["漲跌百分比"]);
  if (pct === null || r["漲跌百分比"] === "") {
    const pts = num(r["漲跌點數"]);
    if (pts === null) return null;
    const signed = r["漲跌"] === "-" ? -pts : pts;
    pct = (signed / (close - signed)) * 100;
  }
  return { id: "taiex", close, changePct: Math.round(pct * 100) / 100, date, source: SOURCES.taiex };
}

/**
 * FRED fredgraph.csv（DATE,VALUE；休市日 VALUE 是 "." 或空）→ 最後一個交易日收盤＋跟前一個交易日比的漲跌%。
 * @param {string} csv @param {"nikkei" | "nasdaq"} id @returns {MarketIndex | null}
 */
function parseFred(csv, id) {
  const rows = String(csv)
    .trim()
    .split(/\r?\n/)
    .slice(1)
    .map((line) => line.split(","))
    .map(([d, v]) => ({ date: d, value: num(v) }))
    .filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.value !== null && r.value > 0);
  if (rows.length < 2) return null;
  const last = rows[rows.length - 1];
  const prev = rows[rows.length - 2];
  const pct = ((last.value - prev.value) / prev.value) * 100;
  return { id, close: last.value, changePct: Math.round(pct * 100) / 100, date: last.date, source: SOURCES[id] };
}

/**
 * Yahoo Finance chart JSON（query1.finance.yahoo.com/v8/finance/chart/^N225；非官方、不用金鑰，站上日幣走勢也用它）→ 最後一個「收完盤」的交易日。
 * 比 FRED 新（FRED 晚一天）：日經 15:10 那次就拿得到當天收盤。盤中（現在落在 currentTradingPeriod.regular 裡）最後一根還沒收盤 → 不算，往前一根。
 * 日期用交易所當地時間（gmtoffset）
 * @param {unknown} json @param {"nikkei" | "nasdaq"} id @param {number} nowSec @returns {MarketIndex | null}
 */
function parseYahoo(json, id, nowSec = Math.floor(Date.now() / 1000)) {
  const r = /** @type {any} */ (json)?.chart?.result?.[0];
  const ts = r?.timestamp;
  const closes = r?.indicators?.quote?.[0]?.close;
  if (!Array.isArray(ts) || !Array.isArray(closes)) return null;
  const off = Number(r.meta?.gmtoffset) || 0;
  const reg = r.meta?.currentTradingPeriod?.regular;
  const open = reg && nowSec >= reg.start && nowSec < reg.end;
  let bars = ts.map((t, i) => ({ t, c: closes[i] })).filter((b) => typeof b.c === "number" && b.c > 0);
  const day = (t) => new Date((t + off) * 1000).toISOString().slice(0, 10);
  if (open && bars.length && reg && day(bars[bars.length - 1].t) === day(reg.start)) bars = bars.slice(0, -1);
  if (bars.length < 2) return null;
  const last = bars[bars.length - 1];
  const prev = bars[bars.length - 2];
  const close = Math.round(last.c * 100) / 100;
  const pct = ((last.c - prev.c) / prev.c) * 100;
  return { id, close, changePct: Math.round(pct * 100) / 100, date: day(last.t), source: "Yahoo Finance" };
}

/** 三個指數漲跌的大方向：up／down／mixed／flat */
function direction(indices) {
  const ps = indices.map((i) => i.changePct);
  if (!ps.length) return "flat";
  const avg = ps.reduce((a, b) => a + b, 0) / ps.length;
  if (ps.every((p) => Math.abs(p) < 0.3)) return "flat";
  if (ps.every((p) => p > 0)) return avg >= 1.5 ? "bigUp" : "up";
  if (ps.every((p) => p < 0)) return avg <= -1.5 ? "bigDown" : "down";
  return "mixed";
}

/** Ollama 不能用、或寫出來的句子檢查不過時的固定句子（依漲跌決定） @returns {MoodText} */
function fallbackMood(indices) {
  const T = {
    bigUp: { "zh-Hant": "三個市場一起大漲，今天的氣氛很熱鬧。", en: "All three markets jumped today; the mood is lively.", ja: "三つの市場がそろって大きく上昇、にぎやかな一日。" },
    up: { "zh-Hant": "三個市場都小漲，氣氛輕鬆。", en: "All three markets edged up; a relaxed day.", ja: "三つの市場がそろって小幅高、穏やかな雰囲気。" },
    bigDown: { "zh-Hant": "三個市場一起重挫，今天的氣氛有點緊張。", en: "All three markets fell hard; the mood is tense.", ja: "三つの市場がそろって大きく下落、少しピリッとした一日。" },
    down: { "zh-Hant": "三個市場都小跌，氣氛有點安靜。", en: "All three markets slipped a little; a quiet day.", ja: "三つの市場がそろって小幅安、静かな雰囲気。" },
    mixed: { "zh-Hant": "漲跌互見，三個市場各走各的。", en: "A mixed day; each market went its own way.", ja: "上げ下げまちまち、市場ごとに別々の動き。" },
    flat: { "zh-Hant": "三個市場都沒什麼動，平靜的一天。", en: "Barely any movement; a calm day.", ja: "どの市場もほぼ横ばい、静かな一日。" },
  };
  return T[direction(indices)];
}

// 不能出現的字：買賣建議、預測、「建議」（中英日）
const BANNED = [
  /建議|推薦|買進|賣出|進場|出場|加碼|減碼|抄底|停損|預測|預計|將會|會漲|會跌|明天|下週|投資/,
  /\b(buy|sell|recommend|advice|advise|should|predict|forecast|tomorrow|next week|invest)/i,
  /買い|売り|おすすめ|推奨|勧め|予想|予測|明日|来週|投資/,
];
const HAN = /[぀-ヿ㐀-鿿]/;

/**
 * 檢查 AI 寫的三語句子：長度（中日 30 字、英 90 字元）、沒有禁用字、英文沒有漢字、中日有漢字或假名。不合格回 null
 * @param {unknown} raw @returns {MoodText | null}
 */
function checkMood(raw) {
  if (!raw || typeof raw !== "object") return null;
  /** @type {Record<string, unknown>} */
  const o = /** @type {any} */ (raw);
  const zh = typeof o.zh === "string" ? o.zh.trim() : "";
  const en = typeof o.en === "string" ? o.en.trim() : "";
  const ja = typeof o.ja === "string" ? o.ja.trim() : "";
  if (!zh || !en || !ja) return null;
  if ([...zh].length > 30 || [...ja].length > 30 || en.length > 90) return null;
  if (HAN.test(en) || !HAN.test(zh) || !HAN.test(ja)) return null;
  if (BANNED.some((re) => re.test(zh) || re.test(en) || re.test(ja))) return null;
  if (/[\r\n]/.test(zh + en + ja)) return null;
  return { "zh-Hant": zh, en, ja };
}

/** 給 Ollama 的提示：只描述氣氛、不給建議 @param {MarketIndex[]} indices */
function moodPrompt(indices) {
  const names = { taiex: "台股加權指數", nikkei: "日經 225", nasdaq: "那斯達克綜合指數" };
  const lines = indices.map((i) => `${names[i.id]}：${i.close}（${i.changePct >= 0 ? "+" : ""}${i.changePct}%，${i.date}）`).join("\n");
  return [
    "以下是最近一個交易日的三個股價指數收盤：",
    lines,
    "",
    "請用一句很輕鬆的話形容「今天市場的氣氛」，像朋友聊天，不要專業分析。",
    "規則：不要給任何買賣建議、不要預測未來、不要出現「建議」「投資」「明天」這類字、不要列數字。",
    '只回 JSON：{"zh":"繁體中文一句（30 字以內）","en":"English, one short sentence (under 90 characters, no Chinese characters)","ja":"日本語で一文（30 字以内）"}',
  ].join("\n");
}

module.exports = { parseTwse, parseFred, parseYahoo, direction, fallbackMood, checkMood, moodPrompt, rocDate };
