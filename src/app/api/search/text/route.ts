import { connection, NextResponse, type NextRequest } from "next/server";
import { clientIp, RateLimiter } from "@/shared/server/request-guard";
import { getSiteIndex } from "@/features/site-search/lib/site-index";
import { SEARCH_KINDS, type SearchKind, type SearchResponse, type SearchResult } from "@/shared/site/search-types";

// 站內全文搜尋（2026-12-10）：GET /api/search/text?q=…&limit=…&kind=post,tool&locale=en  → SearchResponse
// 部落格搜尋框（/blog）跟 Ctrl+K 的「文章」一區共用。SQLite FTS5＋bm25＋中文 bigram，細節見 features/site-search/lib/tokenize.ts。
// 跟 /api/search（語意搜尋，問本機 Ollama 的 embedding）是兩支：那支吃 GPU、字面找不到時才問；這支純字面、不碰 AI、幾毫秒。
// - 為什麼是 /api/search/text 而不是 /api/search：後者已經是語意搜尋，404 頁、MCP、Ctrl+K 都在用，改格式會一起壞。
// - locale=en：先回有英文版的內容（lang=en），再接中文文章（lang=zh，前端標 in Chinese；有英文版的那篇，中文版也在這一組）；中文頁只回 lang=zh。
// - 防濫用（request-guard.ts）：查詢最多 80 字、limit 最多 20；每個 IP 每分鐘 60 次、全站每分鐘 600 次（只在記憶體算）。
// - 不記搜尋字（紀錄是 Ctrl+K 另外用 /api/site-search 送匿名彙總）。
// - Cache Components：開頭 await connection()＝每次請求即時算（要限流、索引在 process 記憶體裡，不能在 build 時凍結）。
//   回應 cache-control private、60 秒：同一個瀏覽器重打同一個字（退格再打）不用再問一次。

const perIp = new RateLimiter(60_000, 60, 600);
const MAX_QUERY = 80;
const MAX_LIMIT = 20;
const DEFAULT_LIMIT = 10;
const headers = { "cache-control": "private, max-age=60" };
const empty = (q: string, tookMs = 0) => NextResponse.json({ q, results: [], tookMs } satisfies SearchResponse, { headers });

export async function GET(req: NextRequest) {
  await connection();
  const sp = req.nextUrl.searchParams;
  // 先 NFKC 再截斷：有些全形／組合字元正規化後會變長（㈱→(株)、ﷺ→18 字），截完才正規化就會超過上限
  const q = (sp.get("q") ?? "").normalize("NFKC").trim().slice(0, MAX_QUERY);
  if (!q) return empty(q);
  if (perIp.limited(clientIp(req))) return NextResponse.json({ error: "查太多次了" }, { status: 429, headers: { "cache-control": "no-store" } });

  const limit = Math.min(Math.max(Math.trunc(Number(sp.get("limit"))) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const kinds = (sp.get("kind") ?? "").split(",").filter((k): k is SearchKind => (SEARCH_KINDS as readonly string[]).includes(k));
  const t0 = performance.now();
  const index = getSiteIndex();
  const results: SearchResult[] = index.search(q, { lang: sp.get("locale") === "en" ? "en" : "zh", kinds, limit });
  if (sp.get("locale") === "en") {
    // 沒有英文版的中文文章接在後面（英文頁的 Ctrl+K 標「in Chinese」）；只補文章，不補中文的工具、作品、頁面。
    // 有英文版的文章，中文版照樣在這一組（跟舊的 Ctrl+K 一樣：英文頁看得到「同一篇的中文版」）
    const zhKinds = kinds.length ? kinds.filter((k) => k === "post") : (["post"] as SearchKind[]);
    if (zhKinds.length) results.push(...index.search(q, { lang: "zh", kinds: zhKinds, limit }));
  }
  const body: SearchResponse = { q, results, tookMs: Math.round((performance.now() - t0) * 10) / 10 };
  return NextResponse.json(body, { headers });
}
