import type { Route } from "next";
import Link from "next/link";
import Reveal from "@/shared/ui/Reveal";
import SectionHeading from "@/shared/ui/SectionHeading";
import { projects } from "@/features/projects/lib/projects";
import { localeHref, type Locale } from "@/shared/i18n/config";

// /about 的精選作品（2026-12-13 A2，麻糬：關於頁本體沒有代表作）。站長選的三個：雷達站、選舉地圖、本站。
// 文字只用作品資料現有的描述第一句（不另寫）；Server Component，資料在 server 端算好。
// ⚠️ 雷達（fr24-receiver）不能露出位置：只取描述第一句（不含「高雄周邊地圖」那句），不放圖（封面圖由作品頁自己決定）
const FEATURED = ["fr24-receiver", "election-map", "kbs0830-web"] as const;

/** 描述的第一句（到第一個句號為止）；英文要「句號＋空白」才算句尾，避免切在「1090 MHz」這類小數點 */
function firstSentence(text: string, en: boolean) {
  const m = en ? /^.*?\.(?=\s|$)/.exec(text) : /^.*?。/.exec(text);
  return m ? m[0] : text;
}

export default function FeaturedWorks({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const items = FEATURED.flatMap((slug) => projects.filter((p) => p.slug === slug));
  if (items.length === 0) return null;
  return (
    <Reveal className="mt-12 md:mt-16">
      <section aria-labelledby="about-featured">
        <SectionHeading as="h2" en={en ? undefined : "Featured work"} className="mb-5">
          <span id="about-featured">{en ? "Featured work" : "精選作品"}</span>
        </SectionHeading>
        <ul className="grid gap-4 md:grid-cols-3">
          {items.map((p) => (
            <li key={p.slug} className="relative flex flex-col gap-2 rounded-sm border border-(--border) bg-(--surface) p-5 transition-colors hover:border-(--accent)">
              <p className="font-serif text-lg font-light text-(--text)">
                <Link
                  href={localeHref(locale, `/projects/${p.slug}` as Route)}
                  className="after:absolute after:inset-0 hover:text-(--accent) focus-visible:outline-offset-4"
                >
                  {en ? p.title : p.titleZh}
                </Link>
              </p>
              <p className="text-sm font-light leading-relaxed text-(--muted)">{firstSentence(en ? p.description : p.descriptionZh, en)}</p>
              <p aria-hidden className="mt-auto pt-2 text-xs font-mono text-(--accent)">{en ? "View project →" : "看作品 →"}</p>
            </li>
          ))}
        </ul>
      </section>
    </Reveal>
  );
}
