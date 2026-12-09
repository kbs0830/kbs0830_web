// /api/search/text 的回傳型別（伺服器與前端共用；不放任何會把伺服器模組拖進 client 的 import）。
// 放在 shared（不是 features/site-search）：shared/layout/QuickJump.tsx 要用，而 shared 不能 import 功能（docs/architecture.md 邊界規則）。

export type SearchKind = "post" | "tool" | "project" | "page";
export const SEARCH_KINDS: readonly SearchKind[] = ["post", "tool", "project", "page"];
export type SearchLang = "zh" | "en";

export interface SearchSnippet {
  before: string;
  match: string;
  after: string;
}

export interface SearchResult {
  kind: SearchKind;
  /** 這筆內容的語言：英文頁查詢時「有英文版的」lang＝en 排在前面，沒有英文版的中文文章 lang＝zh 跟在後面（前端標「in Chinese」） */
  lang: SearchLang;
  /** 站內路徑（/blog/x、/en/blog/x、/tools/x…） */
  href: string;
  title: string;
  /** 副標：文章是日期、作品／頁面是英文名 */
  sub: string;
  /** 命中處前後文；只命中標題、標籤時是 null */
  snippet: SearchSnippet | null;
  /** bm25 分數取正值（越大越相關），只拿來對照、不要寫死門檻 */
  score: number;
}

export interface SearchResponse {
  q: string;
  results: SearchResult[];
  /** 這次查詢伺服器端花的毫秒（含第一次建索引） */
  tookMs: number;
}
