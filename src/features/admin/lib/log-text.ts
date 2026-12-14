import { twDateTime } from "@/shared/format";

// 紀錄內文裡夾的 ISO 時間（watchdog 開機通知會帶 2026-11-26T01:50:03.5000000+08:00）換成「11/26 01:50」。
// 後台清單（LogList）跟維運看板（/admin/wall）共用：看板原本直接顯示原文，一行只看得到「2026-12-14T00:38:14.5000000…」（2026-12-14 後台整理）
const ISO = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})/g;

export const tidyIsoTimes = (text: string) => text.replace(ISO, (m) => twDateTime(m));
