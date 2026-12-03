import type { Route } from "next";

// 站長後台的分頁（TODO A1）。
export const ADMIN_PAGES: { href: Route; label: string; en: string; desc: string; /** 訪客參觀看不到（完成紀錄是站長自己的流水帳） */ private?: boolean }[] = [
  { href: "/admin", label: "總覽", en: "Overview", desc: "今天訪客、上次部署、最近告警、雷達、下一封報表" },
  { href: "/admin/reports", label: "報表", en: "Reports", desc: "日報／週報／月報" },
  { href: "/admin/traffic", label: "流量", en: "Traffic", desc: "未過濾流量、爬蟲、404 清單、來源細節" },
  { href: "/admin/youtube", label: "YouTube", en: "YouTube", desc: "雷達週報短片的觀看、讚、留言，以及 YouTube 帶了多少人來網站", private: true },
  { href: "/admin/ops", label: "維運", en: "Ops", desc: "部署紀錄、排程工作、告警歷史、備份" },
  { href: "/admin/ask", label: "問我", en: "Ask", desc: "訪客在 /ask 問過什麼、小助理怎麼答、哪些沒有來源", private: true },
  { href: "/admin/blog", label: "部落格", en: "Blog", desc: "Claude 寫好的文章草稿：看全文、核准發布或退回、留備註", private: true },
  { href: "/admin/wall", label: "看板", en: "Wall", desc: "平板常駐的全螢幕維運看板：網站、部署、雷達、告警（深夜只留時鐘、防烙印）", private: true },
  { href: "/admin/workers", label: "工人", en: "Workers", desc: "總機派出去的工人：狀態、git 進度、測試排隊、部署（每 15 秒更新）", private: true },
  { href: "/admin/pi", label: "樹莓派", en: "Pi", desc: "雷達樹莓派的溫度、CPU、記憶體、供電、記憶卡，異常會寄信" },
  { href: "/admin/radar-csv", label: "雷達 CSV", en: "Radar CSV", desc: "雷達每小時更新的完整資料（每一架次、每小時彙總），下載 CSV", private: true },
  { href: "/admin/mail", label: "寄信", en: "Mail", desc: "週報／月報寄送紀錄、預覽、重寄" },
  { href: "/admin/todo", label: "待辦", en: "Todo", desc: "每一項選先做／之後／不做、加備註" },
  { href: "/admin/done", label: "完成", en: "Done", desc: "做完的事，新的在上面、可搜尋", private: true },
];
