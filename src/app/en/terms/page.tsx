import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { Route } from "next";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, In as InZh, textLink, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { EMAIL, OWNER_NAME } from "@/shared/site/site";

// 英文版使用條款（2026-12-02），跟 (zh)/terms/page.tsx 一節對一節。刻意沒寫準據法／管轄法院（使用者 2026-11-29 決定），不要自己加。
export const metadata: Metadata = withShare({
  title: `Terms of Use — ${OWNER_NAME}`,
  description: `Rules for using ${OWNER_NAME}'s personal website: posts and live data are for reference only, tool results are estimates, AI answers can be wrong, please use the public API reasonably, and please do not attack the site or flood it with traffic.`,
  alternates: { canonical: "/en/terms" },
});

const In = ({ href, children }: { href: Route; children: ReactNode }) => <InZh href={href} locale="en">{children}</InZh>;

const sections: PolicySection[] = [
  {
    id: "about",
    zh: "這是什麼網站",
    en: "About this site",
    body: (
      <p>
        This is the personal website of {OWNER_NAME}: a portfolio, technical posts, travel records, and a few small tools and live data pages made along the way. It is free, needs no registration and sells nothing.
        By using this site you agree to the rules below; if you do not agree, please do not use it.
      </p>
    ),
  },
  {
    id: "content",
    zh: "文章與內容",
    en: "Articles & content",
    body: (
      <>
        <p>
          Posts describe things the owner has actually done and tested, and were correct when written. But software updates, methods go out of date, and everyone’s environment is different:
          please use your own judgment before following them, and back up before any step that deletes files, changes system settings or touches a production environment.
        </p>
        <p>
          The owner will try to keep the content accurate, but <strong className="font-normal">does not guarantee</strong> that it is complete, correct or suitable for your purpose; the owner is not responsible for any loss caused by using the content here.
          If you find a mistake, please email me.
        </p>
      </>
    ),
  },
  {
    id: "live-data",
    zh: "即時資料與小工具",
    en: "Live data & tools",
    body: (
      <>
        <p>
          Live data such as the yen exchange rate, airport flights, weather, air quality and the aircraft received by the radar comes from public data of banks, airports and weather agencies, or from the receiver the owner built himself. It may be delayed, incomplete or wrong; when no new data can be fetched, the last numbers are shown.
        </p>
        <p>
          <strong className="font-normal">Before exchanging money, flying or going out, rely on the official information of the bank, airline, airport or weather agency.</strong>
          Results calculated by the tools (consumption tax, airport distance, flight time, VRAM, electricity cost) are estimates and for reference only.
        </p>
      </>
    ),
  },
  {
    id: "ai",
    zh: "AI 小助理的回答",
    en: "AI answers",
    body: (
      <p>
        <In href="/ask">Ask</In> is a small AI model running on the owner’s computer. It makes mistakes, and may sound very confident while making things up. Answers include links to sources on this site, which take precedence;
        an answer does not represent the owner’s official opinion. Please do not enter personal data; usage is limited, and if you ask too fast you will be asked to wait. See the <In href="/ai">AI notes</In> for details.
      </p>
    ),
  },
  {
    id: "api",
    zh: "公開 API 與 MCP",
    en: "Public API & MCP",
    body: (
      <>
        <p>
          The <In href="/developers">public API</In> (<Code>/api/v1</Code>) and the MCP server (<Code>/mcp</Code>) are free to use and need no key:
        </p>
        <BulletList
          items={[
            "Please use them reasonably: cache results yourself and do not send large numbers of requests in a short time. This site runs on a home computer.",
            "Some features are rate-limited; going over returns 429, and trying again a little later is enough.",
            "Formats and content may change, or be discontinued; availability is not guaranteed at all times (actual availability is recorded on the status page).",
            "Posts and project content obtained through the API follow the same copyright rules as the site itself (see License).",
          ]}
        />
      </>
    ),
  },
  {
    id: "dont",
    zh: "請不要做的事",
    en: "Please don't",
    body: (
      <>
        <BulletList
          items={[
            "Attack the site: scanning for vulnerabilities, flooding traffic, or trying to bypass rate limits or the admin sign-in. If you find a vulnerability, please tell me the way described in Security reporting.",
            "Use programs to send large numbers of Ask questions, post feedback or statistics reports, or deliberately inflate the numbers.",
            "Pass yourself off as the owner, or rewrite the content here and publish it as your own original work.",
          ]}
        />
        <p>
          Search engines and AI crawlers are welcome to read the site; just follow the rules in <Code>robots.txt</Code>. Connections that break the rules above may be blocked.
        </p>
      </>
    ),
  },
  {
    id: "links",
    zh: "外部連結",
    en: "External links",
    body: (
      <p>
        The site has many links to other sites (GitHub, banks, airports, data cited in posts). The content and privacy practices of those sites are their own responsibility, not the owner’s.
      </p>
    ),
  },
  {
    id: "copyright",
    zh: "著作權",
    en: "Copyright",
    body: (
      <p>
        The copyright of posts, photos and project descriptions belongs to the owner; for how they may be quoted and whether the code may be used, see <In href="/license">License</In>.
      </p>
    ),
  },
  {
    id: "availability",
    zh: "網站會變動、會暫停",
    en: "Availability",
    body: (
      <p>
        The site runs on a computer in the owner’s home and may pause because of power cuts, network problems, updates or maintenance. Features, pages and URLs may be added, changed or removed at any time without notice.
        Past incidents and availability are published on the <In href="/status">status page</In>.
      </p>
    ),
  },
  {
    id: "changes",
    zh: "條款的變更與聯絡",
    en: "Changes & contact",
    body: (
      <p>
        When the terms change, this page is updated directly and the date above changes with it; what changed each time can be seen (“Change history”). If you have any question, email{" "}
        <a href={`mailto:${EMAIL}`} className={textLink}>
          {EMAIL}
        </a>
        .
      </p>
    ),
  },
];

export default function EnglishTermsPage() {
  return (
    <PolicyPage
      locale="en"
      href="/terms"
      eyebrow="Terms"
      title="Terms of Use"
      intro="Not very long, and written to avoid legal jargon as far as possible. The gist: content is for reference only, live data defers to the official sources, and please do not attack this home computer."
      updated="2026-11-30"
      summary={[
        "Posts are records of things actually done, but are not guaranteed to suit your environment; back up before following them.",
        "Exchange rates, flights and weather defer to official information; tool results are estimates.",
        "The AI assistant makes mistakes; check the sources it attaches.",
        "The public API is free; please cache it yourself and do not send large numbers of requests.",
      ]}
      sections={sections}
    />
  );
}
