// 作品 tag 的英文顯示名稱（2026-12-01 雙語版）：tag 本身是篩選的 key（網址 /?tag=…、技能 chip 的 data-filter-tag），不改；
// 英文頁只換「看到的字」。英文的 tag（Python、Next.js…）不用列。client 元件（ProjectFilter）也 import，保持很小。
const TAG_EN: Record<string, string> = {
  "資料視覺化": "Data Viz",
  "機器學習": "Machine Learning",
  "深度學習": "Deep Learning",
  "繼電器": "Relays",
  "超音波感測器": "Ultrasonic Sensors",
};

export function tagLabel(tag: string, en: boolean): string {
  return en ? (TAG_EN[tag] ?? tag) : tag;
}
