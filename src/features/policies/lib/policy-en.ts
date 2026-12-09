
// 說明頁（POLICY_PAGES）的英文簡介（2026-12-02）。英文頁的「其他說明」清單用；中文那份在 shared/registry/site-map.ts。
// 鍵是中文網址；少一頁 TypeScript 就報錯（site-map.test 之外的第二道）。
export const POLICY_DESC_EN: Record<string, string> = {
  "/privacy": "What is collected, how long it is kept, and what is not: visitor stats are aggregates only, no IP addresses, no cookies",
  "/cookies": "The site sets no cookies; every setting stored in your browser, and the offline cache",
  "/terms": "Rules for using the content, live data, tools, AI answers and the public API",
  "/accessibility": "Keyboard, screen readers, reduced motion, dark mode, and known limitations",
  "/license": "What you may reuse (articles, code), and the licenses of fonts, libraries and data sources",
  "/ai": "Where AI is used on this site, which model, whether data is used for training, and notes for AI crawlers",
  "/security": "How to report a vulnerability: scope, testing rules (security.txt)",
};
