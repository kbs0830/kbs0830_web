import { savingActive } from "@scripts/lib/tdx-saving.js";

/** 省點數模式的頁面標示（2026-12-13；原因與到期日在 scripts/lib/tdx-saving.js）：TDX 即時資料目前每週才更新一次。模式結束回 null */
export const tdxSavingNote = (en: boolean, now = Date.now()): string | null =>
  savingActive(now) ? (en ? "Saving TDX quota: refreshed once a week until Jan 1" : "省點數中：每週更新一次，1/1 恢復") : null;
