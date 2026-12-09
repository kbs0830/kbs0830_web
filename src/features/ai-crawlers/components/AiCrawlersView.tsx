import Link from "next/link";
import { Suspense } from "react";
import PageShell from "@/shared/layout/PageShell";
import AiCrawlers from "@/features/ai-crawlers/components/AiCrawlers";
import UserAgentCheck from "@/features/ai-crawlers/components/UserAgentCheck";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import Tabs from "@/shared/ui/Tabs";
import { AI_BOTS, SEARCH_BOTS } from "@scripts/lib/bot-patterns.js";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 中英文頁共用的畫面（2026-12-02 英文版）：zh／en 兩個 page.tsx 只剩 metadata
// 爬蟲檢查（2026-11-30 合併，使用者：「BLOG 跟小工具現在增長有點胖」選了「爬蟲檢查合成一個」）：
// 原本「AI 爬蟲檢查」（TODO J12，讀別人網站的 robots.txt）跟「UA 是爬蟲嗎」（TODO J13，判斷一串 User-Agent）是兩頁，
// 都在回答「這是不是爬蟲、擋了沒」。合成一頁兩個分頁；/tools/user-agent 轉到這裡的 #ua（next.config.ts）。
// API：/api/tools/robots（防 SSRF 的做法在 shared/server/safe-fetch.ts）
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

// 認得的爬蟲名單（2026-12-03 UX 包 G）：原本是 notes 裡一長串逗號分隔的文字牆，改成標籤格＋一句結論
function BotTags({ title, bots, ai }: { title: string; bots: readonly string[]; ai?: boolean }) {
  return (
    <div>
      <h3 className="mb-2 text-xs font-mono tracking-wide text-(--muted)">
        {title} <span>{bots.length}</span>
      </h3>
      <ul className="flex flex-wrap gap-1.5">
        {bots.map((b) => (
          <li key={b} className={`px-2 py-1 text-xs font-mono border rounded-sm ${ai ? "border-(--accent) text-(--accent) bg-(--accent-lt)" : "border-(--border) text-(--muted) bg-(--surface)"}`}>
            {b}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AiCrawlersView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Crawlers"
      title={en ? "Crawler Check" : <>爬蟲檢查</>}
      intro={
        en
          ? "Whether ChatGPT, Claude or Gemini can find your site starts with robots.txt. And if you spot a User-Agent in your server logs that you don't recognize, paste it in to see who it is."
          : "ChatGPT、Claude、Gemini 搜不搜得到你的網站，第一關是 robots.txt；伺服器 log 裡看到看不懂的 User-Agent，也可以貼進來問是誰。"
      }
    >
      <ToolJsonLd href="/tools/ai-crawlers" locale={locale} />
      <Tabs
        label={en ? "Crawler check" : "爬蟲檢查"}
        items={[
          {
            key: "robots",
            label: en ? "Which crawlers a site blocks" : "網站擋了哪些爬蟲",
            labelEn: "robots.txt",
            panel: (
              /* fallback＝載入後還沒查詢時的高度（2026-12-01 實測）：390px 以下輸入框跟按鈕折成兩行 158px，寬一點 107px */
              <Suspense fallback={<div className="min-h-[158px] min-[390px]:min-h-[107px]" />}>
                <WidgetBoundary><AiCrawlers locale={locale} /></WidgetBoundary>
              </Suspense>
            ),
          },
          { key: "ua", label: en ? "Who is this User-Agent" : "這串 User-Agent 是誰", labelEn: "User-Agent", panel: <UserAgentCheck locale={locale} /> },
        ]}
      />
      <ToolFaq href="/tools/ai-crawlers" locale={locale} />
      <section aria-labelledby="bots-known" className="mt-16">
        <h2 id="bots-known" className="text-sm font-normal text-(--text) tracking-wide">
          {en ? "Crawlers recognized" : "認得的爬蟲 · Recognized"}
        </h2>
        <p className="mt-3 mb-5 text-base font-light text-(--text) leading-relaxed text-pretty">
          {en
            ? `Recognizes ${AI_BOTS.length} AI crawlers and ${SEARCH_BOTS.length} search engines. Both the robots.txt check and the User-Agent check use this list.`
            : `認得 ${AI_BOTS.length} 個 AI 爬蟲、${SEARCH_BOTS.length} 個搜尋引擎，上面兩個檢查都用這份名單。`}
        </p>
        <div className="space-y-5">
          <BotTags title={en ? "AI crawlers" : "AI 爬蟲"} bots={AI_BOTS} ai />
          <BotTags title={en ? "Search engines" : "搜尋引擎"} bots={SEARCH_BOTS} />
        </div>
      </section>
      <ToolNote href="/tools/ai-crawlers" locale={locale}>
        {en ? (
          <>
            <p>
              <strong className="font-normal text-(--text)">robots.txt: </strong>Verdicts follow the standard (RFC 9309): rules that name the crawler win, and only if there are none does the * group apply. Only the home page is tested; if other paths are blocked, it is marked &quot;partly blocked&quot;.
              robots.txt is a gentleman&apos;s agreement: only well-behaved crawlers honor it, and a firewall such as Cloudflare blocking them separately won&apos;t show up here.
              This site&apos;s server fetches the robots.txt of the domain you enter (no IP addresses, no internal hosts), at most once per domain every 10 minutes. Nothing about who checked what is logged.
            </p>
            <p>
              <strong className="font-normal text-(--text)">User-Agent: </strong>Classified in your browser and never sent anywhere, using the same rules as this site&apos;s own traffic stats (the unfiltered-traffic section of the{" "}
              <Link href="/stats" className={link}>
                visitor analytics
              </Link>{" "}
              (in Chinese) shows how many times each kind of crawler came): AI crawler list first, then search engines, and finally whether it looks like a normal browser.
            </p>
          </>
        ) : (
          <>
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
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
