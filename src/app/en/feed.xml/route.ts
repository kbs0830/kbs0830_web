import { getAllPostsEn, topicLabelEn } from "@/features/blog/lib/blog-en";
import { markdownToHtml } from "@/features/blog/lib/md-html";
import { OWNER_NAME, SITE_URL } from "@/shared/site/site";

// /en/feed.xml：英文文章的 RSS 2.0（2026-12-01，待辦 A5）。格式跟中文的 /feed.xml 一樣（附全文），只收 content/blog-en 的文章。
// 作者只寫 PINGWEI LI（CLAUDE.md Key Constraints 1）
const escape = (s: string) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
const cdata = (html: string) => `<![CDATA[${html.replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
const rfc822 = (date: string) => new Date(`${date}T09:00:00+08:00`).toUTCString();

export function GET() {
  const posts = getAllPostsEn();
  const items = posts
    .map((p) => {
      const url = `${SITE_URL}/en/blog/${p.slug}`;
      return `    <item>
      <title>${escape(p.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${rfc822(p.date)}</pubDate>
      <description>${escape(p.description)}</description>
      <content:encoded>${cdata(markdownToHtml(p.content))}</content:encoded>
${p.tags.map((t) => `      <category>${escape(topicLabelEn(t))}</category>`).join("\n")}
    </item>`;
    })
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">
  <channel>
    <title>${OWNER_NAME} · Notes</title>
    <link>${SITE_URL}/en/blog</link>
    <atom:link href="${SITE_URL}/en/feed.xml" rel="self" type="application/rss+xml" />
    <description>Things that broke on a self-hosted site, and how each one was fixed.</description>
    <language>en</language>
    ${posts[0] ? `<lastBuildDate>${rfc822(posts[0].date)}</lastBuildDate>` : ""}
${items}
  </channel>
</rss>
`;

  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
