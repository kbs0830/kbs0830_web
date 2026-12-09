import type { Metadata } from "next";
import type { ReactNode } from "react";
import type { Route } from "next";
import { withShare } from "@/shared/site/share-meta";
import PolicyPage, { Code, Ext, In as InZh, textLink, type PolicySection } from "@/features/policies/components/PolicyPage";
import BulletList from "@/shared/ui/BulletList";
import { EMAIL, OWNER_NAME, REPO_URL } from "@/shared/site/site";

// 英文版授權與版權（2026-12-02），跟 (zh)/license/page.tsx 一節對一節。授權範圍（保留所有權利、PolyForm Noncommercial）是使用者決定的，翻譯不能改變意思。
export const metadata: Metadata = withShare({
  title: `License & Copyright — ${OWNER_NAME}`,
  description: `Whether you may reuse the articles, photos and code of ${OWNER_NAME}'s personal website and how to quote them, plus the licenses and sources of the fonts, libraries and public data the site uses.`,
  alternates: { canonical: "/en/license" },
});

const In = ({ href, children }: { href: Route; children: ReactNode }) => <InZh href={href} locale="en">{children}</InZh>;

const sections: PolicySection[] = [
  {
    id: "content",
    zh: "文章、照片與內容",
    en: "Articles & photos",
    body: (
      <>
        <p>
          The copyright of this site’s articles, photos, project descriptions and layout design belongs to {OWNER_NAME} (© 2026). All rights reserved.
        </p>
        <BulletList
          items={[
            "Quoting is welcome: quote a short passage and link to the original; no need to ask first.",
            "Reposting a whole article, translating it, compiling it into a collection, or commercial use: please email to ask first.",
            "Please do not use the owner\u2019s name, photos or avatar to represent other people or other services.",
          ]}
        />
      </>
    ),
  },
  {
    id: "code",
    zh: "程式碼",
    en: "Code",
    body: (
      <>
        <BulletList
          items={[
            <>
              <strong className="font-normal">Code snippets in posts</strong> (commands, config files, sample programs): you may freely copy, modify and use them in your own projects, including commercial use, without attribution (though I would be happy if you link back).
            </>,
            <>
              <strong className="font-normal">This site’s source code</strong> is public on <Ext href={REPO_URL}>GitHub</Ext>, licensed under{" "}
              <Ext href="https://polyformproject.org/licenses/noncommercial/1.0.0">PolyForm Noncommercial 1.0.0</Ext> (the full terms are in the repo’s{" "}
              <Ext href={`${REPO_URL}/blob/main/LICENSE.md`}>LICENSE.md</Ext>).
            </>,
          ]}
        />
        <p>What PolyForm Noncommercial means:</p>
        <BulletList
          items={[
            "Allowed: personal learning, research, experiments and hobby projects, anything not meant to make money; use by schools, non-profit organizations, public research institutions and government agencies is also allowed. Within that scope you may freely use, modify and share it.",
            <>
              When sharing (including modified versions): include the license terms or their URL, and the line beginning with <Code>Required Notice:</Code> in LICENSE.md.
            </>,
            "Commercial use (company products, client work, selling it): not covered by the license; please email first, and a separate license can be discussed.",
            "It is not an OSI-approved \u201copen source license\u201d; it is closer to \u201csource available, free for noncommercial use\u201d.",
          ]}
        />
        <p>Not covered by this license:</p>
        <BulletList
          items={[
            "Articles, photos, project descriptions, résumé, name and avatar: all rights reserved, as in the previous section.",
            "Other people\u2019s material in the repo: the fonts (SIL OFL 1.1), ONNX Runtime Web (MIT), the YOLOX model used for the demo on a project page (Apache-2.0), and the public data for the election map and airports, each under its own license and source terms.",
          ]}
        />
      </>
    ),
  },
  {
    id: "fonts-libs",
    zh: "字型與程式庫",
    en: "Fonts & libraries",
    body: (
      <>
        <p>This site stands on the shoulders of many open-source projects:</p>
        <BulletList
          items={[
            "Fonts: Noto Serif JP (headings), Geist and Geist Mono (body text, code), all under the SIL Open Font License 1.1; the Chinese text on share cards uses Noto Serif TC (also SIL OFL 1.1).",
            "Frameworks: Next.js and React (MIT).",
            "3D: three.js, React Three Fiber and Drei (MIT).",
            "Styling: Tailwind CSS (MIT).",
            "Posts: next-mdx-remote (MPL-2.0), remark-gfm and gray-matter (MIT); diagrams use Mermaid (MIT).",
            "In-browser image recognition (the demo on a project page): ONNX Runtime Web (MIT).",
          ]}
        />
      </>
    ),
  },
  {
    id: "data",
    zh: "資料來源",
    en: "Data sources",
    body: (
      <>
        <BulletList
          items={[
            <>Weather and air quality: <Ext href="https://open-meteo.com/">Open-Meteo</Ext> (CC BY 4.0); the air quality index is converted using Taiwan’s Ministry of Environment AQI formula.</>,
            <>Airport weather reports (METAR): the US NOAA Aviation Weather Center, <Ext href="https://aviationweather.gov/">aviationweather.gov</Ext>.</>,
            "Yen exchange rates: the public rates published by banks (Bank of Taiwan, E.SUN Bank and others); trends come from Yahoo Finance.",
            "Airport flights: the live flight information published by Kaohsiung International Airport and Fukuoka Airport.",
            <>Airport coordinates: <Ext href="https://ourairports.com/">OurAirports</Ext> (public domain).</>,
            <>Aircraft received by the radar: the ADS-B receiver the owner built himself; aircraft type lookup uses <Ext href="https://www.adsbdb.com/">adsbdb</Ext>.</>,
            "GitHub contribution graph: the public profile data from GitHub.",
            "\u201cNow playing\u201d: Spotify; the copyright of album covers belongs to the record labels and artists.",
            <>Live stream (<Code>/radar/live</Code>) background music: tracks from the YouTube Audio Library that are marked as not requiring attribution; the title and artist of the track playing are still shown at the bottom left of the stream.</>,
          ]}
        />
        <p>The accuracy of this data is the responsibility of each source; for what to keep in mind when using it, see the <In href="/terms">Terms of Use</In>.</p>
      </>
    ),
  },
  {
    id: "trademarks",
    zh: "商標",
    en: "Trademarks",
    body: (
      <p>
        The products, services, company names and logos mentioned in posts belong to their respective owners. They are mentioned only to explain what they are for, and do not imply partnership or endorsement.
      </p>
    ),
  },
  {
    id: "contact",
    zh: "詢問",
    en: "Contact",
    body: (
      <p>
        For reposting, licensing, or if you find the site uses your work without clear credit, email{" "}
        <a href={`mailto:${EMAIL}`} className={textLink}>
          {EMAIL}
        </a>
        .
      </p>
    ),
  },
];

export default function EnglishLicensePage() {
  return (
    <PolicyPage
      locale="en"
      href="/license"
      eyebrow="License"
      title="License & Copyright"
      intro="Whether you may use the articles and photos, what you can do with the code, and the fonts, libraries and public data this site uses."
      updated="2026-12-02"
      summary={[
        "Quoting a short passage with a link: no need to ask. Reposting a whole article or commercial use: email first.",
        "Code snippets in posts: free to use, including commercially.",
        "The site\u2019s source code: free to use and modify for noncommercial purposes (PolyForm Noncommercial); email first for commercial use.",
      ]}
      sections={sections}
    />
  );
}
