import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import AiCrawlers from "@/components/tools/AiCrawlers";
import UserAgentCheck from "@/components/tools/UserAgentCheck";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import Tabs from "@/components/ui/Tabs";
import { AI_BOTS, SEARCH_BOTS } from "../../../../../scripts/lib/bot-patterns.js";
import { OWNER_NAME } from "@/lib/site/site";

// 爬蟲檢查（2026-11-30 合併，使用者：「BLOG 跟小工具現在增長有點胖」選了「爬蟲檢查合成一個」）：
// 原本「AI 爬蟲檢查」（TODO J12，讀別人網站的 robots.txt）跟「UA 是爬蟲嗎」（TODO J13，判斷一串 User-Agent）是兩頁，
// 都在回答「這是不是爬蟲、擋了沒」。合成一頁兩個分頁；/tools/user-agent 轉到這裡的 #ua（next.config.ts）。
// API：/api/tools/robots（防 SSRF 的做法在 lib/tools/safe-fetch.ts）
export const metadata: Metadata = withShare({
  title: `爬蟲檢查：網站有沒有擋 GPTBot、ClaudeBot？這串 User-Agent 是誰？ · robots.txt／UA — ${OWNER_NAME}`,
  description:
    "兩種檢查：輸入網域，讀它的 robots.txt，看 GPTBot、ClaudeBot、Google-Extended 等 AI 爬蟲跟搜尋引擎能不能抓，順便看有沒有 llms.txt；或貼上一串 User-Agent，判斷是瀏覽器、搜尋引擎、AI 爬蟲還是其他機器人。",
  alternates: { canonical: "/tools/ai-crawlers" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function AiCrawlersPage() {
  return (
    <PageShell narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Crawlers"
      title={<>爬蟲檢查</>}
      intro="ChatGPT、Claude、Gemini 搜不搜得到你的網站，第一關是 robots.txt；伺服器 log 裡看到看不懂的 User-Agent，也可以貼進來問是誰。"
    >
      <ToolJsonLd href="/tools/ai-crawlers" />
      <Tabs
        label="爬蟲檢查"
        items={[
          {
            key: "robots",
            label: "網站擋了哪些爬蟲",
            labelEn: "robots.txt",
            panel: (
              /* fallback＝載入後還沒查詢時的高度（2026-12-01 實測）：390px 以下輸入框跟按鈕折成兩行 158px，寬一點 107px */
              <Suspense fallback={<div className="min-h-[158px] min-[390px]:min-h-[107px]" />}>
                <AiCrawlers />
              </Suspense>
            ),
          },
          { key: "ua", label: "這串 User-Agent 是誰", labelEn: "User-Agent", panel: <UserAgentCheck /> },
        ]}
      />
      <ToolNote href="/tools/ai-crawlers">
        <p>
          <strong className="font-normal text-(--text)">robots.txt：</strong>判斷照標準（RFC 9309）：有寫爬蟲名字的規則優先，沒有才套用 *；這裡只看「首頁能不能抓」，有擋其他路徑就標「部分擋」。
          robots.txt 是君子協定，擋了也只有守規矩的爬蟲會照做；Cloudflare 之類的防火牆另外擋的話，這裡看不出來。
          由這個網站的伺服器去讀你輸入網域的 robots.txt（不收 IP、不連內網），同一個網域 10 分鐘內只抓一次；不記錄誰查了什麼。
        </p>
        <p>
          <strong className="font-normal text-(--text)">User-Agent：</strong>在你的瀏覽器裡判斷、不送出去，規則跟這個網站自己的流量統計是同一套（在{" "}
          <Link href="/stats" className={link}>
            訪客分析
          </Link>
          {" "}的「未過濾流量」看得到每種爬蟲來了幾次）：先比 AI 爬蟲名單，再比搜尋引擎，最後看是不是正常瀏覽器的格式。
        </p>
        <p>
          認得的 AI 爬蟲（{AI_BOTS.length} 個）：<span className="font-mono">{AI_BOTS.join("、")}</span>
        </p>
        <p>
          認得的搜尋引擎（{SEARCH_BOTS.length} 個）：<span className="font-mono">{SEARCH_BOTS.join("、")}</span>
        </p>
      </ToolNote>
    </PageShell>
  );
}
