import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { Route } from "next";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, In as InZh, textLink, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { EMAIL, OWNER_NAME } from "@/shared/site/site";

// 英文版無障礙聲明（2026-12-02），跟 (zh)/accessibility/page.tsx 一節對一節。修好某項限制就兩邊一起從「已知的限制」拿掉。
export const metadata: Metadata = withShare({
  title: `Accessibility Statement — ${OWNER_NAME}`,
  description: `How ${OWNER_NAME}'s personal website approaches accessibility: WCAG 2.1 AA as the target, automatically scanned on every update; keyboard support, reduced motion, dark mode, the known limitations and how to report problems.`,
  alternates: { canonical: "/en/accessibility" },
});

const In = ({ href, children }: { href: Route; children: ReactNode }) => <InZh href={href} locale="en">{children}</InZh>;

const sections: PolicySection[] = [
  {
    id: "goal",
    zh: "目標",
    en: "Our goal",
    body: (
      <p>
        The aim is for everyone to be able to use this site comfortably: with a mouse, a keyboard or a screen reader, whether you prefer dark screens, larger text, or fewer animations.
        The target is <strong className="font-normal">WCAG 2.1 AA</strong> (Web Content Accessibility Guidelines). It is a target, not a claim of full conformance; the places that are not good enough yet are listed below.
      </p>
    ),
  },
  {
    id: "in-place",
    zh: "目前怎麼做",
    en: "What's in place",
    body: (
      <BulletList
        items={[
          "Automated checks: on every site update, axe-core automatically scans the pages in the sitemap (a new page is scanned once it is added to the sitemap), once in light mode and once in dark mode; serious violations of WCAG 2.1 A/AA fail the tests.",
          "Keyboard: the first Tab on each page reveals \u201cSkip to main content\u201d, so you do not have to tab through the whole navigation; everything clickable has a clear focus outline; pop-up windows use the browser\u2019s native dialog and close with Esc.",
          "Reduced motion: when the system has \u201creduce motion\u201d on, fade-ins and scroll animations stop, the home page 3D background does not rotate or follow the mouse, and meteors, rain and cherry blossoms do not appear.",
          "Dark mode: follows your system by default, and can be switched with the button at the top right; contrast has been checked in both the light and the dark colors.",
          "Language: pages are marked with their language (English here, Traditional Chinese on the Chinese pages), and Japanese passages are marked separately so screen readers use the right pronunciation.",
          "Target size: small-text links such as those in the footer have a click area at least 24px high (the target size of WCAG 2.2).",
          "Text alternatives for graphics: the travel globe has a place list you can select with the keyboard; statistics charts have a one-sentence text summary; the home page 3D background is decoration only, and all content is in text.",
          "Not dependent on JavaScript: pages are generated on the server, and most content can be seen without running JavaScript.",
        ]}
      />
    ),
  },
  {
    id: "limitations",
    zh: "已知的限制",
    en: "Known limitations",
    body: (
      <>
        <BulletList
          items={[
            <>
              The home page has single-key shortcuts (<Code>1</Code> <Code>2</Code> <Code>3</Code> jump to sections, <Code>G</Code> opens GitHub, <Code>E</Code> writes an email, <Code>`</Code> opens the terminal, <Code>?</Code> shows help), and currently <strong className="font-normal">there is no switch to turn them off</strong>.
              Typing in an input field does not trigger them, but they may be triggered by mistake with voice input or single-switch assistive tools.
            </>,
            "Bar charts in the statistics and radar pages: each bar\u2019s number is shown only on mouse hover, and a screen reader can only read the summary of the whole chart, not the individual values.",
            "Automated scanning catches only part of the problems (for example insufficient contrast or missing labels); the experience of actually operating the site with a screen reader may not be covered everywhere.",
          ]}
        />
        <p>If you need the full numbers in a chart, or something does not work for you, email me.</p>
      </>
    ),
  },
  {
    id: "feedback",
    zh: "回報問題",
    en: "Feedback",
    body: (
      <p>
        If you meet something you cannot see, press or read, email{" "}
        <a href={`mailto:${EMAIL}`} className={textLink}>
          {EMAIL}
        </a>
        {" "}and tell me which page, which device and assistive tool, and what happened. Chinese, English and Japanese are all fine. These reports are handled first.
      </p>
    ),
  },
  {
    id: "tech",
    zh: "技術資訊",
    en: "Technical details",
    body: (
      <p>
        The site is built with HTML, CSS and JavaScript (Next.js, React). Automated tests use Chrome (Chromium); Safari and Firefox are not automatically tested, so if you hit a problem in either, please tell me. How the site is built: see <In href="/colophon">How this site runs</In>.
      </p>
    ),
  },
];

export default function EnglishAccessibilityPage() {
  return (
    <PolicyPage
      locale="en"
      href="/accessibility"
      eyebrow="Accessibility"
      title="Accessibility Statement"
      intro="This site aims for WCAG 2.1 AA. Below is what has actually been done, and what is not good enough yet."
      updated="2026-11-30"
      sections={sections}
    />
  );
}
