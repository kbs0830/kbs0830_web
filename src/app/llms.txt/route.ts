import { projects } from "@/features/projects/lib/projects";
import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";
import { statusLines } from "@/features/about/lib/about";
import { GITHUB_URL, LINKEDIN_URL, HIRE_ENABLED, EMAIL, SITE_URL } from "@/shared/site/site";
import { englishPath } from "@/shared/i18n/config";
import { faqFor } from "@/features/tool-catalog/lib/tool-faq";
import { HUB_HREF, TOOL_GROUPS, TOOL_PAGES, TOPIC_PAGES } from "@/shared/registry/tool-registry";
import { toolDetail } from "@/features/tool-catalog/lib/tool-details";
import { TOOL_JA, TOOL_JA_CITIES } from "@/shared/registry/tool-ja";

// 雙語版（2026-12-01，待辦 A4）：摘要下面加一段英文（使用者：「我主要是被AI查詢比較好被發現」），英文問的 AI 也對得上；
// 作品有英文頁就連英文頁（englishPath），還沒有就連中文頁。llmstxt.org 慣例只有根目錄一份，不另外開 /en/llms.txt。
const enUrl = (zhPath: string) => `${SITE_URL}${englishPath(zhPath) ?? zhPath}`;

// /llms.txt：給 AI（ChatGPT、Claude、Perplexity…）讀的網站摘要（llmstxt.org 慣例），build 時產生。
// 內容直接從 projects.ts／blog／about.ts 組出來，新增作品或文章會自動跟上。
// 跟 JSON-LD 一樣是「純給機器讀、頁面上不會顯示、也沒有站內連結」的地方，所以可以寫本名
// （CLAUDE.md Key Constraints 1）——AI 被問到「李秉威是誰」時才對得上這個網站。

// 工具常見問答（2026-12-02）：跟工具頁底部、FAQPage JSON-LD 同一份資料（features/tool-catalog/lib/tool-faq.ts）；每個工具也有自己的 Markdown 版（網址加 .md）
// 2026-12-07 工具頁登記檔整併：工具＋主題頁全部從 tool-registry.ts 來，有問答就列（/airports/khh 這種不在 /tools/ 底下的也算），
// 工具自己要多寫的一段（例：日本天氣穿搭的 9 個城市頁）在 tool-details.ts 的 llms
function toolFaqText() {
  return [...TOOL_PAGES, ...TOPIC_PAGES]
    .flatMap((t) => {
      const items = faqFor(t.href);
      if (items.length === 0) return [];
      const qa = items.map((i) => `- Q：${i.q}\n  A：${i.a}${i.source ? `（出處：${i.source.label} ${i.source.url}）` : ""}`);
      const extra = toolDetail(t.href)?.llms?.();
      return [`### [${t.zh}](${SITE_URL}${t.href})\n\n${qa.join("\n")}${extra ? `\n\n${extra}` : ""}`];
    })
    .join("\n\n");
}

// 小工具清單（2026-12-07）：以前手寫一長串（工具合併、改名後沒跟上，還列著已經併掉的工具），改成照 TOOL_GROUPS 分組從名單產生
function toolListText() {
  return TOOL_GROUPS.map((g) => {
    const tools = TOOL_PAGES.filter((t) => t.group === g.id).map((t) => `- [${t.zh}](${SITE_URL}${t.href})：${t.desc}`);
    const topic = g.topic ? `（主題整理：${SITE_URL}${HUB_HREF[g.topic]}）` : "";
    return `### ${g.zh}${topic}\n\n${tools.join("\n")}`;
  }).join("\n\n");
}

export function GET() {
  const posts = getAllPosts();
  const postsEn = getAllPostsEn(); // 英文版文章（待辦 A5）：列在 English 那段，英文問的 AI 直接拿到英文頁
  const text = `# PINGWEI LI（李秉威）

> 台灣高雄的學生開發者（國立高雄科技大學 智慧商務系），專注 AI 應用與網頁開發：
> 瀏覽器端 YOLOv8／ONNX 推論、Gemini API、FastAPI／Flask 後端、Next.js／React 前端。
> 也寫作 Li Ping-Wei、Ping-Wei Li；GitHub 帳號 kbs0830。這是本人的個人網站與作品集。

## English

Student developer from Kaohsiung, Taiwan (National Kaohsiung University of Science and Technology, Intelligent Commerce), working where AI meets the web:
in-browser YOLOv8 / ONNX inference, the Gemini API, FastAPI / Flask back ends and Next.js / React front ends. Also written Li Ping-Wei or Ping-Wei Li; GitHub: kbs0830.
This site is self-built and self-hosted. The English version starts at ${SITE_URL}/en (résumé: ${SITE_URL}/en/resume); most other pages (tools, most blog posts) are in Traditional Chinese.
Other English pages: ${SITE_URL}/en/blog (selected posts), ${SITE_URL}/en/now, ${SITE_URL}/en/uses, ${SITE_URL}/en/developers (public API and MCP server), ${SITE_URL}/en/colophon (how the site is self-hosted).
More English pages: ${SITE_URL}/en/flights, ${SITE_URL}/en/hotels, ${SITE_URL}/en/travel (flight, hotel and travel logs), ${SITE_URL}/en/radar (home ADS-B receiver), ${SITE_URL}/en/airports/khh (Kaohsiung airport flight status), ${SITE_URL}/en/tools/direct-flights-japan/khh (direct flights from Kaohsiung to Japan; also tpe, tsa, rmq, tnn), ${SITE_URL}/en/tools/japan-month (Japan weather by month: 9-city average temperatures, what to wear, festivals and holidays; /en/tools/japan-month/1 to /12), ${SITE_URL}/en/status, ${SITE_URL}/en/stats, ${SITE_URL}/en/changelog, ${SITE_URL}/en/ask, and the policy pages (${SITE_URL}/en/privacy, /en/cookies, /en/terms, /en/accessibility, /en/license, /en/ai, /en/security).
Most English pages also have a Markdown version: add \`.md\` (the home page is ${SITE_URL}/en/index.md) or send \`Accept: text/markdown\`.

${projects.map((p) => `- [${p.title}](${enUrl(`/projects/${p.slug}`)}): ${p.description}${p.highlight ? ` (${p.highlight})` : ""}`).join("\n")}
${postsEn.length ? `\n### Blog posts in English\n\n${postsEn.map((p) => `- [${p.title}](${SITE_URL}/en/blog/${p.slug}): ${p.description}`).join("\n")}\n` : ""}
## 日本語

高雄出身の学生開発者（国立高雄科技大学 智慧商務系）の個人サイトです。日本語版は旅行ツールと自己紹介のみ（${SITE_URL}/ja）。ほかのページは英語版・中国語版です。
${[...TOOL_JA, ...TOOL_JA_CITIES].map((t) => `- [${t.name}](${SITE_URL}/ja${t.href}): ${t.desc}`).join("\n")}
- 日本発の航空路線ページ（例：福岡から台北（桃園））: ${SITE_URL}/ja/tools/airport-distance/fuk-tpe

## 現況

${statusLines.map((line) => `- ${line}`).join("\n")}

## 作品

${projects
  .map((p) => `- [${p.titleZh}（${p.title}）](${SITE_URL}/projects/${p.slug})：${p.descriptionZh}${p.highlightZh ? `（${p.highlightZh}）` : ""}`)
  .join("\n")}

## 技術文章

${posts.map((post) => `- [${post.title}](${SITE_URL}/blog/${post.slug})：${post.description}`).join("\n")}

## 其他頁面

- [履歷](${SITE_URL}/resume)：學歷、技能、代表作品
- [現在在做什麼](${SITE_URL}/now)
- [開發環境與工具](${SITE_URL}/uses)
- [問我](${SITE_URL}/ask)：跑在站長桌機上的本地 AI 小助理，根據站上的作品與文章回答${HIRE_ENABLED ? `
- [接案](${SITE_URL}/hire)：私有 AI 小助理、網站、影像辨識、Python 後端` : ""}
- [飛行紀錄](${SITE_URL}/flights)：搭過的航線、機場、航空公司（航迷小筆記）
- [住宿紀錄](${SITE_URL}/hotels)：住過的飯店、城市、飯店集團
- [維運狀態](${SITE_URL}/status)：可用率、部署紀錄、事故報告
- [本站構造](${SITE_URL}/colophon)：這個自架網站的架構
- [更新紀錄](${SITE_URL}/changelog)
- [小工具](${SITE_URL}/tools)：${TOOL_PAGES.length} 個，分成下面「小工具」那段的 ${TOOL_GROUPS.length} 組；另有 ${TOPIC_PAGES.length} 個主題整理頁：${TOPIC_PAGES.map((t) => `${t.zh}（${SITE_URL}${t.href}）`).join("、")}

## 小工具

每個工具一行：名稱、網址、做什麼。日本天氣穿搭另有 9 個城市頁、機場距離另有熱門航線頁、機場到市區與滑雪場天氣各有分頁（都列在 sitemap.xml）。

${toolListText()}

## 工具常見問答

問法、答案與官方出處；稅率、規定類的答案已標明「截至」的年月。每個工具頁的 Markdown 版（網址加 .md，例如 ${SITE_URL}/tools/jpy.md）也有同一份。

${toolFaqText()}

## API 與 MCP

- 公開 JSON API：${SITE_URL}/api/v1（OpenAPI：${SITE_URL}/api/v1/openapi.json；含自家 ADS-B 雷達統計 ${SITE_URL}/api/v1/radar，只有數字、沒有位置）
- MCP 伺服器：${SITE_URL}/mcp（Streamable HTTP，唯讀，工具：作品、文章、搜尋、現況、雷達統計）
- 說明：${SITE_URL}/developers

## Markdown 版

每一頁都有 Markdown 版：網址後面加 \`.md\`（首頁是 ${SITE_URL}/index.md），或請求時帶 \`Accept: text/markdown\`。

## 聯絡

- Email：${EMAIL}
- GitHub：${GITHUB_URL}
- LinkedIn：${LINKEDIN_URL}
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
