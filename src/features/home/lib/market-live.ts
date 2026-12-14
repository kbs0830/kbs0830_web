import "server-only";
import { cached, fetchJson } from "@/shared/server/live-cache";
import { parseQuote, YAHOO_SYMBOL, type LiveQuote, type MarketId } from "@/features/home/lib/market-quotes";

// 首頁行情列的即時價（2026-12-14）：伺服器每 3 分鐘才去 Yahoo Finance 抓一次（使用者規則：外部 API 約 3 分鐘一次，不要像在攻擊對方），
// 訪客的瀏覽器不連 Yahoo。三個指數各自一個 key：一個抓不到就只有那個給上一次的值（cached 失敗時回舊資料）、其他照常更新。
// 同一時間只抓一次（cached 內建）；抓失敗 failRetryMs 內不重試。
const TTL = 3 * 60_000;
const ORDER: MarketId[] = ["taiex", "nikkei", "nasdaq"];

async function loadOne(id: MarketId): Promise<LiveQuote> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(YAHOO_SYMBOL[id])}?range=5d&interval=1d`;
  const q = parseQuote(await fetchJson(url, 8_000), id, Date.now());
  if (!q) throw new Error("Yahoo chart：格式不對"); // 丟例外、不回 null（null 會被快取）
  return q;
}

/** 三個指數的最新價（抓不到的給上一次的、完全沒有過的略過）＋這份資料最舊的抓取時間 */
export async function loadLiveQuotes(): Promise<{ quotes: LiveQuote[]; at: number } | null> {
  const got = await Promise.all(ORDER.map((id) => cached(`market-live:${id}`, TTL, () => loadOne(id), { failRetryMs: 60_000, maxWaitMs: 6_000 })));
  const ok = got.filter((g) => g !== null);
  if (!ok.length) return null;
  return { quotes: ok.map((g) => g.value), at: Math.min(...ok.map((g) => g.at)) };
}
