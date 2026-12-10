import type { JpyRate } from "@/features/jpy/lib/jpy-rate";

type Bank = JpyRate["banks"][number];

/**
 * 現鈔賣出牌價最低（＝同樣台幣換最多日圓）的所有銀行，同價並列都列出（保留原本順序）。
 * 牌價以 4 位小數比（頁面顯示的精度），資料即時算，沒有寫死；沒有任何現鈔牌價回 null。
 */
export function cheapestCashBanks(banks: Bank[]): { banks: Bank[]; rate: number } | null {
  const key = (n: number) => Math.round(n * 1e4);
  let best: { banks: Bank[]; rate: number } | null = null;
  for (const b of banks) {
    if (b.cashSell == null) continue;
    if (best == null || key(b.cashSell) < key(best.rate)) best = { banks: [b], rate: b.cashSell };
    else if (key(b.cashSell) === key(best.rate)) best.banks.push(b);
  }
  return best;
}
