import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import AiCrawlersView from "@/features/ai-crawlers/components/AiCrawlersView";
import { OWNER_NAME } from "@/shared/site/site";

export const metadata: Metadata = withShare({
  title: `Crawler Check: does a site block GPTBot or ClaudeBot? Who is this User-Agent? · robots.txt / UA — ${OWNER_NAME}`,
  description:
    "Enter a domain to read its robots.txt and see whether GPTBot, ClaudeBot, Google-Extended and search engines can crawl it, or paste a User-Agent to tell a browser from a search engine, AI crawler or other bot.",
  alternates: { canonical: "/en/tools/ai-crawlers" },
});

export default function Page() {
  return <AiCrawlersView locale="en" />;
}
