// 「Markdown for Agents」：每一頁的 Markdown 版，給 AI 工具讀（比整包 HTML 省 token、結構也更清楚）。
// 取得方式（next.config.ts 的 rewrites 轉到 app/md/[[...path]]/route.ts）：
//   1. 同一個網址帶 `Accept: text/markdown`（Cloudflare 付費版的 Markdown for Agents 也是這個慣例）
//   2. 網址後面加 `.md`：/projects/foodlens-advisor.md、首頁是 /index.md
// 內容跟頁面一致、只換格式；另外**加上中文本名**：這是只有 AI 工具會讀、人在網頁上看不到的地方，
// 使用者 2026-11-05 確認「AI 跟爬蟲要找得到名字，只是不要顯示在網頁上」（CLAUDE.md Key Constraints 1）
import { projects, type Project, type ProjectDiagram } from "@/features/projects/lib/projects";
import { getAllPosts, getAllTags, getPostBySlug, getPostsByTagSlug } from "@/features/blog/lib/blog";
import { getAllPostsEn, getPostEnBySlug, topicLabelEn } from "@/features/blog/lib/blog-en";
import { skills, statusLines, statusLinesEn, timeline } from "@/features/about/lib/about";
import { certifications, education, nowItems, nowItemsEn, resumeFeaturedSlugs, resumeRole, resumeRoleEn, resumeSkillGroups, usesGroups } from "@/features/seo/lib/page-content";
import { apiEndpointDescEn, mcpToolDescEn } from "@/features/developers/lib/developers-en";
import { projectDetailEn } from "@/features/projects/lib/en/projects";
import { tagLabel } from "@/features/projects/lib/tag-en";
import { EMAIL, GITHUB_URL, LINKEDIN_URL, SITE_URL, OWNER_NAME } from "@/shared/site/site";
import { AIRLINES, AIRPORTS, airportsByCountry, flightStats, routes } from "@/features/travel/lib/flights";
import { GROUP_NAMES, hotelStats, hotelsByPlace, membershipsByKind } from "@/features/travel/lib/hotels";
import { groupByMonth, readChangelog } from "@/features/ops/lib/changelog";
import { API_BASE, API_ENDPOINTS } from "@/features/developers/lib/public-api";
import { travelPlaces, travelStats } from "@/features/travel/lib/travel";
import { TOOLS } from "@/features/developers/lib/mcp";
import { siteConfig as cfg } from "@/config/site.config";
import { TOOL_FAQ, toolFaq } from "@/features/tool-catalog/lib/tool-faq";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";

const SITE_DESCRIPTION = cfg.longTagline;

const list = (items: string[]) => items.map((i) => `- ${i}`).join("\n");
const mdUrl = (path: string) => `${SITE_URL}/${path || "index"}.md`;
const htmlUrl = (path: string) => `${SITE_URL}${path ? `/${path}` : ""}`;

const AUTHOR = `${OWNER_NAME}（${cfg.altNames.slice(0, 2).join("，")}）`; // 本名只放在 Markdown 版這種不可見給爬蟲讀的地方（Key Constraints 1）

function footer(path: string) {
  return `\n---\n\n作者：${AUTHOR}\n原始網頁：${htmlUrl(path)}\n`;
}

function projectLine(p: Project) {
  return `- [${p.titleZh}（${p.title}）](${mdUrl(`projects/${p.slug}`)})：${p.descriptionZh}`;
}

function home() {
  const personal = projects.filter((p) => p.isPersonal);
  const course = projects.filter((p) => !p.isPersonal);
  return `# ${OWNER_NAME}（${cfg.altNames[0]}）

> ${SITE_DESCRIPTION}

也寫作 Li Ping-Wei、Ping-Wei Li；GitHub 帳號 kbs0830。這是本人的個人網站與作品集。

## 自己紹介 · About

${list(statusLines)}

## 技能 · Skills

${skills.map((g) => `- **${g.category}**：${g.items.map((i) => i.name).join("、")}`).join("\n")}

## 經歷 · Timeline

${timeline.map((t) => `- **${t.year}**：${t.zh}——${t.detailZh}`).join("\n")}

## 製作物 · Projects

### 個人專案

${personal.map(projectLine).join("\n")}

### 課程專題

${course.map(projectLine).join("\n")}

## 其他頁面

- [履歷 · Resume](${mdUrl("resume")})
- [部落格 · Blog](${mdUrl("blog")})
- [現在在做什麼 · Now](${mdUrl("now")})
- [開発環境 · Uses](${mdUrl("uses")})
- [飛行紀錄 · Flight Log](${mdUrl("flights")})
- [住宿紀錄 · Hotel Log](${mdUrl("hotels")})

## 連絡先 · Contact

- Email：${EMAIL}
- GitHub：${GITHUB_URL}
- LinkedIn：${LINKEDIN_URL}
${footer("")}`;
}

/** 段落附圖（2026-12-08）：標題粗體＋mermaid 區塊＋圖說，接在段落標題下、條列前面（跟網頁同一個順序）。沒有圖回空字串 */
function diagramMd(d: ProjectDiagram | undefined): string {
  if (!d) return "";
  return `**${d.title}**\n\n\`\`\`mermaid\n${d.chart}\n\`\`\`\n\n${d.caption ? `${d.caption}\n\n` : ""}`;
}

function project(p: Project) {
  const d = p.detail;
  const parts = [
    `# ${p.titleZh}（${p.title}）`,
    `> ${p.descriptionZh}`,
    `- 狀態：${p.status}\n- 成果：${p.highlightZh}\n- 技術：${p.tags.join("、")}${p.github ? `\n- 原始碼：${p.github}` : ""}`,
  ];
  if (d) {
    parts.push(d.intro);
    // 案例段落（TODO B9）：AI 助理問「他為什麼這樣做」時，答案在這裡
    const c = d.caseStudy;
    if (c) {
      parts.push(`## 背景與問題 · Problem\n\n${c.problem}${c.role ? `\n\n我的角色：${c.role}` : ""}`);
      parts.push(`## 關鍵決定 · Key decisions\n\n${c.decisions.map((x, i) => `${i + 1}. **${x.what}**：${x.why}`).join("\n")}`);
      if (c.tradeoffs?.length) parts.push(`## 取捨與限制 · Trade-offs\n\n${list(c.tradeoffs)}`);
      parts.push(`## 成果 · Results\n\n${list(c.results)}`);
    }
    if (d.architectureDiagram) parts.push(`## 架構圖 · Architecture\n\n\`\`\`mermaid\n${d.architectureDiagram}\n\`\`\`${d.architectureCaption ? `\n\n${d.architectureCaption}` : ""}`);
    for (const s of d.sections) {
      // 站內連結（例：課程 → 那門課的期末專題作品頁）接在條列後面，給完整網址
      const links = (s.links ?? []).map((l) => `- ${l.label.replace(/\s*→$/, "")}：${htmlUrl(l.href.slice(1))}`);
      parts.push(`## ${s.heading}${s.headingEn ? ` · ${s.headingEn}` : ""}\n\n${diagramMd(s.diagram)}${[list(s.body), ...links].join("\n")}`);
    }
    if (d.context) parts.push(`> ${d.context}`);
  }
  return parts.join("\n\n") + "\n" + footer(`projects/${p.slug}`);
}

function blogIndex() {
  const posts = getAllPosts();
  return `# 部落格 · Blog

${posts.map((p) => `- [${p.title}](${mdUrl(`blog/${p.slug}`)})（${p.date}）：${p.description}`).join("\n")}
${footer("blog")}`;
}

function blogTag(slug: string) {
  const found = getPostsByTagSlug(slug);
  if (!found) return null;
  return `# 標籤：${found.tag}

${found.posts.map((p) => `- [${p.title}](${mdUrl(`blog/${p.slug}`)})（${p.date}）：${p.description}`).join("\n")}
${footer(`blog/tags/${slug}`)}`;
}

function blogPost(slug: string) {
  const post = getPostBySlug(slug);
  if (!post) return null;
  return `# ${post.title}

> ${post.description}

- 日期：${post.date}
- 標籤：${post.tags.join("、")}${post.series ? `\n- 系列：「${post.series}」第 ${post.seriesOrder} 篇` : ""}

${post.content.trim()}
${footer(`blog/${slug}`)}`;
}

function resume() {
  const featured = resumeFeaturedSlugs.flatMap((slug) => projects.filter((p) => p.slug === slug));
  return `# ${OWNER_NAME}（${cfg.altNames[0]}）— 履歷 · Resume

${resumeRole}

- Email：${EMAIL}
- GitHub：${GITHUB_URL}
- LinkedIn：${LINKEDIN_URL}
- 高雄，台灣 ↔ 福岡，日本

## 教育 · Education

${education.map((e) => `- **${e.school} ${e.program}**（${e.period}）\n  ${e.schoolEn}`).join("\n")}

## 技能 · Skills

${resumeSkillGroups.map((g) => `- **${g.label}**：${g.items.join("、")}`).join("\n")}

## 證照 · Certifications

${certifications.map((g) => `- **${g.group}**：${g.items.map((c) => [c.name, "detail" in c ? c.detail : "", "issuer" in c ? `（${c.issuer}）` : ""].join("")).join("、")}`).join("\n")}

## 作品 · Projects

${featured.map((p) => `- **[${p.titleZh}（${p.title}）](${mdUrl(`projects/${p.slug}`)})**：${p.descriptionZh}\n  成果：${p.highlightZh}`).join("\n")}

${footer("resume")}`;
}

function now() {
  return `# 現在 · What I'm doing

這頁寫我最近在忙什麼，想到就更新（點子來自 nownownow.com）。

${list(nowItems)}

## 最近寫的

${getAllPosts().slice(0, 3).map((p) => `- [${p.title}](${mdUrl(`blog/${p.slug}`)})（${p.date}）`).join("\n")}

網站本身的更新見 [更新紀錄](${mdUrl("changelog")})。
${footer("now")}`;
}

function uses() {
  return `# 開発環境 · 我用的工具

${usesGroups.map((g) => `## ${g.title}\n\n${g.items.map((i) => `- **${i.name}**：${i.detail}`).join("\n")}`).join("\n\n")}
${footer("uses")}`;
}

function flights() {
  const s = flightStats();
  return `# 飛行紀錄 · Flight Log

航迷小筆記：搭過的航線、機場跟航空公司。只記航班代碼跟起降機場，不記日期。

- 航班：${s.flights}
- 機場：${s.airports}（${s.countries} 個國家／地區）
- 航空公司：${s.airlines.length}
- 總距離：約 ${s.km.toLocaleString("en-US")} km（約繞地球 ${s.earthLaps.toFixed(1)} 圈，是地球到月球距離的 ${Math.round(s.moonShare * 100)}%）

## 航線 · Routes

${routes().map((r) => `- ${AIRPORTS[r.a].name}（${r.a}）↔ ${AIRPORTS[r.b].name}（${r.b}）：${r.count} 次，${r.km} km——${r.codes.join("、")}`).join("\n")}

## 機場 · Airports

${airportsByCountry().map(([c, codes]) => `- **${c}**：${codes.map((x) => `${AIRPORTS[x].name}（${x}）`).join("、")}`).join("\n")}

## 航空公司 · Airlines

${s.airlines.map(([code, n]) => `- ${AIRLINES[code] ?? code}（${code}）：${n} 班`).join("\n")}
${footer("flights")}`;
}

function hotels() {
  const s = hotelStats();
  const groups = membershipsByKind();
  const memberships = groups.length
    ? `## 會籍 · Memberships\n\n${groups
        .map(([kind, ms]) => `### ${kind}\n\n${ms.map((m) => `- **${m.program}**${m.tier ? `：${m.tier}` : ""}`).join("\n")}`)
        .join("\n\n")}\n\n`
    : "";
  const places = hotelsByPlace()
    .map(([country, cities]) => `### ${country}\n\n${cities.map(([city, h]) => `- **${city}**：${h.join("、")}`).join("\n")}`)
    .join("\n\n");
  return `# 住宿紀錄 · Hotel Log

住過的飯店、城市跟飯店集團。只記名稱跟城市，不記日期。

- 飯店：${s.hotels}
- 城市：${s.cities}（${s.countries} 個國家／地區）

${memberships}## 飯店 · Hotels

${places}

## 飯店集團 · Groups

${s.groups.map(([g, n]) => `- ${GROUP_NAMES[g]}：${n} 間`).join("\n")}
${footer("hotels")}`;
}

function changelog() {
  const months = groupByMonth(readChangelog())
    .map(([month, items]) => `## ${month}\n\n${items.map((e) => `- ${e.date}［${e.scope}］${e.text}`).join("\n")}`)
    .join("\n\n");
  return `# 更新紀錄 · Changelog

這個網站長出了哪些功能。從 git 紀錄自動產生，每次部署更新。

${months}
${footer("changelog")}`;
}

function travel() {
  const s = travelStats();
  const byCountry = new Map<string, string[]>();
  for (const p of travelPlaces()) {
    const note = [p.hotels ? `住過 ${p.hotels} 間` : "", p.flights ? `起降 ${p.flights} 次` : ""].filter(Boolean).join("、");
    byCountry.set(p.country, [...(byCountry.get(p.country) ?? []), `${p.name}（${note}）`]);
  }
  return `# 旅行地球 · Travel

飛行紀錄跟住宿紀錄放在同一顆地球上。只記機場跟城市，不記日期。

- 航班：${s.flights}（總距離約 ${s.km.toLocaleString("en-US")} km）
- 住過的飯店：${s.hotels}
- 地點：${s.places}（${s.countries} 個國家／地區）

## 去過的地方

${[...byCountry].map(([c, list]) => `- **${c}**：${list.join("、")}`).join("\n")}

明細：[飛行紀錄](${mdUrl("flights")})、[住宿紀錄](${mdUrl("hotels")})
${footer("travel")}`;
}

function developers() {
  return `# 開發者 · API & MCP

網站上的作品、文章、現況，也可以用程式讀。全部唯讀、不用金鑰，內容就是網站上公開的那些。

## 公開 JSON API

基礎網址：${API_BASE}（CORS 全開、快取一小時；/radar 一分鐘）

${API_ENDPOINTS.map(([p, d]) => `- \`${p}\`：${d}`).join("\n")}

## MCP 伺服器

網址：${SITE_URL}/mcp（Streamable HTTP，不用登入）

Claude Code：\`claude mcp add --transport http kbs0830 ${SITE_URL}/mcp\`

工具：

${TOOLS.map((t) => `- \`${t.name}\`：${t.description}`).join("\n")}
${footer("developers")}`;
}

// ── 英文版（2026-12-01 雙語版，待辦 A4）：/en、/en/resume、/en/projects/<slug> ──────────────
// 跟中文版同一份資料的英文欄位。作者欄一樣放本名（不可見、給 AI 對得上人），網址指英文頁。
const enMd = (path: string) => `${SITE_URL}/en/${path || "index"}.md`;
const enFooter = (path: string) => `\n---\n\nAuthor: ${OWNER_NAME} (${cfg.altNames.slice(0, 2).join(", ")})\nOriginal page: ${SITE_URL}/en${path ? `/${path}` : ""}\n`;
const skillName = (i: { name: string; nameEn?: string }) => i.nameEn ?? i.name;

function homeEn() {
  const line = (p: Project) => `- [${p.title}](${enMd(`projects/${p.slug}`)}): ${p.description}`;
  return `# ${OWNER_NAME}

> ${cfg.longTaglineEn}

Also written Li Ping-Wei or Ping-Wei Li; GitHub: kbs0830. This is my personal website and portfolio. Most pages other than these are in Traditional Chinese.

## About

${list(statusLinesEn)}

## Skills

${skills.map((g) => `- **${g.categoryEn}**: ${g.items.map(skillName).join(", ")}`).join("\n")}

## Timeline

${timeline.map((t) => `- **${t.year}**: ${t.en} — ${t.detailEn}`).join("\n")}

## Work

### Personal projects

${projects.filter((p) => p.isPersonal).map(line).join("\n")}

### Course projects

${projects.filter((p) => !p.isPersonal).map(line).join("\n")}

## Other pages

- [Résumé](${enMd("resume")})
${getAllPostsEn().length ? `- [Notes (blog posts available in English)](${enMd("blog")})\n` : ""}- [Now](${enMd("now")}): what I am working on and learning
- [Uses](${enMd("uses")}): hardware, software and tools
- [Developers](${enMd("developers")}): public JSON API and MCP server
- [How this site runs](${SITE_URL}/en/colophon): the self-hosting setup, with live numbers (HTML only)
- [Chinese version of this site](${mdUrl("")})

## Contact

- Email: ${EMAIL}
- GitHub: ${GITHUB_URL}
- LinkedIn: ${LINKEDIN_URL}
${enFooter("")}`;
}

function projectEn(p: Project) {
  const d = projectDetailEn[p.slug];
  const parts = [
    `# ${p.title}`,
    `> ${p.description}`,
    `- Result: ${p.highlight}\n- Stack: ${p.tags.map((t) => tagLabel(t, true)).join(", ")}${p.github ? `\n- Source: ${p.github}` : ""}`,
  ];
  if (d) {
    parts.push(d.intro);
    const c = d.caseStudy;
    if (c) {
      parts.push(`## Problem\n\n${c.problem}${c.role ? `\n\nMy role: ${c.role}` : ""}`);
      parts.push(`## Key decisions\n\n${c.decisions.map((x, i) => `${i + 1}. **${x.what}**: ${x.why}`).join("\n")}`);
      if (c.tradeoffs?.length) parts.push(`## Trade-offs\n\n${list(c.tradeoffs)}`);
      parts.push(`## Results\n\n${list(c.results)}`);
    }
    if (d.architectureDiagram) parts.push(`## Architecture\n\n\`\`\`mermaid\n${d.architectureDiagram}\n\`\`\`${d.architectureCaption ? `\n\n${d.architectureCaption}` : ""}`);
    for (const sec of d.sections) {
      const links = (sec.links ?? []).map((l) => `- ${l.label.replace(/\s*→$/, "")}: ${SITE_URL}${l.href.startsWith("/projects/") ? `/en${l.href}` : l.href}`);
      parts.push(`## ${sec.heading}\n\n${diagramMd(sec.diagram)}${[list(sec.body), ...links].join("\n")}`);
    }
    if (d.context) parts.push(`> ${d.context}`);
  }
  return parts.join("\n\n") + "\n" + enFooter(`projects/${p.slug}`);
}

function resumeEn() {
  const featured = resumeFeaturedSlugs.flatMap((slug) => projects.filter((p) => p.slug === slug));
  return `# ${OWNER_NAME} — Résumé

${resumeRoleEn}

- Email: ${EMAIL}
- GitHub: ${GITHUB_URL}
- LinkedIn: ${LINKEDIN_URL}
- Kaohsiung, Taiwan ↔ Fukuoka, Japan

## Education

${education.map((e) => `- **${e.schoolEn}**, ${e.programEn} (${e.periodEn})`).join("\n")}

## Skills

${resumeSkillGroups.map((g) => `- **${g.labelEn}**: ${(("itemsEn" in g && g.itemsEn) || g.items).join(", ")}`).join("\n")}

## Certifications

${certifications.map((g) => `- **${g.groupEn}**: ${g.items.map((c) => [c.nameEn, "detailEn" in c ? ` (${c.detailEn})` : "", "issuerEn" in c ? `, ${c.issuerEn}` : ""].join("")).join("; ")}`).join("\n")}

## Projects

${featured.map((p) => `- **[${p.title}](${enMd(`projects/${p.slug}`)})**: ${p.description}\n  Result: ${p.highlight}`).join("\n")}

${enFooter("resume")}`;
}

// 英文文章（2026-12-01，待辦 A5）：content/blog-en 的幾篇，網址 /en/blog、/en/blog/<slug>
function blogIndexEn() {
  const posts = getAllPostsEn();
  if (posts.length === 0) return null;
  return `# Notes

Posts available in English (a selection translated from the Chinese blog). The full list, in Traditional Chinese, is at ${mdUrl("blog")}.

${posts.map((p) => `- [${p.title}](${enMd(`blog/${p.slug}`)}) (${p.date}): ${p.description}`).join("\n")}
${enFooter("blog")}`;
}

function blogPostEn(slug: string) {
  const post = getPostEnBySlug(slug);
  if (!post) return null;
  return `# ${post.title}

> ${post.description}

- Date: ${post.date}
- Topics: ${post.tags.map(topicLabelEn).join(", ")}
- Chinese original: ${htmlUrl(`blog/${slug}`)}

${post.content.trim()}
${enFooter(`blog/${slug}`)}`;
}

// 英文版 /en/now、/en/uses、/en/developers（2026-12-01 雙語版第三階段）：跟中文版同一份資料的英文欄位
function nowEn() {
  const posts = getAllPostsEn().slice(0, 3);
  const writing = posts.length ? `\n## Writing\n\n${posts.map((p) => `- [${p.title}](${enMd(`blog/${p.slug}`)}) (${p.date})`).join("\n")}\n` : "";
  return `# Now

What I am busy with lately, updated whenever I think of it (the idea comes from nownownow.com).

${list(nowItemsEn)}
${writing}
Changes to the site itself are in the [changelog](${mdUrl("changelog")}) (in Chinese).
${enFooter("now")}`;
}

function usesEn() {
  return `# Uses

The things I actually use every day, for coding and for travel.

${usesGroups.map((g) => `## ${g.titleEn}\n\n${g.items.map((i) => `- **${i.nameEn ?? i.name}**: ${i.detailEn}`).join("\n")}`).join("\n\n")}
${enFooter("uses")}`;
}

function developersEn() {
  return `# Developers: API & MCP

The site's projects, posts and current status can also be read by programs. Everything is read-only, needs no key, and contains only what is already public on the site. Most text fields are in Traditional Chinese; projects also carry an English title and description.

## Public JSON API

Base URL: ${API_BASE} (CORS open to any origin, cached for one hour; /radar one minute)

${API_ENDPOINTS.map(([p]) => `- \`${p}\`: ${apiEndpointDescEn[p]}`).join("\n")}

## MCP server

URL: ${SITE_URL}/mcp (Streamable HTTP, no login)

Claude Code: \`claude mcp add --transport http kbs0830 ${SITE_URL}/mcp\`

Tools:

${TOOLS.map((t) => `- \`${t.name}\`: ${mcpToolDescEn[t.name]}`).join("\n")}
${enFooter("developers")}`;
}

/** 常見問答的 Markdown（工具頁 Markdown 版、llms.txt 共用）；沒有資料回空字串 */
export function faqMarkdown(href: string): string {
  const items = toolFaq(href);
  if (items.length === 0) return "";
  const body = items.map((i) => `### ${i.q}\n\n${i.a}${i.source ? `\n\n出處：[${i.source.label}](${i.source.url})` : ""}`).join("\n\n");
  return `## 常見問答\n\n${body}\n`;
}

// 工具頁的 Markdown 版（2026-12-02）：名稱、說明（跟 /tools、JSON-LD 同一份 TOOL_PAGES）＋常見問答。只列有問答資料的工具
function toolPage(slug: string) {
  const href = `/tools/${slug}`;
  const tool = ALL_TOOL_PAGES.find((t) => t.href === href);
  if (!tool || !(slug in TOOL_FAQ)) return null;
  return `# ${tool.zh}

> ${tool.desc}

- 網頁（可直接使用的工具）：${htmlUrl(`tools/${slug}`)}
- 免費、不用登入；多數工具在瀏覽器本機運算，輸入的內容不會上傳。

${faqMarkdown(href)}${footer(`tools/${slug}`)}`;
}

/** 所有有 Markdown 版的頁面路徑（不含開頭的 /；首頁是空字串） */
export function markdownPaths(): string[] {
  return [
    "",
    "resume",
    "now",
    "uses",
    "flights",
    "hotels",
    "travel",
    "changelog",
    "developers",
    "blog",
    ...getAllPosts().map((p) => `blog/${p.slug}`),
    ...getAllTags().map((t) => `blog/tags/${t.slug}`),
    ...projects.map((p) => `projects/${p.slug}`),
    ...Object.keys(TOOL_FAQ).map((slug) => `tools/${slug}`),
    "en",
    "en/resume",
    "en/now",
    "en/uses",
    "en/developers",
    ...projects.map((p) => `en/projects/${p.slug}`),
    ...(getAllPostsEn().length ? ["en/blog"] : []),
    ...getAllPostsEn().map((p) => `en/blog/${p.slug}`),
  ];
}

/** 頁面路徑 → Markdown；沒有這頁就回 null */
export function renderMarkdown(path: string): string | null {
  switch (path) {
    case "":
      return home();
    case "resume":
      return resume();
    case "now":
      return now();
    case "uses":
      return uses();
    case "flights":
      return flights();
    case "hotels":
      return hotels();
    case "travel":
      return travel();
    case "changelog":
      return changelog();
    case "developers":
      return developers();
    case "blog":
      return blogIndex();
    case "en":
      return homeEn();
    case "en/resume":
      return resumeEn();
    case "en/blog":
      return blogIndexEn();
    case "en/now":
      return nowEn();
    case "en/uses":
      return usesEn();
    case "en/developers":
      return developersEn();
  }
  if (path.startsWith("en/blog/")) return blogPostEn(path.slice("en/blog/".length));
  if (path.startsWith("en/projects/")) {
    const p = projects.find((x) => x.slug === path.slice("en/projects/".length));
    return p ? projectEn(p) : null;
  }
  if (path.startsWith("blog/tags/")) return blogTag(path.slice("blog/tags/".length));
  const [section, slug, ...rest] = path.split("/");
  if (!slug || rest.length) return null;
  if (section === "blog") return blogPost(slug);
  if (section === "tools") return toolPage(slug);
  if (section === "projects") {
    const p = projects.find((x) => x.slug === slug);
    return p ? project(p) : null;
  }
  return null;
}
