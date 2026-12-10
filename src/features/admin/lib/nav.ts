import type { Route } from "next";

// 站長後台的分頁（TODO A1）。
// 順序＝常用的在前面（2026-12-03 整理，手機一排只看得到前 4～5 個：待辦原本排第 13 個要橫向捲到底）。分三組，組與組之間分頁列畫一條細線：
//   日常：每天會開的——總覽、待辦、部落格審核、完成紀錄
//   監看：看站和機器有沒有事——維運、工人、樹莓派、看板
//   數據：查數字、查紀錄——流量、報表、YouTube、雷達 CSV、證照、問我、寄信
// mobile：手機分頁列固定顯示的 4 個（2026-12-11，三家 AI 討論 C8），其餘收進「更多 ▾」（AdminNav.tsx）；桌機照舊一排全部
export type AdminGroup = "daily" | "watch" | "data";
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
}[] = [
  { href: "/admin", label: "總覽", en: "Overview", desc: "要你處理的事、今天訪客、上次部署、雷達、待辦、工人、最近告警", group: "daily", mobile: true },
  { href: "/admin/todo", label: "待辦", en: "Todo", desc: "每一項選先做／之後／不做、加備註", group: "daily", mobile: true },
  { href: "/admin/blog", label: "部落格", en: "Blog", desc: "Claude 寫好的文章草稿：看全文、核准發布或退回、留備註", group: "daily", private: true, mobile: true },
  { href: "/admin/done", label: "完成", en: "Done", desc: "做完的事，新的在上面、可搜尋", group: "daily", private: true },
  { href: "/admin/ops", label: "維運", en: "Ops", desc: "部署紀錄、排程工作、告警歷史、備份", group: "watch", mobile: true },
  { href: "/admin/workers", label: "工人", en: "Workers", desc: "總機派出去的工人：狀態、git 進度、測試排隊、部署（每 15 秒更新）", group: "watch", private: true },
  { href: "/admin/pi", label: "樹莓派", en: "Pi", desc: "雷達樹莓派的溫度、CPU、記憶體、供電、記憶卡，異常會寄信", group: "watch" },
  { href: "/admin/wall", label: "看板", en: "Wall", desc: "平板常駐的全螢幕維運看板：網站、部署、雷達、告警（深夜只留時鐘、防烙印）", group: "watch", private: true },
  { href: "/admin/traffic", label: "流量", en: "Traffic", desc: "未過濾流量、爬蟲、404 清單、來源細節", group: "data" },
  { href: "/admin/usage", label: "使用", en: "Usage", desc: "匿名使用數據：各頁捲動漏斗、最常按的互動、程式錯誤、停留時間、交通熱門起訖", group: "data", private: true },
  { href: "/admin/reports", label: "報表", en: "Reports", desc: "日報／週報／月報", group: "data" },
  { href: "/admin/youtube", label: "YouTube", en: "YouTube", desc: "雷達週報短片的觀看、讚、留言，以及 YouTube 帶了多少人來網站", group: "data", private: true },
  { href: "/admin/radar-csv", label: "雷達 CSV", en: "Radar CSV", desc: "雷達每小時更新的完整資料（每一架次、每小時彙總），下載 CSV", group: "data", private: true },
  { href: "/admin/credentials", label: "證照", en: "Credentials", desc: "證照、競賽、研習、志工、學歷的清單與電子檔（只有站長看得到，檔案走要過門禁的 API）", group: "data", private: true },
  { href: "/admin/ask", label: "問我", en: "Ask", desc: "訪客在 /ask 問過什麼、小助理怎麼答、哪些沒有來源", group: "data", private: true },
  { href: "/admin/mail", label: "寄信", en: "Mail", desc: "週報／月報寄送紀錄、預覽、重寄", group: "data" },
];
