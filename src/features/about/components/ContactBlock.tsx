import Reveal from "@/shared/ui/Reveal";
import SectionHeading from "@/shared/ui/SectionHeading";
import { EMAIL, GITHUB_URL, INSTAGRAM_URL, LINKEDIN_URL } from "@/shared/site/site";
import type { Locale } from "@/shared/i18n/config";

// /about 的「找我」（2026-12-13 A1，麻糬：聯絡方式只在漢堡選單底部）。網址與信箱全部從 shared/site/site.ts 引用。
// 合作只放一句、不寫服務項目、價格、承諾（使用者 12/13）。Facebook 維持隱藏（e2e/privacy.spec.ts 會擋）。
const link = "inline-flex min-h-11 items-center text-sm font-light text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function ContactBlock({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <Reveal className="mt-12 md:mt-16">
      <section aria-labelledby="about-contact">
        <SectionHeading as="h2" en={en ? undefined : "Get in touch"} className="mb-3">
          <span id="about-contact">{en ? "Contact" : "找我"}</span>
        </SectionHeading>
        <p className="text-sm font-light text-(--muted)">{en ? "Collaboration and tech talk are welcome by email." : "合作與技術交流歡迎來信。"}</p>
        <ul className="mt-2 flex flex-wrap gap-x-8 gap-y-0">
          <li>
            <a href={`mailto:${EMAIL}`} className={link}>
              {EMAIL}
            </a>
          </li>
          {[
            { href: GITHUB_URL, name: "GitHub" },
            { href: LINKEDIN_URL, name: "LinkedIn" },
            { href: INSTAGRAM_URL, name: "Instagram" },
          ].map((s) => (
            <li key={s.name}>
              <a href={s.href} target="_blank" rel="noopener noreferrer" className={link}>
                {s.name} ↗
              </a>
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  );
}
