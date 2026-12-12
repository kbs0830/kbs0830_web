import type { Route } from "next";
import { isGuideIntent, synonymVariants } from "@/shared/site/search-synonyms";

// /tools 頁內搜尋的比對與排序（2026-12-12：搜「地震」「連假」時「我的日本旅程」排在真正的工具前面，Enter 開錯）。
// 原本只用 matchItems 判斷「中不中」，順序沿用畫面上的組別順序；現在中的列照相關度排：
//   0 名稱（中／英）開頭符合 → 1 名稱包含 → 2 一句話包含 → 3 只有長說明／組名等隱藏字命中。同級照原本的畫面順序。
// 子頁（有 row）命中算主卡那一列的分數；一列取它所有命中項目裡最好的一級。
// 這支是純函式、沒有 client 相依，ToolSearch（畫面）跟單元測試共用。

// href＝中文網址（列的 key，跟 ToolRow 的 data-tool 一樣）；link＝Enter 要開的網址（英文頁是 /en/…）
// row：這一項要顯示哪一列（data-tool）。清單合併的子頁沒有自己的列、住在主卡底下，搜到子頁就把主卡那一列留下來；沒填＝自己那一列
// line：一句話（比長說明更能代表這個工具在做什麼，排序比 keywords 前一級）
export type SearchItem = { href: Route; link: Route; title: string; sub: string; line?: string; keywords: string; group: string; row?: Route };

// 分開寫不用 ??：兩個 Route 湊成聯集會 TS2590
export function rowOf(h: SearchItem): string {
  if (h.row) return h.row;
  return h.href;
}

export type SearchHit = { item: SearchItem; row: string; score: number };

const terms = (query: string) => query.toLowerCase().split(/\s+/).filter(Boolean);

function scoreWith(item: SearchItem, ts: string[]): number {
  const name = `${item.title} ${item.sub}`.toLowerCase();
  const line = (item.line ?? "").toLowerCase();
  const hay = `${name} ${line} ${item.keywords}`.toLowerCase();
  if (!ts.every((t) => hay.includes(t))) return -1;
  if (item.title.toLowerCase().startsWith(ts[0]) || item.sub.toLowerCase().startsWith(ts[0])) return 0;
  if (ts.every((t) => name.includes(t))) return 1;
  if (ts.every((t) => `${name} ${line}`.includes(t))) return 2;
  return 3;
}

/**
 * 0 名稱開頭、1 名稱包含、2 一句話包含、3 只有隱藏字命中；沒全中回 -1（多個詞 AND、不分大小寫、包含）。
 * 同義詞（2026-12-13，S-13；表在 shared/site/search-synonyms.ts）：原本的字找不到、換同義詞才找到的，分數＋1.5（同樣的四級）：同義詞的名稱命中，排在原字的名稱命中之後、原字只有說明命中之前。
 */
export function scoreItem(item: SearchItem, query: string): number {
  const ts = terms(query);
  if (ts.length === 0) return -1;
  const own = scoreWith(item, ts);
  if (own >= 0) return own;
  // 「日本指南」「福岡攻略」：沒有指南頁，日本旅行那一組的工具算 4 級（原字命中之後、同義詞之前）
  let best = isGuideIntent(query) && item.group === "jp-trip" ? 4 : -1;
  for (const v of synonymVariants(query)) {
    const s = scoreWith(item, terms(v));
    if (s >= 0 && (best < 0 || s + 1.5 < best)) best = s + 1.5;
  }
  return best;
}

/** 命中的項目，照「相關度、再原本順序」排；items 要是畫面上的順序 */
export function rankHits(items: SearchItem[], query: string): SearchHit[] {
  const hits: (SearchHit & { i: number })[] = [];
  items.forEach((item, i) => {
    const score = scoreItem(item, query);
    if (score >= 0) hits.push({ item, row: rowOf(item), score, i });
  });
  return hits.sort((a, b) => a.score - b.score || a.i - b.i).map(({ i: _i, ...h }) => h);
}

/** 看得到的列，照相關度排（一列取它最好的一級）；第一個就是 Enter 要開的 */
export function rankRows(hits: SearchHit[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const h of hits) {
    if (seen.has(h.row)) continue;
    seen.add(h.row);
    out.push(h.row);
  }
  return out;
}
