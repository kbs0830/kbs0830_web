// Ctrl+K 搜尋字的清理與檢查（純函式，前後端與測試共用，不讀檔）。見 site-search.ts。

export const MIN_TERM = 2;
export const MAX_TERM = 40;

/**
 * 整理成可以記的字：Unicode 正規化、小寫、空白收成一個；太短、太長、
 * 像個資的（email、網址、連續 6 位以上數字：電話、身分證、訂位代號這類）一律不收，回 null
 */
export function cleanSearchTerm(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
  if (t.length < MIN_TERM || t.length > MAX_TERM) return null;
  // 當物件 key 用，不能是會動到原型的名字（site-search.ts 的 rows[term]）
  if (t === "__proto__" || t === "constructor" || t === "prototype") return null;
  if (/[@＠]/.test(t) || /https?:|www\.|\.(com|net|org|jp|tw)\b/.test(t)) return null;
  if (/\d[\d\s-]{5,}\d/.test(t)) return null;
  // 控制字元、只有符號的
  if (/[\u0000-\u001f\u007f]/.test(t) || !/[\p{L}\p{N}]/u.test(t)) return null;
  return t;
}

/** 點的目標只收站內路徑（/tools/xxx、/en/blog/xxx），不收外部網址、查詢字串、過長的 */
export function isClickTarget(href: unknown): href is string {
  return typeof href === "string" && href.length <= 120 && /^\/[a-z0-9\-_/%.]*$/i.test(href) && !href.includes("//");
}
