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
  admin: "後台",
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
  chineseOnly: "中文",
  // 頁尾的即時資訊（首頁）
  kaohsiung: "高雄",
  fukuoka: "福岡",
  online: (n: string) => `いま ${n} 人`,
  onlineHint: "現在正在看這個網站的人數（含你），每 30 秒更新。",
  visits: (total: number, countries: number) => `共 ${total} 次造訪 · 來自 ${countries} 國`,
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
  admin: "Admin",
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
  chineseOnly: "in Chinese",
  kaohsiung: "Kaohsiung",
  fukuoka: "Fukuoka",
  online: (n: string) => `${n} online`,
  onlineHint: "People viewing this site right now (including you), updated every 30 seconds.",
  visits: (total: number, countries: number) => `${total} visits from ${countries} countries`,
  statusOk: "All systems normal",
  statusDown: (min: number) => `About ${min} min of downtime today`,
  statusTitle: "Status",
  copyCode: "Copy",
  copyCodeLabel: "Copy code",
  copyCodeDone: "Copied",
  copyCodeFailed: "Copy failed",
};

export const UI: Record<Locale, Dict> = { "zh-Hant": zh, en };

export function ui(locale: Locale): Dict {
  return UI[locale];
}
