import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, Ext, In as InZh, textLink, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { EMAIL, OWNER_NAME } from "@/shared/site/site";
import type { ReactNode } from "react";
import type { Route } from "next";

// 英文版隱私權聲明（2026-12-02）。內容跟 (zh)/privacy/page.tsx 一一對應（同樣的 section id、同樣的條數）：中文改了，這裡要一起改、updated 日期也要一致。
// 法律頁要翻得精確，不增不減。連到還沒有英文版的頁面（/tools、/demo 等）字面上寫「(in Chinese)」。
export const metadata: Metadata = withShare({
  title: `Privacy Policy — ${OWNER_NAME}`,
  description: `What ${OWNER_NAME}'s personal website collects, how long it keeps it, and what it does not collect: visitor stats are aggregates only, no IP addresses, no cookies; /ask questions are kept 90 days; the owner reads only his own YouTube channel reports.`,
  alternates: { canonical: "/en/privacy" },
});

const In = ({ href, children }: { href: Route; children: ReactNode }) => <InZh href={href} locale="en">{children}</InZh>;

const mail = (
  <a href={`mailto:${EMAIL}`} className={textLink}>
    {EMAIL}
  </a>
);

const sections: PolicySection[] = [
  {
    id: "who",
    zh: "誰在管這個網站",
    en: "Who runs this site",
    body: (
      <p>
        This is the personal website of {OWNER_NAME}, built and maintained by the owner alone. It runs on a computer in the owner’s own home and reaches the internet through Cloudflare.
        No company, advertiser or partner has access to visitor data from this site.
      </p>
    ),
  },
  {
    id: "stats",
    zh: "訪客統計",
    en: "Visitor statistics",
    body: (
      <>
        <p>
          When your browser actually runs this site’s code, it sends one “which page was viewed” message each time you change page. The server only adds it to a “category → count” table and does not keep individual records:
        </p>
        <BulletList
          items={[
            "Categories recorded: page path (without anything after ?), which site you came from (domain only), country (the country code determined by Cloudflare), phone / tablet / desktop, the broad type of browser and operating system, and the hour in Taiwan time.",
            "Not recorded: IP addresses, the full browser identification string (User-Agent), full URLs, cookies, or any identifier that could link two visits to the same person.",
            <>“New visitor” and “new browsing session” work like this: your browser keeps its own “has been here” flag and sends only yes or no (what each flag is: see <In href="/cookies">Cookies &amp; local storage</In>).</>,
            <>When you arrive with <Code>?ref=tag</Code> in the URL (links the owner uses when posting), that tag is recorded as the source and then removed from the address bar.</>,
            "The daily categories are kept for 120 days; running totals (for example total visits per country) are kept indefinitely.",
            "At most 20 counts per IP address within 10 minutes, to prevent inflating the numbers (this counter lives only in memory; see \u201cAbuse prevention\u201d below).",
          ]}
        />
        <p>
          The results are public on the <In href="/stats">visitor stats</In> page, as aggregate numbers only.
        </p>
      </>
    ),
  },
  {
    id: "server-logs",
    zh: "伺服器自動產生的紀錄",
    en: "Server logs",
    body: (
      <>
        <p>Whether or not any code runs, every request that reaches the server leaves the following. None of it stores IP addresses:</p>
        <BulletList
          items={[
            "Request log: time, method, URL (including anything after ?), response status, and how many milliseconds it took; no IP address or User-Agent. It is used to find the cause when the site errors. The file is rotated at 5 MB and only the previous one is kept, which at current traffic is roughly a few hours to a day.",
            "Unfiltered traffic: each page request is classified by User-Agent as browser, search engine, AI crawler or other bot; only counts and crawler names (for example Googlebot) are stored, and the daily numbers are kept for 120 days.",
            "Not-found URLs (404): only the path (without parameters) and a count, kept for 35 days; vulnerability scanners are counted in total only, with no paths recorded.",
            "Response speed: an hourly distribution of durations, with no URLs, kept for 90 days.",
            "Program errors: when the site code errors, the time, path (without parameters) and error message are recorded; no cookies, headers or IP addresses.",
          ]}
        />
        <p>
          <strong className="font-normal">Abuse prevention: </strong>
          Ask, search, post feedback, visitor stats and the AI-crawler checker use the connecting IP address to count requests over a short period (for example, at most a certain number per 10 minutes). This counter lives only in memory, is never written to a file, and is cleared when the server restarts.
        </p>
      </>
    ),
  },
  {
    id: "performance",
    zh: "網頁效能與技術回報",
    en: "Performance reports",
    body: (
      <BulletList
        items={[
          "Load speed (Web Vitals): your browser reports how fast this page appeared and how quickly it responded to input (the five values LCP, INP, CLS, FCP and TTFB), whether it was a phone or a computer, the page path, and whether this was a first load, an in-site navigation or a back-button return. Only the latest 200 entries per page per metric are kept, with no IP address or User-Agent. For LCP, INP and CLS the page element involved is also recorded (a layout position such as main>section>img, with no text content); only the latest 300 entries per metric are kept site-wide, used to find what slows down or shifts the layout.",
          "Home page 3D background: each tab reports once which version it actually used (for example WebGL); only a daily count is stored.",
          "Content Security Policy (CSP) reports: when the browser blocks an external resource that is not on the allow-list, it automatically reports which rule, the blocked domain and the page path; only counts are stored, with no IP address or full URL.",
        ]}
      />
    ),
  },
  {
    id: "usage",
    zh: "匿名使用數據",
    en: "Anonymous usage data",
    body: (
      <>
        <p>
          To learn which pages people read to the end, which buttons nobody presses and what breaks, your browser sends five kinds of &ldquo;how the site is used&rdquo; data once it is idle.
          <strong className="font-normal"> There is no identifier, no cookie and no localStorage; the server stores only daily totals, kept 90 days</strong>, so two events can never be linked to the same person.
        </p>
        <BulletList
          items={[
            "Scroll depth: for each page, how many times 25%, 50%, 75% and 100% was reached, each threshold at most once per visit. Pages that fit on one screen are not recorded.",
            "Interactions: only a handful of buttons the site has marked in advance (for example the favourite star in Tools, the dark-mode switch, post feedback, sorting and station picking on transport pages) are counted, as \u201cwhich page, which button, how many times\u201d. What you chose or typed is not recorded.",
            "Browser-side script errors: when the site's code fails in your browser, the page, the first 120 characters of the error message (anything after ? in a URL is removed first), the script file name and line number, and the browser family (Chrome / Safari / Firefox / other). At most 5 per tab; errors caused by browser extensions are ignored.",
            "Time on page: the time the page was visible, sent only as one of five ranges (under 10 s, 10–30 s, 30 s–2 min, 2–10 min, over 10 min), never exact seconds; background tabs do not count.",
            "Popular transport queries: the transport tools (high-speed rail, intercity bus and so on) count only the \u201cfrom station → to station\u201d pair you picked from the menu, once you stop changing it. Station names come only from the menu; what you type into the search box is not sent.",
          ]}
        />
        <BulletList
          items={[
            "Not collected: IP address, the full browser identification string (User-Agent), cookies, any account or random ID, exact timestamps, any text you type.",
            "The server only adds to \u201cpage or button → count\u201d; for errors it also keeps the time of the latest occurrence. Each kind has a daily cap on distinct entries, so junk requests cannot flood it.",
            "Events are sent with sendBeacon when you leave the page or after 20 have piled up; devices the owner has marked \u201cexclude me\u201d, and the admin area, send nothing.",
            "One IP can send at most 20 batches a minute; the rest are dropped (that counter lives in memory only, see \u201cServer logs\u201d).",
            "One file per day, deleted automatically after 90 days; only the owner can see the results in the admin area, used to improve the site, and shared with no third party.",
          ]}
        />
      </>
    ),
  },
  {
    id: "you-send",
    zh: "你主動送出的東西",
    en: "What you choose to send",
    body: (
      <>
        <p>
          <strong className="font-normal">Questions to Ask (<In href="/ask">/ask</In>)</strong>: answered by a local AI running on the owner’s computer,
          <strong className="font-normal"> not sent to any cloud AI service</strong>. What is recorded: time, the question, the answer (truncated), the sources listed, how long it took, which question in the conversation it was, and whether the answer finished.
          Email addresses, phone numbers and long strings that look like keys are masked before storing. No IP address, User-Agent or account is recorded. Entries are kept for 90 days, at most 2,000, visible only to the owner, and used to see what people want to know and which questions are answered poorly; they are not used to train models.
          Please do not enter private personal information there.
        </p>
        <p>
          <strong className="font-normal">“Was this helpful?” at the end of posts</strong>: only counts of “which post, yes or no, the reason if no (one of three), which day” are recorded, not who pressed it, kept for 365 days.
          Your browser remembers that you have answered for this post, so it does not ask again.
        </p>
        <p>
          <strong className="font-normal">Search</strong> (Ctrl+K quick jump, the post search box on the notes page, and “Did you mean” on the 404 page): each character you type is sent to the server right away so it can match posts (words typed halfway are sent too; a list of post titles is also downloaded so your browser can match titles first), and search terms are not stored separately, but like any other request the URL briefly appears in the request log above. Results for common search terms (post titles and excerpts only, with no personal data and no record of who searched) are cached on Cloudflare’s edge servers for up to a day, so the next person searching the same words gets them from there.
        </p>
        <p>
          <strong className="font-normal"><In href="/tools">Tools</In> (in Chinese)</strong>: most calculate in your browser, and what you type is not sent (for example the flight-log poster, the CSP explainer, the User-Agent parser).
          The few that need the server — the AI-crawler checker (the server reads the other site’s robots.txt for you) and the METAR translator’s “load latest” report — do not record who looked up what; only the URL briefly appears in the request log.
        </p>
      </>
    ),
  },
  {
    id: "presence",
    zh: "「現在幾個人在看」與外部連結",
    en: "Online count & outbound links",
    body: (
      <BulletList
        items={[
          "Current online count: each tab reports “still here” every 30 seconds using a random code generated temporarily in the tab (gone when the tab is closed). The server keeps it only in memory, stops counting it after 70 seconds without a report, writes nothing to a file and stores no IP address.".replace("“", "\u201c").replace("”", "\u201d"),
          <>
            Outbound links: some links to other sites pass through <Code>/go/name</Code> first and are then redirected; only “which name, which day, how many times” is recorded, kept for 120 days; no IP address, no record of which page you clicked from, no cookies.
            It only redirects to URLs listed in advance, and cannot be used to redirect to an arbitrary site.
          </>,
          <>
            Site search (the <kbd>Ctrl</kbd>+<kbd>K</kbd> quick jump): about 1.5 seconds after you stop typing, one anonymous entry is recorded: the search words, whether anything matched, and which page you opened afterwards. They are summed up per day as counts, kept for 90 days and visible only to the site owner in the admin area, to learn what visitors look for and what the site is missing.
            No IP address, no cookies, no timestamps and no record of who searched; words typed halfway are not recorded (only the word you paused on for 1.5 seconds is); anything that looks like an email address, a URL or a long number is dropped and never stored.
          </>,
        ]}
      />
    ),
  },
  {
    id: "affiliate",
    zh: "聯盟連結",
    en: "Affiliate links",
    body: (
      <>
        <p>
          Some links on this site are affiliate links (currently Klook): if you follow one and buy on their site, the owner may earn a commission, <strong className="font-normal">at no change to your price</strong>.
        </p>
        <BulletList
          items={[
            "They appear only at the end of a few tool results (for example when the JR Pass calculator concludes a pass is worth it), next to a small “Affiliate link” label. They are left out when the result says it is not worth it, and pure-information tools such as currency exchange, consumption tax, rent and home-buying costs never carry them.",
            "They are ordinary links that open in a new tab with rel=\"sponsored nofollow noopener\"; this site loads no Klook script, image or tracking code, and passes none of your data to Klook.",
            "How many times a link is clicked counts only as an interaction in the “Anonymous usage data” above (which page, which link, how many times a day), with no way to tell who clicked. What Klook does with data after you arrive on its site is covered by Klook’s own privacy policy.",
          ]}
        />
      </>
    ),
  },
  {
    id: "third-parties",
    zh: "第三方服務",
    en: "Third parties",
    body: (
      <>
        <BulletList
          items={[
            <>
              <strong className="font-normal">Cloudflare</strong>: the site’s domain, encrypted connection, caching and protection all go through Cloudflare. It is a network provider and processes connection information (including IP addresses); the owner only gets daily aggregate numbers (unique visitors, page views, requests).
              See <Ext href="https://www.cloudflare.com/privacypolicy/">Cloudflare’s privacy policy</Ext> for details.
            </>,
            <>
              <strong className="font-normal">Cloudflare Web Analytics</strong>: Cloudflare adds a small analytics script to the page (<Code>static.<wbr />cloudflareinsights.<wbr />com</Code>) that reports page load speed and page views to Cloudflare. According to Cloudflare, this service uses no cookies and does no cross-site tracking.
            </>,
            "Cloudflare email protection: email addresses on the page are encoded by Cloudflare and decoded by a small script from the same domain, so crawlers cannot harvest them.",
            <>
              <strong className="font-normal">Spotify</strong>: “Now playing” on the home page is the server reading the owner’s own playback state from Spotify; the album cover image is loaded by your browser directly from Spotify’s image server (<Code>i.scdn.co</Code>), so Spotify receives an ordinary image request (including your IP address).
            </>,
            <>
              <strong className="font-normal">GitHub contribution graph</strong>: normally drawn by this site itself; when GitHub data cannot be fetched, your browser instead loads an image directly from <Code>ghchart.rshah.org</Code>.
            </>,
          ]}
        />
        <p>
          Fonts and libraries are served from this site itself, not from Google Fonts or any other CDN. Live data such as weather, exchange rates, airport flights, air quality and aircraft types is fetched by the server itself from public sources and carries no visitor data.
        </p>
        <p>
          This site has <strong className="font-normal">no</strong> advertising, tracking scripts such as Google Analytics or Facebook Pixel, social share buttons, embedded videos or comment system.
        </p>
      </>
    ),
  },
  {
    id: "youtube",
    zh: "站長的 YouTube 頻道資料",
    en: "YouTube",
    body: (
      <p>
        The owner publishes videos such as the weekly radar report on his own YouTube channel, and uses the YouTube Data API and YouTube Analytics API (read-only access) to read reports about
        <strong className="font-normal"> his own channel</strong> — views, watch time, traffic sources and so on — shown in the admin area that only the owner can see.
        This site does not read or store any data about visitors or other YouTube users, and does not provide these reports to third parties.
        The owner can revoke the authorization at any time under “Third-party access” in the Google Account settings. Use of YouTube services is also subject to the
        <Ext href="https://policies.google.com/privacy"> Google Privacy Policy</Ext>.
      </p>
    ),
  },
  {
    id: "admin",
    zh: "站長後台",
    en: "Admin area",
    body: (
      <p>
        Only the owner can enter <Code>/admin</Code>: from outside you must first pass Cloudflare’s sign-in page (Google account or email verification code), and the account you enter is handled by Cloudflare.
        The admin sign-in log records only the owner’s own sign-ins: the sign-in method, country, and broad device type (for example “Desktop · Windows · Chrome”), with no IP address or full User-Agent.
        Ordinary visitors are not recorded here; to see what the admin area looks like, take the <In href="/demo/admin">tour with sample data</In> (in Chinese).
      </p>
    ),
  },
  {
    id: "backup",
    zh: "備份",
    en: "Backups",
    body: (
      <p>
        The aggregate statistics and the owner’s admin data are backed up daily in two copies: one on another drive in the same computer (the latest 30 are kept), and one encrypted in the owner’s private cloud repository.
        Ask question logs, post feedback, outbound-link click counts and the server request log are <strong className="font-normal">not</strong> in the backup.
      </p>
    ),
  },
  {
    id: "choices",
    zh: "你可以怎麼做",
    en: "Your choices",
    body: (
      <>
        <BulletList
          items={[
            "To stay out of the statistics: turn off JavaScript, or use an extension that blocks analytics scripts. Most of the site still works; only interactive features (Ask, tools, live data) will not.",
            <>To clear the settings stored in your browser: clear the data for kbs0830.com in your browser’s site settings (what each item is: see <In href="/cookies">Cookies &amp; local storage</In>).</>,
            "The statistics are aggregates only; even the owner cannot find “which entry is you”, so there is no personal data to look up or delete.",
            "To have a question you asked in Ask deleted: email me the approximate time and content, and I will delete it when I find it.",
          ]}
        />
        <p>To see, correct or delete data about you, or if you have any question about this policy, email {mail}.</p>
        <p>
          This site is not directed at children, has no member accounts, and does not knowingly collect children’s personal data. If you are a parent and think your child left personal data in Ask, email {mail} and I will delete it once I find it.
        </p>
      </>
    ),
  },
  {
    id: "changes",
    zh: "這份聲明的變更",
    en: "Changes",
    body: (
      <p>
        When the site adds or changes a feature that collects data, this page is updated directly and the “Last updated” date above changes with it; every change can be seen (“Change history” above; the site’s source code is public).
      </p>
    ),
  },
];

export default function EnglishPrivacyPage() {
  return (
    <PolicyPage
      locale="en"
      href="/privacy"
      eyebrow="Privacy"
      title="Privacy Policy"
      intro="This is a personal website: it sells nothing, shows no ads and does not track you (apart from a few clearly labelled affiliate links at the end of some tool results; see “Affiliate links”). Every item below is written to match what the site's code actually does: what is collected, how long it is kept, and who can see it."
      updated="2026-12-13"
      summary={[
        "The site sets no cookies itself, and has no ads or cross-site tracking.",
        "A few tool results end with a clearly labelled affiliate link (Klook): if you buy through it the owner may earn a commission, at no change to your price.",
        "Visitor statistics store only \u201ccategory → count\u201d, never IP addresses or individual page-view records; scrolling, clicks, errors and time on page are the same kind of anonymous daily totals, kept 90 days.",
        "The only thing that keeps text you type is Ask questions (email addresses and phone numbers are masked first; kept 90 days).",
        "The site runs on the owner's own computer behind Cloudflare; Spotify cover art and Cloudflare Analytics are the third parties your browser connects to directly.",
      ]}
      sections={sections}
    />
  );
}
