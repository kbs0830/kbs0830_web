// 「繁體中文獨有的字」（2026-12-02 日文版第一階段）：日文頁可以有漢字（連絡先、福岡…），所以英文頁那條「不能有任何漢字」的規則不能套到 /ja。
// 要擋的是「中文的寫法」混進日文頁：這些字在日本是另一個字形（新字体）或根本不用——們這麼說點與來從對關體讀變學發國會賣灣臺稅價數壓。
// 日文頁看到這些字，幾乎一定是中文文案沒翻（例：「價格」「稅率」「這幾天」）。單元測試（shared/i18n/config.test.ts、tool-ja.test.ts）跟 e2e（e2e/i18n-ja.spec.ts）共用。
// 例外：標了 lang="zh-Hant" 的連結（連到中文版頁面的「中文」連結文字等）不算，e2e 會略過。
export const ZH_ONLY_CHARS = /[們這麼說點與來從對關體讀變學發國會賣灣臺稅價數壓]/u;

/** 回傳字串裡的第一個「繁體中文獨有的字」；沒有回 null */
export function zhOnlyChar(text: string): string | null {
  return ZH_ONLY_CHARS.exec(text)?.[0] ?? null;
}
