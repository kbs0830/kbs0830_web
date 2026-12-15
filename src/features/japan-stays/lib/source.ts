// 日本住宿熱度地圖的出處（2026-12-14）。觀光廳網站的內容適用「公共データ利用規約（第1.0版）」（PDL1.0）：
// 可以轉載、商用；要寫出處（觀光廳的寫法例：「○○調査」（観光庁）（ページURL）），加工過要另外寫「加工了什麼、誰加工的」，不能讓人以為是政府直接發布的。
// 出處：https://www.mlit.go.jp/kankocho/site-policy.html；PDL1.0 原文：https://www.digital.go.jp/resources/open_data/public_data_license_v1.0

import type { FaqSource } from "@/shared/registry/faq-sources";

export const STAYS_SOURCE: FaqSource = {
  label: "觀光廳「宿泊旅行統計調査」",
  labelEn: "Japan Tourism Agency, Overnight Travel Statistics Survey",
  labelJa: "観光庁「宿泊旅行統計調査」",
  url: "https://www.mlit.go.jp/kankocho/tokei_hakusyo/shukuhakutokei.html",
};
export const SITE_POLICY_URL = "https://www.mlit.go.jp/kankocho/site-policy.html";
export const PDL_URL = "https://www.digital.go.jp/resources/open_data/public_data_license_v1.0";
/** 2026 年 1 月起改層化基準的說明（觀光廳 PDF） */
export const BASIS_CHANGE_URL = "https://www.mlit.go.jp/kankocho/content/002026700.pdf";
export const NE_URL = "https://www.naturalearthdata.com/about/terms-of-use/";
