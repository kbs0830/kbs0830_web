// 日本消費稅換算與免稅（退稅）試算（2026-11-30）。
// splitTax 從 components/tools/JapanTax.tsx 搬出來，「日本消費稅」跟「日本退稅試算」共用（不要再抄一份）。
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
// 依據：國稅庁「輸出物品販売場制度のリファンド方式への見直し」與其 Q&A（令和 8 年 7 月版）——
//   - 同一位旅客、同一家店、同一天的販售金額（稅抜）合計滿 5,000 日圓才能免稅
//   - 要在購買日的「翌日起算」90 天內，從出境的機場／港口讓海關確認（例：11/1 買 → 隔年 1/30 截止）
//   - 同一筆購買記錄的商品只要有一件沒帶在身上，整筆都不能確認
//   - 別送（寄回國）的商品沒有海關確認資料，拿不到退稅
//   - 舊制的一般物品／消耗品分類、消耗品 50 萬日圓上限與特殊包裝不再有（出處：民間解說，國稅庁 Q&A 沒有逐項確認）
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
