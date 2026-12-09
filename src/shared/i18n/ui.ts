import type { Locale } from "./config";

// 全站頁框（導覽、選單、頁尾、Ctrl+K、浮動按鈕）的介面字串，中英對照（2026-12-01 雙語版，待辦 A4）。
// 照 Next 官方 i18n 指南的「字典」寫法，但用 TS 不用 JSON：英文那份的型別取自中文那份，少一條 TypeScript 就報錯。
// 量很小、client 元件也 import（兩種語言一起打包也才 1～2 KB）。頁面本身的內文（About、作品、履歷）放在各自的內容資料裡，不放這裡。
// 英文是意譯不是逐字翻（kbs-site details.md「文案風格」）；日文點綴（自己紹介、製作物、連絡先）在英文版換成英文。

const zh = {
  skipToContent: "跳到主要內容",
  backHome: "返回首頁",
  menu: "選單",
  home: "首頁",
  homeSub: "Home",
  login: "登入",
  more: "更多",
  search: "搜尋",
  searchLabel: "快速跳轉（搜尋頁面、作品、文章）",
  searchTitle: "快速跳轉：搜尋頁面、作品、文章",
  theme: "切換亮色／暗色模式",
  backToTop: "返回頂端",
  offline: "離線中 · 連上網路後會自動繼續",
  policyNav: "說明頁",
  navAbout: "自己紹介",
  navWork: "製作物",
  navContact: "連絡先",
  navBlog: "記事",
  /** 首頁頁首第一個連結（2026-12-03 包 A，使用者決定加在最前面） */
  navTools: "工具",
  /** 首頁頁首最後一個連結（2026-12-08 首頁大改版第二輪，使用者決定：履歷入口放導覽列） */
  navResume: "履歷",
  chineseOnly: "中文",
  /** 日文頁連到只有英文版的頁面時，連結旁的語言標示（2026-12-02） */
  englishOnly: "English",
  // 頁尾的即時資訊（首頁）
  kaohsiung: "高雄",
  fukuoka: "福岡",
  online: (n: string) => `いま ${n} 人`,
  onlineHint: "現在正在看這個網站的人數（含你），每 30 秒更新。",
  visits: (total: number, countries: number) => `共 ${total} 次造訪 · 來自 ${countries} 國`,
  /** 手機頁尾的短版（2026-12-08 頁尾瘦身：即時資訊要在 390px 放進一行） */
  visitsShort: (total: number, countries: number) => `${total} 次造訪 · ${countries} 國`,
  statusOk: "正常運作",
  statusDown: (min: number) => `今天有約 ${min} 分鐘中斷`,
  statusTitle: "維運狀態 · Status",
  // 文章程式碼區塊右上角（CopyCodeButton）
  copyCode: "複製",
  copyCodeLabel: "複製程式碼",
  copyCodeDone: "已複製",
  copyCodeFailed: "複製失敗",
};

type Dict = { [K in keyof typeof zh]: (typeof zh)[K] };

const en: Dict = {
  skipToContent: "Skip to main content",
  backHome: "Home",
  menu: "Menu",
  home: "Home",
  homeSub: "",
  login: "Log in",
  more: "More",
  search: "Search",
  searchLabel: "Quick jump (search pages, projects and posts)",
  searchTitle: "Quick jump: search pages, projects and posts",
  theme: "Toggle light / dark mode",
  backToTop: "Back to top",
  offline: "Offline · will continue once you're back online",
  policyNav: "Policies",
  navAbout: "About",
  navWork: "Work",
  navContact: "Contact",
  navBlog: "Notes",
  navTools: "Tools",
  navResume: "Résumé",
  chineseOnly: "in Chinese",
  englishOnly: "English",
  kaohsiung: "Kaohsiung",
  fukuoka: "Fukuoka",
  online: (n: string) => `${n} online`,
  onlineHint: "People viewing this site right now (including you), updated every 30 seconds.",
  visits: (total: number, countries: number) => `${total} visits from ${countries} countries`,
  visitsShort: (total: number, countries: number) => `${total} visits · ${countries} countries`,
  statusOk: "All systems normal",
  statusDown: (min: number) => `About ${min} min of downtime today`,
  statusTitle: "Status",
  copyCode: "Copy",
  copyCodeLabel: "Copy code",
  copyCodeDone: "Copied",
  copyCodeFailed: "Copy failed",
};

// 日文版（2026-12-02，待辦「日文版（先做旅行工具）」）：日本の方に向けた自然な表現（逐語訳ではない）。
// 「連絡先」「自己紹介」「製作物」は中文首頁の日文點綴をそのまま使う。
const ja: Dict = {
  skipToContent: "メインコンテンツへ移動",
  backHome: "ホーム",
  menu: "メニュー",
  home: "ホーム",
  homeSub: "",
  login: "ログイン",
  more: "その他",
  search: "検索",
  searchLabel: "クイック移動（ページ・作品・記事を検索）",
  searchTitle: "クイック移動：ページ・作品・記事を検索",
  theme: "ライト／ダークモードを切り替え",
  backToTop: "ページの先頭へ",
  offline: "オフラインです · 接続が戻ると自動で再開します",
  policyNav: "ポリシー",
  navAbout: "自己紹介",
  navWork: "製作物",
  navContact: "連絡先",
  navBlog: "記事",
  navTools: "ツール",
  navResume: "履歴書",
  chineseOnly: "中国語",
  englishOnly: "English",
  kaohsiung: "高雄",
  fukuoka: "福岡",
  online: (n: string) => `現在 ${n} 人`,
  onlineHint: "いまこのサイトを見ている人数（あなたを含む）です。30 秒ごとに更新されます。",
  visits: (total: number, countries: number) => `累計 ${total} 回の訪問 · ${countries} か国から`,
  visitsShort: (total: number, countries: number) => `${total} 回 · ${countries} か国`,
  statusOk: "正常に稼働中",
  statusDown: (min: number) => `本日 約 ${min} 分間の停止がありました`,
  statusTitle: "稼働状況",
  copyCode: "コピー",
  copyCodeLabel: "コードをコピー",
  copyCodeDone: "コピーしました",
  copyCodeFailed: "コピーに失敗しました",
};

export const UI: Record<Locale, Dict> = { "zh-Hant": zh, en, ja };

export function ui(locale: Locale): Dict {
  return UI[locale];
}
