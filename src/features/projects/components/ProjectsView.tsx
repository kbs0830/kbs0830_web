import PageShell from "@/shared/layout/PageShell";
import JsonLd from "@/shared/ui/JsonLd";
import PortfolioSection from "@/features/home/components/PortfolioSection";
import { listedProjects } from "@/features/projects/lib/projects";
import { SITE_URL } from "@/shared/site/site";
import type { Locale } from "@/shared/i18n/config";

// /projects、/en/projects（2026-12-07 首頁改版第二批 #3）：全部作品＋tag 篩選。
// 以前 /projects 是 307 轉到首頁的 #portfolio；首頁現在只放 4 件精選（PortfolioSection variant="featured"），完整的在這一頁。
// 卡片、篩選跟首頁原本的作品區同一份（PortfolioSection variant="all"）。技能 chip、作品頁 tag 的 ?tag= 也是連到這裡。
export default function ProjectsView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const base = en ? `${SITE_URL}/en` : SITE_URL;
  return (
    <PageShell
      locale={locale}
      eyebrow="Work"
      title={en ? "Projects" : "製作物 · Portfolio"}
      intro={en ? "Things I built on my own, and projects from class." : "自己做的作品，和課堂上的專題。"}
    >
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: en ? "Projects" : "製作物",
          url: `${base}/projects`,
          mainEntity: {
            "@type": "ItemList",
            itemListElement: listedProjects.map((p, i) => ({
              "@type": "ListItem",
              position: i + 1,
              url: `${base}/projects/${p.slug}`,
              name: en ? p.title : p.titleZh,
            })),
          },
        }}
      />
      <PortfolioSection locale={locale} variant="all" />
    </PageShell>
  );
}
