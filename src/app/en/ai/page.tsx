import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { Route } from "next";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, Ext, In as InZh, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 AI 使用說明（2026-12-02），跟 (zh)/ai/page.tsx 一節對一節；換模型時兩邊的模型名稱一起改。
export const metadata: Metadata = withShare({
  title: `AI Notes — ${OWNER_NAME}`,
  description: `Where ${OWNER_NAME}'s personal website uses AI: Ask and semantic search run on a local model on the owner's computer, the radar daily summary, and development with Claude Code; whether questions are used for training and how AI crawlers may read the site.`,
  alternates: { canonical: "/en/ai" },
});

const In = ({ href, children }: { href: Route; children: ReactNode }) => <InZh href={href} locale="en">{children}</InZh>;

const sections: PolicySection[] = [
  {
    id: "on-site",
    zh: "你在網站上會碰到的 AI",
    en: "AI you'll meet here",
    body: (
      <>
        <p>
          All three of these features run <strong className="font-normal">on the graphics card of the owner’s own computer</strong> (open models run with Ollama), and none calls a cloud AI service:
        </p>
        <BulletList
          items={[
            <>
              <strong className="font-normal"><In href="/ask">Ask</In></strong>: answers with Google’s open model Gemma 3 (4B, a small model of about 4 billion parameters). Before answering it finds relevant passages in the site’s projects and posts, and attaches source links under the answer.
              A small model makes mistakes, and can sound very confident while making things up, so go by the original text in the sources.
            </>,
            <>
              <strong className="font-normal">Semantic search</strong>: when Ctrl+K quick jump finds no literal match, or you open a URL that does not exist, EmbeddingGemma finds pages with “similar meaning” to suggest. It only compares; it does not generate text.
            </>,
            <>
              <strong className="font-normal">Radar daily summary</strong>: the two or three sentences each day for the <In href="/radar">home radar</In>. All the numbers are computed by code first and the model only writes them up as sentences; afterwards it is checked for numbers beyond the facts, and a fixed sentence pattern is used instead if it fails.
            </>,
          ]}
        />
        <p>
          In addition, posts can be translated into Japanese or English: this uses Chrome’s built-in translation feature, where the translation model is downloaded by your browser and runs on your device; the post text is not sent to this site’s server, nor to any other translation service. The button does not appear in unsupported browsers.
        </p>
      </>
    ),
  },
  {
    id: "your-data",
    zh: "你的資料會不會被拿去用",
    en: "Your data",
    body: (
      <BulletList
        items={[
          "Questions typed into Ask are stored only on the owner\u2019s computer (email addresses and phone numbers masked first, kept 90 days), used to see what people want to know, which questions are answered poorly, and what the knowledge base lacks.",
          "These questions are not automatically sent to any AI company, and are not used to train any model.",
          "Semantic search terms are not stored separately.",
        ]}
      />
    ),
  },
  {
    id: "how-built",
    zh: "網站是怎麼做出來的",
    en: "How this site is built",
    body: (
      <BulletList
        items={[
          <>
            <strong className="font-normal">Code</strong>: most of the site’s code, tests and operations scripts were written by the owner together with Claude Code (Anthropic’s AI coding assistant); the change history on GitHub marks which were done together. The tools used are listed under <In href="/uses">Uses</In>.
          </>,
          <>
            <strong className="font-normal">Posts</strong>: based on records of what was actually done (commands run, error messages met, numbers measured), AI helps put together a draft, and the owner reads and edits it before publishing. What is written is what was really done and tested.
          </>,
          "The design direction, which features to build and what may be made public are decided by the owner.",
        ]}
      />
    ),
  },
  {
    id: "crawlers",
    zh: "給 AI 爬蟲與 AI 工具",
    en: "For AI crawlers & agents",
    body: (
      <>
        <BulletList
          items={[
            <>
              Search engines and AI crawlers are welcome to read this site. <Code>robots.txt</Code> blocks only the redirect path <Code>/go/</Code> and the live screen; everything else is open.
              When summarizing or quoting the content, please link to the original.
            </>,
            <>
              <Ext href="/llms.txt">/llms.txt</Ext>: a site summary for AI to read. Every page also has a Markdown version: add <Code>.md</Code> after the URL (for example <Code>/en/blog.md</Code>), or send <Code>Accept: text/markdown</Code> with the request.
            </>,
            <>
              <In href="/developers">Public API and MCP server</In>: AI tools can directly look up projects, posts and the current status.
            </>,
            <>
              Which AI crawlers have visited and how many times is public on the <In href="/stats">visitor stats</In> page (unfiltered traffic).
            </>,
          ]}
        />
      </>
    ),
  },
];

export default function EnglishAiPage() {
  return (
    <PolicyPage
      locale="en"
      href="/ai"
      eyebrow="AI"
      title="AI Notes"
      intro="This site uses AI in many places: for visitors, for the owner's development, and for AI crawlers to read. This page explains where it is used, what is used, and whether your data is used."
      updated="2026-11-29"
      summary={[
        "Ask and semantic search run on a local model on the owner\u2019s computer and do not call cloud AI.",
        "Question logs are not sent to AI companies and are not used to train models.",
        "Most of the site\u2019s code was written with Claude Code; posts are drafted by AI from actual records and published after the owner reviews them.",
        "AI crawlers are welcome to read; please link when quoting.",
      ]}
      sections={sections}
    />
  );
}
