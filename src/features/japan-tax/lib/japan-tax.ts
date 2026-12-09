// 日本消費稅換算與免稅（退稅）試算（2026-11-30）。
// splitTax 從 features/japan-tax/components/JapanTax.tsx 搬出來，「日本消費稅」跟「日本退稅試算」共用（不要再抄一份）。
// 稅額的小數一律無條件捨去（日本店家最常見的做法，實際看店家）。

export type TaxMode = "excl" | "incl"; // 標價是「税抜」未稅 or「税込」含稅
export type TaxRate = 10 | 8; // 8% 是外帶食品、飲料（軽減税率）

export function splitTax(price: number, mode: TaxMode, rate: TaxRate) {
  if (!(price > 0)) return null;
  if (mode === "excl") {
    const tax = Math.floor((price * rate) / 100);
    return { excl: price, tax, incl: price + tax };
  }
  const excl = Math.ceil((price * 100) / (100 + rate));
  return { excl, tax: price - excl, incl: price };
}

// 免稅制度：2026-11-01 起改成「リファンド方式」（店頭先付含稅價，出境時海關確認帶出國後再退消費稅）。
// 依據（2026-12-02 逐項讀過原文）：
//   国税庁「輸出物品販売場制度のリファンド方式への見直し」https://www.nta.go.jp/publication/pamph/shohi/menzei/201805/format/002.htm
//   同頁的 Q&A（リファンド方式・概要編，令和 8 年 11 月改訂）與 Q&A（リファンド方式，令和 8 年 7 月）、旅客向け「免税手続の手順」
//   - 同一位旅客、同一家店、同一天的販售金額（稅抜）合計滿 5,000 日圓（概要編 問 4 注 3：一般物品／消耗品不再分開判定，仍以稅抜判定）
//   - 一般物品／消耗品的區分、消耗品 50 萬日圓上限、特殊包裝要件都廢止（概要編 問 4）
//   - 購買日的「翌日起算」90 天內，出境時刷護照讓海關確認（例：X1.11.1 買 → X2.1.30 截止，概要編 問 19）
//   - 別送（寄回國）的商品拿不到確認（問 23）；同一筆購買記錄的商品要全部帶在身上
//   - 怎麼退、誰收手續費：法令沒有規定（詳細編 問 57），由店家／退稅業者決定 → 頁面一律寫「依店家與退稅業者」
// 制度可能再調整，頁面一律註明「以國稅庁最新公告、店家說明為準」。
export const TAX_FREE_MIN_EXCL = 5000;
export const TAX_FREE_DEADLINE_DAYS = 90;
export const REFUND_START = "2026-11-01";

/** 一天在同一家店的購買：稅抜合計是否達標、預計退多少 */
export function taxFreeCheck(price: number, mode: TaxMode, rate: TaxRate) {
  const s = splitTax(price, mode, rate);
  if (!s) return null;
  const eligible = s.excl >= TAX_FREE_MIN_EXCL;
  return {
    ...s,
    eligible,
    /** 還差多少稅抜金額才達標 */
    shortBy: eligible ? 0 : TAX_FREE_MIN_EXCL - s.excl,
    /** 預計退回的消費稅（不含退稅業者或店家可能收的手續費） */
    refund: eligible ? s.tax : 0,
    /** 免稅後實際花費（含稅價扣掉退稅） */
    net: eligible ? s.incl - s.tax : s.incl,
  };
}

/** 海關確認期限：購買日的翌日起算第 90 天（購買日 + 90 天）。date 是 YYYY-MM-DD，不合法回 null */
export function refundDeadline(purchaseDate: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(purchaseDate);
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (Number.isNaN(t) || d.getUTCMonth() !== +m[2] - 1) return null;
  return new Date(t + TAX_FREE_DEADLINE_DAYS * 86400000).toISOString().slice(0, 10);
}

/** 這個購買日是新制（2026-11-01 起）嗎？字串比較就夠（YYYY-MM-DD） */
export const isRefundSystem = (purchaseDate: string) => purchaseDate >= REFUND_START;

export interface BasketRow {
  /** 這一筆的金額（日圓，整數） */
  amount: number;
  rate: TaxRate;
}

/**
 * 同一家店、同一天的多筆購買：逐筆拆稅（8% 食品跟 10% 可以混），合計後才判斷門檻。
 * 門檻看稅抜合計；退稅是各筆稅額加總。金額 ≤ 0 的筆數略過；全部都空回 null。
 */
export function taxFreeBasket(rows: readonly BasketRow[], mode: TaxMode) {
  const parts = rows.flatMap((r) => {
    const s = splitTax(r.amount, mode, r.rate);
    return s ? [s] : [];
  });
  if (parts.length === 0) return null;
  const excl = parts.reduce((a, s) => a + s.excl, 0);
  const tax = parts.reduce((a, s) => a + s.tax, 0);
  const incl = parts.reduce((a, s) => a + s.incl, 0);
  const eligible = excl >= TAX_FREE_MIN_EXCL;
  return {
    count: parts.length,
    excl,
    tax,
    incl,
    eligible,
    shortBy: eligible ? 0 : TAX_FREE_MIN_EXCL - excl,
    refund: eligible ? tax : 0,
    net: eligible ? incl - tax : incl,
  };
}
