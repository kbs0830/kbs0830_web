import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import AiCrawlersView from "@/features/ai-crawlers/components/AiCrawlersView";
import { OWNER_NAME } from "@/shared/site/site";

// 爬蟲檢查（2026-11-30 合併，使用者：「BLOG 跟小工具現在增長有點胖」選了「爬蟲檢查合成一個」）：
// 原本「AI 爬蟲檢查」（TODO J12，讀別人網站的 robots.txt）跟「UA 是爬蟲嗎」（TODO J13，判斷一串 User-Agent）是兩頁，
// 都在回答「這是不是爬蟲、擋了沒」。合成一頁兩個分頁；/tools/user-agent 轉到這裡的 #ua（next.config.ts）。
// API：/api/tools/robots（防 SSRF 的做法在 shared/server/safe-fetch.ts）
export const metadata: Metadata = withShare({
  title: `爬蟲檢查：網站有沒有擋 GPTBot、ClaudeBot？這串 User-Agent 是誰？ · robots.txt／UA — ${OWNER_NAME}`,
  description:
    "兩種檢查：輸入網域，讀它的 robots.txt，看 GPTBot、ClaudeBot、Google-Extended 等 AI 爬蟲跟搜尋引擎能不能抓，順便看有沒有 llms.txt；或貼上一串 User-Agent，判斷是瀏覽器、搜尋引擎、AI 爬蟲還是其他機器人。",
  alternates: { canonical: "/tools/ai-crawlers" },
});

export default function AiCrawlersPage() {
  return <AiCrawlersView />;
}
