// 部落格全文搜尋（TODO A6，2026-11-21）。不用 Pagefind：文章只有幾篇，自己做的索引幾十 KB，
// 而且中文直接用「包含」比對就準（Pagefind 的中文斷詞要另外測）；也不用在正式站目錄裝新套件。
// build 時 /blog/search-index.json 產生索引 → 訪客第一次點搜尋框才下載 → 瀏覽器裡比對。

export interface IndexedPost {
  slug: string;
  title: string;
  titleEn: string;
  date: string;
  tags: string[];
  description: string;
  text: string; // 全文的純文字（程式碼也留著：常常就是要搜指令名稱）
}

export interface SearchHit {
  slug: string;
  title: string;
  date: string;
  snippet: { before: string; match: string; after: string } | null;
  score: number;
}

/** MDX 原文 → 搜尋用的純文字 */
export function plainText(md: string): string {
  return md
    .replace(/```[^\n]*\n?/g, " ") // 程式碼區塊的 ``` 那行（內容留著）
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/^\s*(?:[-*]|\d+\.|>)\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * 空白分開的每個詞都要出現（AND）。分數：標題 ×10、tag ×6、摘要 ×4、內文每次出現 ×1（最多 10）。
 * 片段取第一個詞在內文第一次出現的前後 40 字。
 */
// 小寫版本每篇只算一次（2026-11-30，Galaxy A21s 實測）：原本每打一個字就把全部文章（約 300 KB）重新轉小寫、
// 內文出現次數用 split 數（每次產生一個大陣列），低階手機打字一直頓。索引物件不變，用 WeakMap 記著
const lowered = new WeakMap<IndexedPost, { title: string; tags: string; desc: string; text: string }>();
function lower(p: IndexedPost) {
  let v = lowered.get(p);
  if (!v) {
    v = { title: `${p.title} ${p.titleEn}`.toLowerCase(), tags: p.tags.join(" ").toLowerCase(), desc: p.description.toLowerCase(), text: p.text.toLowerCase() };
    lowered.set(p, v);
  }
  return v;
}

/**
 * 索引一到就把每篇的小寫版先算好（2026-12-02，A2）：原本第一次搜尋才算，整個打字當下在 render 裡做完（A21s 約 300ms 的長任務）。
 * 每 `batch` 篇讓出一次主執行緒，之後第一個字就只剩比對。yieldFn 由呼叫端傳入（搜尋框用 lib/client/yield-to-main）。
 */
export async function warmSearchIndex(index: IndexedPost[], yieldFn: () => Promise<void>, batch = 4): Promise<void> {
  for (let i = 0; i < index.length; i++) {
    lower(index[i]);
    if ((i + 1) % batch === 0) await yieldFn();
  }
}

/** t 在 text 裡出現幾次，數到 max 就停（不產生陣列） */
function countUpTo(text: string, t: string, max: number): number {
  let n = 0;
  for (let at = text.indexOf(t); at >= 0 && n < max; at = text.indexOf(t, at + t.length)) n++;
  return n;
}

export function searchPosts(index: IndexedPost[], query: string, limit = 10): SearchHit[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const hits: SearchHit[] = [];
  for (const p of index) {
    const { title, tags, desc, text } = lower(p);
    let score = 0;
    let all = true;
    for (const t of terms) {
      const inBody = countUpTo(text, t, 10);
      const s = (title.includes(t) ? 10 : 0) + (tags.includes(t) ? 6 : 0) + (desc.includes(t) ? 4 : 0) + inBody;
      if (!s) {
        all = false;
        break;
      }
      score += s;
    }
    if (!all) continue;
    const at = text.indexOf(terms[0]);
    const snippet =
      at < 0
        ? null
        : {
            before: (at > 40 ? "…" : "") + p.text.slice(Math.max(0, at - 40), at),
            match: p.text.slice(at, at + terms[0].length),
            after: p.text.slice(at + terms[0].length, at + terms[0].length + 40) + (at + terms[0].length + 40 < p.text.length ? "…" : ""),
          };
    hits.push({ slug: p.slug, title: p.title, date: p.date, snippet, score });
  }
  return hits.sort((a, b) => b.score - a.score || b.date.localeCompare(a.date)).slice(0, limit);
}
