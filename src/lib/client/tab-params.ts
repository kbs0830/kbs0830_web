// 一頁有兩個以上的計算機（分頁）、網址參數名字又一樣時（日本消費稅 yen／mode／rate 跟退稅試算 yen／mode／rate／date），
// 各自只認「自己那一頁」的參數：網址 hash 是 #<分頁 key>（舊網址轉址帶 #refund；Tabs 的 syncHash 點分頁時也會寫）。
// 沒有 hash 就是預設分頁（第一個）。2026-12-02 小工具整併。只在瀏覽器用（元件在 <Suspense> 裡、useState 初始值呼叫）
const EMPTY = new URLSearchParams();

/** hash 對得上這個分頁（isDefault＝它是第一個分頁，沒有 hash 也算）才回傳 params，否則回傳空的 */
export function ownParams(params: URLSearchParams, tab: string, isDefault: boolean, otherTabs: readonly string[]): URLSearchParams {
  if (typeof location === "undefined") return params;
  const h = decodeURIComponent(location.hash.slice(1));
  if (h === tab || (isDefault && !otherTabs.includes(h))) return params;
  return EMPTY;
}

/** replaceState 用：只換 ?query，保留目前的 #hash，不然分頁會掉回第一個 */
export function replaceQuery(query: string) {
  const q = query === "?" || query === "" ? location.pathname : query.startsWith("?") ? query : `?${query}`;
  history.replaceState(null, "", `${q}${location.hash}`);
}
