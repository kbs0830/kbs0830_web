import type { Metadata } from "next";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import SectionHeading from "@/components/ui/SectionHeading";
import BulletList from "@/components/ui/BulletList";
import { EMAIL, HIRE_ENABLED, OWNER_NAME } from "@/lib/site/site";

// 英文版接案頁（2026-12-02），跟 (zh)/hire/page.tsx 一段對一段；一樣受 HIRE_ENABLED 控制（現在關著＝404，sitemap 也不列）。
// ⚠️ 沒有價位、每週時數、接不接日本案子：使用者還沒給條件，不要自己編。
export const metadata: Metadata = withShare({
  title: `Hire — private AI assistants, websites, computer vision — ${OWNER_NAME}`,
  description: "PINGWEI LI takes small projects: a local AI assistant (Ollama) whose data never leaves your premises, Next.js websites, YOLOv8/ONNX computer vision, Python backends. Every item links to work done on this site.",
  alternates: { canonical: "/en/hire" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const mail = `mailto:${EMAIL}?subject=${encodeURIComponent("Project inquiry")}`;

function Service({ title, children, proof }: { title: string; children: ReactNode; proof: { href: string; label: string }[] }) {
  return (
    <section className="border-t border-(--border) pt-6">
      <h2 className="text-lg font-light text-(--text) font-serif">{title}</h2>
      <div className="mt-3 space-y-3 text-[15px] sm:text-sm font-light leading-[1.9] sm:leading-relaxed text-(--text)">{children}</div>
      <p className="mt-4 text-xs text-(--muted) font-light">
        Done before:{" "}
        {proof.map((p, i) => (
          <span key={p.href}>
            {i > 0 && ", "}
            <Link href={p.href as Route} className={link}>
              {p.label}
            </Link>
          </span>
        ))}
      </p>
    </section>
  );
}

export default function EnglishHirePage() {
  if (!HIRE_ENABLED) notFound(); // 先隱藏，見 lib/site/site.ts
  return (
    <PageShell
      locale="en"
      eyebrow="Hire"
      title="Hire"
      intro="Small, concrete projects: an AI assistant whose data stays at your place, websites, computer vision. I work alone, so projects are small and clearly scoped."
    >
      <div className="space-y-10">
        <Service
          title="Private AI assistant"
          proof={[
            { href: "/en/ask", label: "Ask (try it live)" },
            { href: "/blog/local-ai-ollama-gemma-chat-api", label: "Running AI on my own RTX 3070 (in Chinese)" },
            { href: "/blog/local-ai-ask-small-model-knowledge-base", label: "Four pitfalls of a small model reading a site (in Chinese)" },
          ]}
        >
          <p>
            An AI for a shop or studio that answers only about your own material: product descriptions, FAQs, internal documents. The model runs on your own computer, so questions and data are not sent to the cloud, and there is no per-message API fee.
          </p>
          <p>
            It works the same way as <Link href="/en/ask" className={link}>/ask</Link> on this site: it first finds the content relevant to the question, then lets the model answer from it, with source links attached.
          </p>
          <p className="text-(--muted)">
            Limits to state up front: small models that run on an ordinary graphics card are occasionally wrong, so every answer comes with its sources, and whether to let it face your customers directly is something we can assess together; the system runs on a machine at your end, which needs a capable enough graphics card.
          </p>
        </Service>

        <Service
          title="Websites"
          proof={[
            { href: "/en/projects/kbs0830-web", label: "This site" },
            { href: "/en/colophon", label: "How this site runs" },
            { href: "/status", label: "Availability and deployment log (in Chinese)" },
          ]}
        >
          <p>
            Websites in Next.js, React and TypeScript: portfolios, event pages, small shop sites. Built to be understood by search engines (metadata, sitemap, structured data), to work well on phones, and to load fast.
          </p>
          <p>This site is itself the example: self-hosted, self-deployed and self-monitored, and the incidents it has had are written up as posts.</p>
        </Service>

        <Service title="Computer vision & ML" proof={[{ href: "/en/projects/auto-following-robot", label: "Auto-following robot (YOLOv8)" }]}>
          <p>YOLOv8 object detection, ONNX inference (which can run directly in the browser with no backend), data preparation and simple classification models. Suited to small proofs of concept for “I want to know first whether this can be done”.</p>
        </Service>

        <Service title="Python backends" proof={[{ href: "/en/developers", label: "This site's public API and MCP" }]}>
          <p>Small FastAPI and Flask services, data-processing scripts, and gluing existing workflows together (scheduling, email, reports).</p>
        </Service>
      </div>

      <section className="mt-14 border-t border-(--border) pt-8">
        <SectionHeading>How it works</SectionHeading>
        <BulletList
          items={[
            "First email me what you want to build, how it is done today, and who is supposed to use it",
            "I reply with whether it is doable and roughly how far I would take it; the price is quoted per project, and I do not give a nice but inaccurate number up front",
            "I first build a small, visible version, and we go further once the direction is confirmed",
            "I hand over the source code and usage notes, so you can maintain it yourself afterwards",
          ]}
        />
        <p className="mt-4 text-xs text-(--muted) font-light">I am a student with limited time, so I check the size of a project before agreeing.</p>
      </section>

      <section className="mt-14 border-t border-(--border) pt-8">
        <SectionHeading>Contact</SectionHeading>
        <p className="text-[15px] sm:text-sm font-light leading-[1.9] sm:leading-relaxed text-(--text)">
          Email{" "}
          <a href={mail} className={link}>
            {EMAIL}
          </a>
          {" "}with a short note on what you want to build. You can also{" "}
          <Link href="/en/ask" className={link}>
            ask the assistant
          </Link>{" "}
          what I have done, or read the{" "}
          <Link href="/en/blog" className={link}>
            technical posts
          </Link>
          .
        </p>
      </section>
    </PageShell>
  );
}
