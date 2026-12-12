import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import AboutSection from "@/features/home/components/AboutSection";
import FeaturedWorks from "@/features/about/components/FeaturedWorks";
import ContactBlock from "@/features/about/components/ContactBlock";
import type { Locale } from "@/shared/i18n/config";

// /about、/en/about（2026-12-07 首頁改版第二批 #4）：完整自介——照片、三句話、狀態卡、Spotify、雷達，加歷程／技能／開発活動／足跡四個分頁。
// 以前 /about 是 307 轉到首頁的 #about；首頁現在只放精簡版（AboutSection variant="home"），完整的在這一頁。
// 分頁用網址 hash 選（/about#skills、/about#footprint；Tabs 認 items 的 key：timeline／skills／activity／footprint）
export default function AboutView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      eyebrow="About"
      title={en ? "About" : "自己紹介 · 關於我"}
      intro={en ? "Who I am, what I'm learning, where I've been." : "我是誰、在學什麼、去過哪裡。"}
    >
      <AboutSection locale={locale} variant="full" />
      {/* 2026-12-13（麻糬 A1／A2）：分頁下面加精選作品、找我；證照連結仍在最下面 */}
      <FeaturedWorks locale={locale} />
      <ContactBlock locale={locale} />
      {/* 證照與獲獎（2026-12-11）：/credentials 只有中文版，這裡是它的站內入口（seo-audit 抓孤兒頁） */}
      {!en && (
        <p className="mt-12 text-sm font-light text-(--muted)">
          證照、獲獎與研習時數：
          <Link href="/credentials" className="inline-block py-3 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            證照與獲獎 →
          </Link>
        </p>
      )}
    </PageShell>
  );
}
