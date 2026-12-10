import { connection, NextResponse, type NextRequest } from "next/server";
import { clientIp, RateLimiter } from "@/shared/server/request-guard";
import { getSiteIndex } from "@/features/site-search/lib/site-index";
import { SEARCH_KINDS, type SearchKind, type SearchResponse, type SearchResult } from "@/shared/site/search-types";

// 站內全文搜尋（2026-12-10）：GET /api/search/text?q=…&limit=…&kind=post,tool&locale=en  → SearchResponse
// 部落格搜尋框（/blog）跟 Ctrl+K 的「文章」一區共用。SQLite FTS5＋bm25＋中文 bigram，細節見 features/site-search/lib/tokenize.ts。
// 跟 /api/search（語意搜尋，問本機 Ollama 的 embedding）是兩支：那支吃 GPU、字面找不到時才問；這支純字面、不碰 AI、幾毫秒。
// - 為什麼是 /api/search/text 而不是 /api/search：後者已經是語意搜尋，404 頁、MCP、Ctrl+K 都在用，改格式會一起壞。
// - locale=en：先回有英文版的內容（lang=en），再接中文文章（lang=zh，前端標 in Chinese；有英文版的那篇，中文版也在這一組）；中文頁只回 lang=zh。
// - 防濫用（request-guard.ts）：查詢最多 80 字、limit 最多 20；每個 IP 每分鐘 150 次、全站每分鐘 1500 次（只在記憶體算）。
//   2026-12-10 提速後前端每打一個字就送一次（新的字一到就 abort 舊的，但送出去的請求伺服器照樣收到、照樣算次數）：
//   英文一個字母一次，打一句 20 個字母的查詢就是 20 次，原本的每分鐘 60 次連續查三四句就會被擋。
//   放寬到 150／1500：一次查詢伺服器只花 1～2 毫秒，全站每分鐘 1500 次＝每秒 25 次，也只佔一個核心的幾個百分點。
// - 不記搜尋字（紀錄是 Ctrl+K 另外用 /api/site-search 送匿名彙總）。
// - Cache Components：開頭 await connection()＝每次請求即時算（要限流、索引在 process 記憶體裡，不能在 build 時凍結）。
// - 快取（2026-12-10，使用者：「Cloudflare 快取搜尋結果改呀」）：`public, max-age=60, s-maxage=86400`。
//   回應只跟網址（q、kind、limit、locale）有關、沒有任何跟使用者有關的東西（不看 cookie、IP 只拿來限流），所以可以讓 Cloudflare 存在邊緣：
//   同一個字第二個人搜就在台灣的節點直接回，不用穿過 Tunnel 回到桌機（桌機量：邊緣命中約 150 ms、打到這裡約 290 ms）。
//   - 邊緣存 1 天：文章只在部署時變，deploy.ps1 切槽後 cloudflare-config.ps1 -Purge 會清 `kbs0830.com/api/search/text` 這個 prefix（帶查詢字串的也清得到）。
//   - 瀏覽器存 60 秒：同一個瀏覽器退格再打同一個字不用再問一次；不拉長，免得部署後瀏覽器自己留著舊結果。
//   - Cloudflare 預設不存 /api/、沒副檔名的 JSON：要 cloudflare-config.ps1 第 5b 項的快取規則（kbs0830_cache_search，照 origin 的 Cache-Control）。
//   - 被限流的 429、出錯的 500 一律 no-store，不能被邊緣存起來變成「所有人都拿到 429」。
//   - 快取命中的請求不會到這裡：限流只數得到沒命中的（命中的本來就不花伺服器的力氣）。

const perIp = new RateLimiter(60_000, 150, 1500);
const MAX_QUERY = 80;
const MAX_LIMIT = 20;
const DEFAULT_LIMIT = 10;
const headers = { "cache-control": "public, max-age=60, s-maxage=86400" };
const noStore = { "cache-control": "no-store" };
const empty = (q: string, tookMs = 0) => NextResponse.json({ q, results: [], tookMs } satisfies SearchResponse, { headers });

export async function GET(req: NextRequest) {
  await connection();
  const sp = req.nextUrl.searchParams;
  // 先 NFKC 再截斷：有些全形／組合字元正規化後會變長（㈱→(株)、ﷺ→18 字），截完才正規化就會超過上限
  const q = (sp.get("q") ?? "").normalize("NFKC").trim().slice(0, MAX_QUERY);
  if (!q) return empty(q);
  if (perIp.limited(clientIp(req))) return NextResponse.json({ error: "查太多次了" }, { status: 429, headers: noStore });

  const limit = Math.min(Math.max(Math.trunc(Number(sp.get("limit"))) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const kinds = (sp.get("kind") ?? "").split(",").filter((k): k is SearchKind => (SEARCH_KINDS as readonly string[]).includes(k));
  const t0 = performance.now();
  let results: SearchResult[];
  try {
    const index = getSiteIndex();
    results = index.search(q, { lang: sp.get("locale") === "en" ? "en" : "zh", kinds, limit });
    if (sp.get("locale") === "en") {
      // 沒有英文版的中文文章接在後面（英文頁的 Ctrl+K 標「in Chinese」）；只補文章，不補中文的工具、作品、頁面。
      // 有英文版的文章，中文版照樣在這一組（跟舊的 Ctrl+K 一樣：英文頁看得到「同一篇的中文版」）
      const zhKinds = kinds.length ? kinds.filter((k) => k === "post") : (["post"] as SearchKind[]);
      if (zhKinds.length) results.push(...index.search(q, { lang: "zh", kinds: zhKinds, limit }));
    }
  } catch (e) {
    // 建索引、查詢出錯：明確 no-store（不交給 Next 的預設錯誤回應），邊緣不會把錯誤存一天
    console.error("[search/text]", e);
    return NextResponse.json({ error: "搜尋暫時無法使用" }, { status: 500, headers: noStore });
  }
  const body: SearchResponse = { q, results, tookMs: Math.round((performance.now() - t0) * 10) / 10 };
  return NextResponse.json(body, { headers });
}
