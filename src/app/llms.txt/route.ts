import { projects } from "@/lib/content/projects";
import { getAllPosts } from "@/lib/content/blog";
import { statusLines } from "@/lib/content/about";
import { GITHUB_URL, HIRE_ENABLED, EMAIL, SITE_URL } from "@/lib/site/site";

// /llms.txt：給 AI（ChatGPT、Claude、Perplexity…）讀的網站摘要（llmstxt.org 慣例），build 時產生。
// 內容直接從 projects.ts／blog／about.ts 組出來，新增作品或文章會自動跟上。
// 跟 JSON-LD 一樣是「純給機器讀、頁面上不會顯示、也沒有站內連結」的地方，所以可以寫本名
// （CLAUDE.md Key Constraints 1）——AI 被問到「李秉威是誰」時才對得上這個網站。

export function GET() {
  const posts = getAllPosts();
  const text = `# PINGWEI LI（李秉威）

> 台灣高雄的學生開發者（國立高雄科技大學 智慧商務系），專注 AI 應用與網頁開發：
> 瀏覽器端 YOLOv8／ONNX 推論、Gemini API、FastAPI／Flask 後端、Next.js／React 前端。
> 也寫作 Li Ping-Wei、Ping-Wei Li；GitHub 帳號 kbs0830。這是本人的個人網站與作品集。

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
- [小工具](${SITE_URL}/tools)：日幣換匯比價、台灣⇄福岡直飛、福岡穿搭、機場距離、日本消費稅、AI 爬蟲檢查、User-Agent 判斷、日本元號・民國・西元換算、坪畳㎡換算、航班時差換算、時間戳記轉換、日本退稅試算、出國電器相容檢查、日圓速算卡、Cron 表達式解讀、Base64／URL／JWT 編解碼、Cloudflare Tunnel 設定檢查、日本祝日・連假、轉頻碼（Squawk）解讀、色彩對比度檢查、台灣選舉地圖（縣市長／總統／立委／議員／村里長／公投，細到鄉鎮）

## API 與 MCP

- 公開 JSON API：${SITE_URL}/api/v1（OpenAPI：${SITE_URL}/api/v1/openapi.json）
- MCP 伺服器：${SITE_URL}/mcp（Streamable HTTP，唯讀，工具：作品、文章、搜尋、現況）
- 說明：${SITE_URL}/developers

## Markdown 版

每一頁都有 Markdown 版：網址後面加 \`.md\`（首頁是 ${SITE_URL}/index.md），或請求時帶 \`Accept: text/markdown\`。

## 聯絡

- Email：${EMAIL}
- GitHub：${GITHUB_URL}
`;
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
