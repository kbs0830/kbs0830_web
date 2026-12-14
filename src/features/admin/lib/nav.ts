import type { Route } from "next";

// 站長後台的分頁（TODO A1）。
// 順序＝常用的在前面。2026-12-14 整理（使用者：「派工人整理後台!」）：從 3 組改成 6 組，每組一句話說得出用途；
// 分頁列組與組之間畫一條細線，總覽底下的「所有頁面」也照這個分組（AdminDirectory）：
//   main    常用：每天開的——總覽、待辦、工人、流量、維運
//   content 內容與紀錄：要看或要審的文字——部落格審稿、完成紀錄、問我紀錄
//   watch   機器：雷達樹莓派、平板看板（看板不進分頁列，只在總覽的清單）
//   data    數據：報表（含週報月報寄送紀錄）、使用數據
//   files   檔案：雷達 CSV、證照庫（下載／看電子檔）
//   paused  暫停中：功能停了、資料與程式保留（YouTube：直播與 Shorts 12/09 起暫停）。恢復時把 group 改回去
// mobile：手機分頁列固定顯示的 4 個（2026-12-11 三家 AI 討論 C8；12/14 部落格換成工人），其餘收進「更多 ▾」（AdminNav.tsx）；
// 360px（A21s）一排只放得下 4 個＋「更多」，流量在「更多」的第一個、總覽的「常用」也有
export type AdminGroup = "main" | "content" | "watch" | "data" | "files" | "paused";
export const ADMIN_GROUPS: Record<AdminGroup, { label: string; en: string }> = {
  main: { label: "常用", en: "Daily" },
  content: { label: "內容與紀錄", en: "Content" },
  watch: { label: "機器", en: "Machines" },
  data: { label: "數據", en: "Data" },
  files: { label: "檔案", en: "Files" },
  paused: { label: "暫停中", en: "Paused" },
};
export const ADMIN_PAGES: {
  href: Route;
  label: string;
  en: string;
  desc: string;
  group: AdminGroup;
  /** 訪客參觀看不到（完成紀錄是站長自己的流水帳） */
  private?: boolean;
  /** 手機分頁列固定顯示（其餘進「更多 ▾」） */
  mobile?: boolean;
  /** 不放進分頁列、只列在總覽底下的清單（看板：平板全螢幕頁，沒有分頁列，手機點進去出不來；2026-12-14 使用者決定） */
  hideInNav?: boolean;
}[] = [
  { href: "/admin", label: "總覽", en: "Overview", desc: "要你處理的事、今天訪客、上次部署、雷達、最近告警", group: "main", mobile: true },
  { href: "/admin/todo", label: "待辦", en: "Todo", desc: "每一項選先做／之後／不做、加備註", group: "main", mobile: true },
  { href: "/admin/workers", label: "工人", en: "Workers", desc: "總機派出去的工人：狀態、git 進度、測試排隊、部署（每 15 秒更新）", group: "main", private: true, mobile: true },
  { href: "/admin/traffic", label: "流量", en: "Traffic", desc: "這週的未過濾流量、爬蟲、404 清單", group: "main" },
  { href: "/admin/ops", label: "維運", en: "Ops", desc: "主機、部署、重啟、伺服器錯誤、告警、備份", group: "main", mobile: true },
  { href: "/admin/blog", label: "部落格", en: "Blog", desc: "Claude 寫好的文章草稿：看全文、核准發布或退回、留備註", group: "content", private: true },
  { href: "/admin/done", label: "完成", en: "Done", desc: "做完的事，新的在上面、可搜尋", group: "content", private: true },
  { href: "/admin/ask", label: "問我", en: "Ask", desc: "訪客在 /ask 問過什麼、小助理怎麼答、哪些沒有來源", group: "content", private: true },
  { href: "/admin/pi", label: "樹莓派", en: "Pi", desc: "雷達樹莓派的溫度、CPU、記憶體、供電、記憶卡，異常會寄信", group: "watch" },
  { href: "/admin/wall", label: "看板", en: "Wall", desc: "平板全螢幕用：常駐的維運看板（深夜只留時鐘、防烙印）", group: "watch", private: true, hideInNav: true },
  // 寄信頁 2026-12-14 併進報表的「寄信」段（#rep-mail），/admin/mail 轉址過去
  { href: "/admin/reports", label: "報表", en: "Reports", desc: "日報／週報／月報：訪客、流量、維運、雷達、搜尋，週報月報寄送紀錄", group: "data" },
  { href: "/admin/usage", label: "使用", en: "Usage", desc: "匿名使用數據：捲動漏斗、最常按的互動、程式錯誤、停留時間", group: "data", private: true },
  { href: "/admin/radar-csv", label: "雷達 CSV", en: "Radar CSV", desc: "雷達每小時更新的完整資料（每一架次、每小時彙總），下載 CSV", group: "files", private: true },
  { href: "/admin/credentials", label: "證照", en: "Credentials", desc: "證照、競賽、研習、志工、學歷的清單與電子檔（只有站長看得到）", group: "files", private: true },
  { href: "/admin/youtube", label: "YouTube", en: "YouTube", desc: "直播與 Shorts 12/09 起暫停；頻道與影片數字照樣每小時更新", group: "paused", private: true },
];
