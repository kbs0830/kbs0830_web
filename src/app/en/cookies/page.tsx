import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { Route } from "next";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, In as InZh, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版 Cookie 與本機儲存（2026-12-02）。清單跟 (zh)/cookies/page.tsx 的 VISITOR／OWNER 一項對一項（key、位置不變，只翻說明）；中文改了這裡要一起改。
export const metadata: Metadata = withShare({
  title: `Cookies & Local Storage — ${OWNER_NAME}`,
  description: `${OWNER_NAME}'s personal website sets no cookies. This page lists every setting stored in your browser (dark mode, visited flag, post feedback, kanji progress), the offline cache, and how to clear them.`,
  alternates: { canonical: "/en/cookies" },
});

const In = ({ href, children }: { href: Route; children: ReactNode }) => <InZh href={href} locale="en">{children}</InZh>;

type Item = { key: string; where: "localStorage" | "sessionStorage"; what: ReactNode; sent: string; life: string };

const VISITOR: Item[] = [
  { key: "theme", where: "localStorage", what: "Dark or light mode (only present after you press the toggle at the top right; otherwise it follows your system)", sent: "Not sent", life: "Until you clear it" },
  { key: "kbs-visited", where: "localStorage", what: "This browser has been here before. The value is always 1, not an identifier; used to count \u201cnew visitors\u201d", sent: "Only \u201cwhether this is a new visitor\u201d is sent", life: "Until you clear it" },
  { key: "kbs-session", where: "sessionStorage", what: "This tab has already started browsing this time; used to count \u201csessions\u201d", sent: "Only \u201cwhether this is the first page\u201d is sent", life: "Gone when the tab is closed" },
  { key: "kbs-tab", where: "sessionStorage", what: "A random per-tab code used for the \u201ccurrently online\u201d count", sent: "Sent every 30 seconds; the server keeps it in memory only and forgets it after 70 seconds", life: "Gone when the tab is closed" },
  { key: "hero-reported", where: "sessionStorage", what: "This tab has already reported which version of the home page 3D background it used, so it does not report again", sent: "Not sent", life: "Gone when the tab is closed" },
  { key: "hero-tier", where: "sessionStorage", what: "This tab switched the 3D background to a lighter version (when the newer version was too slow or failed)", sent: "Not sent", life: "Gone when the tab is closed" },
  { key: "fb:post-slug", where: "localStorage", what: "You already answered \u201cWas this helpful?\u201d for this post, so it is not asked again", sent: "Not sent (the answer itself is only counted)", life: "Until you clear it" },
  { key: "n5-known", where: "localStorage", what: <>The kanji you marked “known” in the N5 kanji cards (<In href="/tools/kanji-jp#n5">N5 cards in the Japanese kanji tool</In>, in Chinese)</>, sent: "Not sent", life: "Until you clear it" },
  { key: "tool-favs", where: "localStorage", what: <>The URLs of tools you starred in the tools overview (<In href="/tools">Tools</In>, in Chinese)</>, sent: "Not sent", life: "Until you clear it" },
];

const OWNER: Item[] = [
  { key: "kbs-not-me", where: "localStorage", what: "The owner\u2019s own device is excluded from the statistics", sent: "Only \u201cdon\u2019t count me\u201d is sent", life: "Until cleared" },
  { key: "kbs-not-me-auto", where: "sessionStorage", what: "The switch above is turned on automatically when entering the admin area; this tab has already done that", sent: "Not sent", life: "Gone when the tab is closed" },
  { key: "live-reload-at", where: "sessionStorage", what: "The last time the radar live screen (used by streaming software) refreshed itself automatically", sent: "Not sent", life: "Gone when the tab is closed" },
];

function StorageList({ items, label }: { items: Item[]; label: string }) {
  return (
    <ul aria-label={label} className="border-t border-(--border)">
      {items.map((it) => (
        <li key={it.key} className="py-4 border-b border-(--border)">
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <Code>{it.key}</Code>
            <span className="text-[11px] font-mono text-(--muted)">{it.where}</span>
          </p>
          <p className="mt-1.5">{it.what}</p>
          <p className="mt-1 text-xs text-(--muted) leading-relaxed">
            {it.sent} · {it.life}
          </p>
        </li>
      ))}
    </ul>
  );
}

const sections: PolicySection[] = [
  {
    id: "cookies",
    zh: "Cookie",
    en: "Cookies",
    body: (
      <>
        <p>
          This site <strong className="font-normal">sets no cookies of its own</strong>: server responses contain no <Code>Set-Cookie</Code>, and the code on the page writes no cookies. So there is no cookie consent banner either.
        </p>
        <p>You may still see a few cookies; they are set by Cloudflare, not by the site itself:</p>
        <BulletList
          items={[
            <>When Cloudflare finds a connection suspicious and asks you to pass a security check first, it may store its own cookie (for example <Code>cf_clearance</Code>) so you do not have to be checked on every page.</>,
            <>When the owner signs in to the admin area, Cloudflare’s sign-in service stores a sign-in state cookie (<Code>CF_Authorization</Code>). Ordinary visitors never encounter it.</>,
          ]}
        />
      </>
    ),
  },
  {
    id: "storage",
    zh: "存在你瀏覽器裡的設定",
    en: "Local & session storage",
    body: (
      <>
        <p>
          To remember your settings, the site uses the browser’s local storage (<Code>localStorage</Code>: kept until you clear it) and tab storage (<Code>sessionStorage</Code>: gone when the tab is closed).
          This data stays on your computer or phone and <strong className="font-normal">the site’s server cannot read it</strong>; for anything that is sent, each item below says what is sent.
        </p>
        <p>Here is every item at present:</p>
        <StorageList items={VISITOR} label="Items ordinary visitors may have" />
        <p className="pt-4">Only on the owner’s own devices, or on the live screen:</p>
        <StorageList items={OWNER} label="Items only the owner has" />
        <p className="pt-2">
          <strong className="font-normal">Anonymous usage data stores nothing in your browser</strong>: the scroll depth, button counts, script errors and time on page are held only in the page&rsquo;s memory and vanish on navigation or reload, which is why they are not in the list above. What is sent (no identifier, only daily totals, kept 90 days) is described in the <In href="/privacy#usage">Privacy Policy</In>.
        </p>
        <p className="pt-2">
          When the browser blocks local storage (for example in some private modes) the site still works: dark mode follows your system, the statistics treat you as a new visitor, and post feedback is asked every time.
        </p>
      </>
    ),
  },
  {
    id: "offline",
    zh: "離線快取（Service Worker）",
    en: "Offline cache",
    body: (
      <>
        <p>
          The site installs a Service Worker in your browser so that <strong className="font-normal">posts you have read can still be opened when you are offline</strong>:
        </p>
        <BulletList
          items={[
            "When you are online it always fetches the latest version; it only uses the copy saved last time when it cannot connect (or gets no response within 5 seconds).",
            "What is saved: post pages you have read (up to 60 pages), the site\u2019s code and style files, and a \u201ccurrently offline\u201d notice page.",
            <>What is not saved: <Code>/api</Code>, <Code>/admin</Code>, <Code>/login</Code>, <Code>/go</Code> and content from other sites.</>,
            "It is stored in the browser\u2019s cache storage (Cache Storage) and is likewise never sent back to the site.",
          ]}
        />
      </>
    ),
  },
  {
    id: "clear",
    zh: "怎麼清除",
    en: "How to clear",
    body: (
      <>
        <p>
          Clear the data for <Code>kbs0830.com</Code> in your browser’s site settings, and all the items above (including the offline cache) are cleared together:
        </p>
        <BulletList
          items={[
            "Chrome / Edge: the icon to the left of the address bar → Site settings → Delete data.",
            "Safari (iPhone): Settings → Safari → Advanced → Website Data → find kbs0830.com and delete it.",
            "Firefox: the padlock to the left of the address bar → Clear cookies and site data.",
          ]}
        />
        <p>
          For the full description of data collection, see the <In href="/privacy">Privacy Policy</In>.
        </p>
      </>
    ),
  },
];

export default function EnglishCookiesPage() {
  return (
    <PolicyPage
      locale="en"
      href="/cookies"
      eyebrow="Cookies"
      title="Cookies & Local Storage"
      intro="The site sets no cookies itself. Below is everything stored in your browser: what it is, whether it is sent anywhere, and how long it stays."
      updated="2026-12-04"
      sections={sections}
    />
  );
}
