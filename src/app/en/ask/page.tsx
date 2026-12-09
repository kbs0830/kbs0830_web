import type { Metadata } from "next";
import Link from "next/link";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import AskChat from "@/features/ai/components/AskChat";
import { HIRE_ENABLED, OWNER_NAME } from "@/shared/site/site";

// 英文版「問我」（2026-12-02）：介面是英文，後端 /api/chat 跟中文頁是同一個。
// ⚠️ 知識庫（features/ai/lib/knowledge.ts）跟系統提示都是中文：回答語言以頁面下方那段說明為準（用 test-server 實測過才寫），沒做到的事不要寫成支援。
export const metadata: Metadata = withShare({
  title: `Ask — an AI assistant that answers from this site's projects and posts — ${OWNER_NAME}`,
  description: "A local AI assistant running on the owner's own RTX 3070 (Gemma 3 4B): ask what he has built and what he knows. It answers from the site's projects and posts and links its sources. Its knowledge base is in Chinese.",
  alternates: { canonical: "/en/ask" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function EnglishAskPage() {
  return (
    <PageShell
      locale="en"
      eyebrow="Ask"
      title="Ask"
      intro="Want to know what he has built and what he knows? Just ask. The assistant answers only from the projects and posts public on this site, and attaches its sources."
    >
      <AskChat locale="en" />
      <div className="mt-16 space-y-2 text-xs text-(--muted) font-light leading-relaxed">
        <p>
          <strong className="font-normal text-(--text)">Language:</strong> the assistant’s knowledge base is the Chinese text of this site, and its instructions are in Chinese, so
          <strong className="font-normal text-(--text)"> its answers and the titles of its sources are in Chinese</strong>, and the source links open Chinese pages. An English question can work, but it is not tuned for English, so the answer may be less accurate or come back in Chinese.
          Most of what it knows is also in English on the <Link href="/en/resume" className={link}>résumé</Link> and the <Link href="/en/projects/kbs0830-web" className={link}>project pages</Link>.
        </p>
        <p>
          The assistant is Google’s Gemma 3 (4B) model, running on the owner’s own desktop (RTX 3070); questions are not sent to the cloud.
          A small model is occasionally wrong, so go by what the source links say.
        </p>
        <p>
          <strong className="font-normal text-(--text)">Your questions are recorded</strong>
          {" "}(with the assistant’s answers, to see what people want to know and improve weak answers): no IP address and no account is recorded, email addresses and phone numbers are masked first, entries are kept only 90 days, and only the owner can see them. Please do not put personal information in your questions.
        </p>
        <p>
          {HIRE_ENABLED && (
            <>
              To ask him to build something similar (an AI assistant whose data stays at your place, a website, computer vision), see{" "}
              <Link href="/en/hire" className={link}>
                Hire
              </Link>
              ; for general contact see{" "}
            </>
          )}
          {!HIRE_ENABLED && "To get in touch or work together, see "}
          <Link href="/en#contact" className={link}>
            Contact
          </Link>
          . A version where you paste your own document and it answers only from that:{" "}
          <Link href="/ask/private" className={link}>
            private document Q&amp;A
          </Link>{" "}
          (in Chinese). How it is built:{" "}
          <Link href="/blog/local-ai-ollama-gemma-chat-api" className={link}>
            Running the site’s AI assistant on my own RTX 3070
          </Link>{" "}
          (in Chinese).
        </p>
      </div>
    </PageShell>
  );
}
