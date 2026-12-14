// 首頁行情列的盤中價（2026-12-14，使用者：「哪斯達克那個股票的東西可以在首頁!第一頁!資料要最新的!!!」）。
// 純函式（沒有 I/O，單元測試在 market-quotes.test.ts）：Yahoo Finance chart JSON（range=5d&interval=1d）→ 一個指數的現價、漲跌%、盤中／收盤。
//   - 現價＝meta.regularMarketPrice（盤中是最新價、收盤後是收盤價）；漲跌%＝跟「前一個交易日的收盤」比。
//     ⚠️ 不用 meta.chartPreviousClose：range=5d 時它是 5 天前那根的收盤，不是前一天（2026-12-14 實測 TWII 38976 對 36814）
//   - 前一個交易日＝日線裡「日期早於現價那天」的最後一根；日期用交易所當地時間（gmtoffset）
//   - 盤中＝現在落在 currentTradingPeriod.regular 裡、而且現價時間已經進到這一盤（休市日 Yahoo 照給今天的盤、但現價時間是上個交易日）
//   - 各指數自己的時段：台股 09:00–13:30、日經 09:00–15:30（含午休不特別處理）、那斯達克美東 09:30–16:00
export type MarketId = "taiex" | "nikkei" | "nasdaq";
export type LiveQuote = {
  id: MarketId;
  close: number;
  changePct: number;
  /** 現價那天（交易所當地日期）YYYY-MM-DD */
  date: string;
  /** 現價的時間（ms）：盤中顯示「盤中 HH:mm」用 */
  at: number;
  open: boolean;
  source: "Yahoo Finance";
};

export const YAHOO_SYMBOL: Record<MarketId, string> = { taiex: "^TWII", nikkei: "^N225", nasdaq: "^IXIC" };

type YahooChart = {
  chart?: {
    result?: {
      meta?: { regularMarketPrice?: number; regularMarketTime?: number; gmtoffset?: number; currentTradingPeriod?: { regular?: { start: number; end: number } } };
      timestamp?: unknown;
      indicators?: { quote?: { close?: unknown }[] };
    }[];
  };
};

export function parseQuote(json: unknown, id: MarketId, nowMs: number): LiveQuote | null {
  const r = (json as YahooChart | null)?.chart?.result?.[0];
  const meta = r?.meta;
  const ts: unknown = r?.timestamp;
  const closes: unknown = r?.indicators?.quote?.[0]?.close;
  const price = Number(meta?.regularMarketPrice);
  const priceSec = Number(meta?.regularMarketTime);
  if (!Number.isFinite(price) || price <= 0 || !Number.isFinite(priceSec) || !Array.isArray(ts) || !Array.isArray(closes)) return null;
  const off = Number(meta?.gmtoffset) || 0;
  const day = (sec: number) => new Date((sec + off) * 1000).toISOString().slice(0, 10);
  const today = day(priceSec);
  const prev = ts
    .map((t: number, i: number) => ({ day: day(t), c: closes[i] as unknown }))
    .filter((b) => typeof b.c === "number" && b.c > 0 && b.day < today)
    .at(-1);
  if (!prev) return null;
  const reg = meta?.currentTradingPeriod?.regular;
  const nowSec = nowMs / 1000;
  const open = !!reg && nowSec >= reg.start && nowSec < reg.end && priceSec >= reg.start;
  const pct = ((price - (prev.c as number)) / (prev.c as number)) * 100;
  return { id, close: Math.round(price * 100) / 100, changePct: Math.round(pct * 100) / 100, date: today, at: priceSec * 1000, open, source: "Yahoo Finance" };
}
