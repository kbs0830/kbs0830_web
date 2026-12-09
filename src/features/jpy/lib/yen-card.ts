// 日圓速算卡（2026-11-30）：用今天各銀行最優惠的「現金賣出」（去銀行換日幣現鈔的價格）做一張對照表，
// 可以存成手機桌布，在日本看到標價不用再打開計算機。換算用的匯率跟「日本消費稅」「日幣換匯比價」同一個來源。

/** 日圓標價 → 台幣的對照金額（日本店家常見的價位） */
export const YEN_AMOUNTS = [100, 300, 500, 800, 1000, 1500, 2000, 3000, 5000, 8000, 10000, 20000] as const;
/** 台幣 → 日圓的對照金額（換錢常見的整數） */
export const TWD_AMOUNTS = [1000, 3000, 5000, 10000, 20000, 30000, 50000] as const;

/** 各銀行現金賣出裡最低的那家；沒有任何資料回 null */
export function bestCashSell(banks: { name: string; cashSell: number | null }[]): { name: string; rate: number } | null {
  let best: { name: string; rate: number } | null = null;
  for (const b of banks) if (b.cashSell != null && (best === null || b.cashSell < best.rate)) best = { name: b.name, rate: b.cashSell };
  return best;
}

export const yenToTwd = (yen: number, rate: number) => Math.round(yen * rate);
/** 台幣換成日圓（無條件捨去到整數日圓，銀行換現鈔就是這樣給） */
export const twdToYen = (twd: number, rate: number) => Math.floor(twd / rate);
