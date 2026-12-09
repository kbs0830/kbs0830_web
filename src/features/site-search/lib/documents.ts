import "server-only";
import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn, topicLabelEn } from "@/features/blog/lib/blog-en";
import { plainText } from "@/features/blog/lib/plain-text";
import { listedProjects } from "@/features/projects/lib/projects";
import { toolFaq } from "@/features/tool-catalog/lib/tool-faq";
import { TOOL_LINES } from "@/features/tool-catalog/lib/tools-overview";
import { hasEnglish, localeHref } from "@/shared/i18n/config";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";
import { PAGE_ITEMS } from "@/shared/registry/site-map";
import type { SearchDoc } from "./fts-index";

// 索引的來源（副本的原本）：文章、工具頁、作品、其餘頁面。每次建索引都從原始檔重新讀，內容以原始檔為準。
// - 文章：標題（中文＋英文名）、tags、description、內文純文字（plainText，程式碼也留著：常常就是要搜指令名稱）
// - 工具：中文名＋英文名、一句話說明、常見問答的問與答（工具頁真正的內容在問答裡）；英文版另存 lang=en（TOOL_EN 的名稱與說明）
// - 作品：中英日標題、tags、說明
// - 頁面：site-map.ts 的 PAGE_ITEMS 扣掉已經算「工具」的（直飛航班各城、各月日本天氣、說明頁、首頁區塊…）
// 英文只收「有英文版」的文章與工具：英文頁看得到的地方不能有沒翻的內容。作品、頁面沒有 lang=en 的版本（英文頁的 Ctrl+K 自己用 client 清單比對）。

const day = (s: string) => s.slice(0, 10);

export function collectDocuments(): SearchDoc[] {
  const docs: SearchDoc[] = [];

  for (const p of getAllPosts()) {
    docs.push({
      kind: "post",
      lang: "zh",
      href: `/blog/${p.slug}`,
      title: p.title,
      sub: p.date,
      alt: `${p.titleEn ?? ""} ${p.seoTitle ?? ""}`.trim(),
      tags: [...p.tags, p.series ?? ""].join(" ").trim(),
      summary: p.description ?? "",
      body: plainText(p.content),
      date: day(p.date),
    });
  }
  for (const p of getAllPostsEn()) {
    docs.push({
      kind: "post",
      lang: "en",
      href: `/en/blog/${p.slug}`,
      title: p.title,
      sub: p.date,
      alt: p.seoTitle ?? "",
      tags: p.tags.map(topicLabelEn).join(" "),
      summary: p.description,
      body: plainText(p.content),
      date: day(p.date),
    });
  }

  const toolHrefs = new Set<string>();
  for (const t of ALL_TOOL_PAGES) {
    toolHrefs.add(t.href);
    const line = TOOL_LINES[t.href];
    docs.push({
      kind: "tool",
      lang: "zh",
      href: t.href,
      title: t.zh,
      sub: t.en,
      tags: "",
      summary: `${t.desc} ${line?.zh ?? ""}`.trim(),
      body: toolFaq(t.href, "zh-Hant").map((f) => `${f.q} ${f.a}`).join(" "),
      date: "",
    });
    const en = TOOL_EN[t.href];
    if (en && hasEnglish(t.href)) {
      docs.push({
        kind: "tool",
        lang: "en",
        href: localeHref("en", t.href),
        title: en.name,
        sub: "",
        tags: "",
        summary: `${en.desc} ${line?.en ?? ""}`.trim(),
        body: toolFaq(t.href, "en").map((f) => `${f.q} ${f.a}`).join(" "),
        date: "",
      });
    }
  }

  for (const p of listedProjects) {
    docs.push({
      kind: "project",
      lang: "zh",
      href: `/projects/${p.slug}`,
      title: p.titleZh,
      sub: p.title,
      tags: p.tags.join(" "),
      summary: `${p.titleJa} ${p.descriptionZh} ${p.highlightZh} ${p.status}`,
      body: "",
      date: "",
    });
  }

  for (const p of PAGE_ITEMS) {
    if (toolHrefs.has(p.href)) continue;
    docs.push({ kind: "page", lang: "zh", href: p.href, title: p.title, sub: p.sub, tags: "", summary: p.keywords ?? "", body: "", date: "" });
  }
  return docs;
}
