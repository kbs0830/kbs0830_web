import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import DotList from "@/shared/ui/DotList";
import SectionHeading from "@/shared/ui/SectionHeading";
import { TOOLS } from "@/features/developers/lib/mcp";
import { API_BASE, API_ENDPOINTS } from "@/features/developers/lib/public-api";
import { apiEndpointDescEn, mcpToolDescEn } from "@/features/developers/lib/developers-en";
import type { Locale } from "@/shared/i18n/config";
import { SITE_URL } from "@/shared/site/site";

// /developers 跟 /en/developers 共用（2026-12-01 雙語版第三階段）。
// 開發者頁（TODO A9＋A10，2026-11-21）：公開 JSON API（/api/v1）跟 MCP 伺服器（/mcp）的說明。靜態頁，有 Markdown 版。
// 英文版：端點、工具清單是同一份，說明換成 features/developers/lib/developers-en.ts 的英文；API 回傳的內容本身大多是中文，頁面上寫明
const code = "block text-[12.5px] leading-relaxed p-4 rounded-sm border border-(--border) bg-(--surface) overflow-x-auto font-mono whitespace-pre";
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const mono = "font-mono text-[13px]";
// 觸控目標 ≥ 44px（2026-12-03 UX 包 G）：文字連結用 inline-block py-3 -my-3 撐出點擊範圍、不改行高
const linkHit = `${link} inline-block py-3.5 -my-3.5`;

export default function DevelopersView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      eyebrow="Developers"
      title={en ? "API & MCP" : <DotList items={["開發者", "API & MCP"]} />}
      intro={
        en
          ? "The site's content can also be read by programs: a public JSON API, plus an MCP server for AI assistants. Read-only, no key needed."
          : "網站內容也能用程式讀：公開的 JSON API，加上給 AI 助理用的 MCP 伺服器。唯讀、免金鑰。"
      }
    >
      <section className="mb-14">
        {en ? <SectionHeading>JSON API</SectionHeading> : <SectionHeading en="JSON API">公開 API</SectionHeading>}
        <p className="text-sm font-light text-(--text) leading-relaxed mb-4">
          {en ? (
            <>
              Base URL <code className={mono}>{API_BASE}</code>. It returns JSON, allows reads from any origin (CORS) and is cached for one hour (/radar: one minute). It is the same
              data the pages use, so it updates when the site does. Most text fields are in Traditional Chinese; projects also carry an English{" "}
              <code className={mono}>title</code> and <code className={mono}>description</code>.
            </>
          ) : (
            <>
              基礎網址 <code className={mono}>{API_BASE}</code>。回傳 JSON、允許任何網域讀（CORS）、快取一小時（/radar 是一分鐘）。
              跟網頁同一份資料，網站更新它就更新。
            </>
          )}
        </p>
        <ul className="divide-y divide-(--border) border-y border-(--border) mb-5">
          {API_ENDPOINTS.map(([path, desc]) => (
            <li key={path} className="grid sm:grid-cols-[11rem_1fr] sm:items-center gap-x-4">
              {path.includes("{") ? (
                <code className={`${mono} text-(--text) block py-3 min-h-11`}>{path}</code>
              ) : (
                <a href={`${API_BASE}${path}`} className={`${mono} ${link} block py-3 min-h-11`}>
                  {path}
                </a>
              )}
              <span className="pb-3 sm:py-3 text-[13px] font-light text-(--muted)">{en ? apiEndpointDescEn[path] : desc}</span>
            </li>
          ))}
        </ul>
        <code tabIndex={0} className={code}>{`curl ${API_BASE}/projects/foodlens-advisor`}</code>
        <p className="text-xs text-(--muted) font-light mt-3">
          {en ? "Field definitions are in " : "欄位定義看 "}
          <a href={`${API_BASE}/openapi.json`} className={linkHit}>
            openapi.json
          </a>
          {en ? ". Drop it into Swagger UI, Postman or a similar tool to try it right away." : "；丟進 Swagger UI、Postman 之類的工具就能直接試。"}
        </p>
      </section>

      <section className="mb-14">
        {en ? <SectionHeading>MCP server for AI assistants</SectionHeading> : <SectionHeading en="MCP server">給 AI 助理：MCP 伺服器</SectionHeading>}
        <p className="text-sm font-light text-(--text) leading-relaxed mb-4">
          {en
            ? "MCP (Model Context Protocol) lets AI assistants such as Claude or ChatGPT call tools to look things up directly. Add this URL and you can simply ask “Which Python projects has PINGWEI LI built?” or “What is the latest post about?”. The travel tools work too: ask “What is the weather in Fukuoka today?” or “Is a JR Pass worth it for Tokyo to Kyoto?”."
            : "MCP（Model Context Protocol）讓 Claude、ChatGPT 這類 AI 助理可以直接呼叫工具查資料。把這個網址加進去，就可以直接問它「PINGWEI LI 做過哪些 Python 的作品？」「最新一篇文章在講什麼？」。網站的日本旅行小工具也接上了，可以問「福岡今天天氣」「JR Pass 划不划算」「行動電源能帶上飛機嗎」。"}
        </p>
        <code tabIndex={0} className={code}>{`${SITE_URL}/mcp`}</code>
        <p className="text-xs text-(--muted) font-light mt-3 mb-4">{en ? "Streamable HTTP. No login, no key." : "Streamable HTTP，不用登入、不用金鑰。"}</p>
        <p className="text-[13px] font-light text-(--text) mb-2">{en ? "Claude Code:" : "Claude Code："}</p>
        <code tabIndex={0} className={code}>{`claude mcp add --transport http kbs0830 ${SITE_URL}/mcp`}</code>
        <p className="text-[13px] font-light text-(--text) mt-4 mb-6">
          {en
            ? "Claude (web or desktop): Settings → Connectors → Add custom connector, then paste the URL above."
            : "Claude（網頁版／桌面版）：設定 → 連接器 → 新增自訂連接器，貼上上面的網址。"}
        </p>
        <p className="text-[13px] font-light text-(--text) mb-2">{en ? "Tools (the descriptions the server itself returns are in Chinese):" : "工具："}</p>
        <ul className="divide-y divide-(--border) border-y border-(--border)">
          {TOOLS.map((t) => (
            <li key={t.name} className="py-2.5 grid sm:grid-cols-[11rem_1fr] gap-x-4 gap-y-0.5">
              <code className={`${mono} text-(--text)`}>{t.name}</code>
              <span className="text-[13px] font-light text-(--muted)">{en ? mcpToolDescEn[t.name] : t.description}</span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        {en ? <SectionHeading>Notes</SectionHeading> : <SectionHeading en="Notes">說明</SectionHeading>}
        {en ? (
          <ul className="space-y-2 text-[13px] font-light text-(--text) leading-relaxed">
            <li>▸ Only content that is already public on the site: no personal information beyond contact details, no date details, no raw statistics.</li>
            <li>
              ▸ This is a personal site hosted on a desktop at home, so there is no SLA. The site&apos;s own health is on the{" "}
              <Link href="/status" className={linkHit}>
                status page
              </Link>{" "}
              (in Chinese).
            </li>
            <li>
              ▸ Other formats for AI readers: <a href="/llms.txt" className={linkHit}>/llms.txt</a>, and most pages also have a Markdown version when you add{" "}
              <code className="font-mono">.md</code> to its URL.
            </li>
          </ul>
        ) : (
          <ul className="space-y-2 text-[13px] font-light text-(--text) leading-relaxed">
            <li>▸ 只有網站上本來就公開的內容：不會有聯絡資料以外的個人資訊、日期細節或統計原始資料。</li>
            <li>▸ 這是自家桌機架的個人網站，沒有 SLA；網站本身的狀態看 <Link href="/status" className={linkHit}>維運狀態</Link>。</li>
            <li>▸ 給 AI 讀的其他格式：<a href="/llms.txt" className={linkHit}>/llms.txt</a>、每一頁網址後面加 <code className="font-mono">.md</code> 就是 Markdown 版。</li>
          </ul>
        )}
      </section>
    </PageShell>
  );
}
