import { runsOf } from "./search-text";

// 文章的「即時層」（2026-12-10 搜尋提速）：/posts-lite.json 只有每篇的標題、標籤、摘要前 80 字（br 約 22 KB，
// 以前的全文索引是 277 KB），第一次點搜尋框／打開 Ctrl+K 才下載。打字當下就在瀏覽器比對先顯示，
// 伺服器的全文搜尋（/api/search/text，一來一回 0.3 秒上下）回來後只在後面補上「內文才有」的文章，已經出現的不換位置。
// 為什麼摘要只留前 80 字：25 個常見查詢、伺服器前三名有幾篇也被即時層找到——只放標題＋標籤 43/75、摘要前 80 字 60/75、整段摘要 65/75，
// 但整段摘要要 30 KB；前 80 字多半已經是那篇在講什麼（量測在文章 site-search-fts5）。

export interface PostLite {
  /** 站內路徑（/blog/x、/en/blog/x） */
  h: string;
  /** 標題 */
  t: string;
  /** 日期 YYYY-MM-DD */
  d: string;
  /** 只拿來比對、不顯示：標籤、系列名稱、摘要前 80 字 */
  k: string;
}

export interface PostsLite {
  /** 中文文章（新的在前） */
  zh: PostLite[];
  /** 有英文版的文章（英文頁的 Ctrl+K 用） */
  en: PostLite[];
}

export const POSTS_LITE_URL = "/posts-lite.json";
export const POSTS_LITE_SUMMARY = 80;

export function isPostsLite(x: unknown): x is PostsLite {
  const o = x as PostsLite | null;
  return !!o && Array.isArray(o.zh) && Array.isArray(o.en);
}

const norm = (s: string) => s.normalize("NFKC").toLowerCase();
const WORD_CHAR = /[\p{L}\p{N}\p{M}]/u;
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** 英數詞要從詞頭開始比（跟伺服器的前綴比對一樣）：搜 "ai" 不要比到 "email"、"detail" */
function hasWordPrefix(hay: string, word: string): boolean {
  for (let at = hay.indexOf(word); at >= 0; at = hay.indexOf(word, at + 1)) {
    const prev = at > 0 ? hay[at - 1] : "";
    if (!prev || !WORD_CHAR.test(prev) || CJK.test(prev)) return true;
  }
  return false;
}

/**
 * 即時比對：查詢切成漢字段／英數詞（跟伺服器同一個 runsOf），每一段都要出現（AND）。漢字段＝原文有這串字（跟伺服器的詞組比對一樣），
 * 英數詞＝從詞頭開始比。分數：出現在標題 10、標籤／摘要 4（跟伺服器的欄位權重同方向），同分新的在前。最多回 limit 筆。
 * 不打空格的整句（「高雄福岡航班」）這裡比不到，交給伺服器的退一步查詢。
 */
export function matchPostsLite(items: readonly PostLite[], query: string, limit: number): PostLite[] {
  const runs = runsOf(query);
  if (runs.length === 0) return [];
  const scored: { p: PostLite; score: number }[] = [];
  for (const p of items) {
    const title = norm(p.t);
    const rest = norm(p.k);
    let score = 0;
    for (const r of runs) {
      const has = (hay: string) => (r.kind === "cjk" ? hay.includes(r.text) : hasWordPrefix(hay, r.text));
      const s = has(title) ? 10 : has(rest) ? 4 : 0;
      if (s === 0) {
        score = 0;
        break;
      }
      score += s;
    }
    if (score > 0) scored.push({ p, score });
  }
  // 穩定排序：同分維持清單原本的順序（新的在前）
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((x) => x.p);
}

/**
 * 即時層＋伺服器結果合併成一張清單，規則只有一條：**已經顯示的不換位置**。
 * 即時命中在前（照即時層自己的順序），伺服器結果裡沒出現過的接在後面（照伺服器的順序），補到 limit 筆為止。
 * 伺服器結果晚到、或換成新一批，前面的列都不動，只有最後面幾列會增減——手機上清單不會整個跳動。
 */
export function mergeHits<T extends { href: string }>(instant: readonly T[], server: readonly T[], limit: number): T[] {
  const out = instant.slice(0, limit);
  const seen = new Set(out.map((x) => x.href));
  for (const x of server) {
    if (out.length >= limit) break;
    if (seen.has(x.href)) continue;
    seen.add(x.href);
    out.push(x);
  }
  return out;
}
