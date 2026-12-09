import Link from "next/link";
import type { Route } from "next";
import type { Locale } from "@/shared/i18n/config";
import { nextSteps } from "@/shared/registry/next-steps";

// 工具頁頁尾的第一列「接著用」（2026-12-07）：最多 2 個文字連結，跟標題同一行（放不下才換行），沒有膠囊框、不是大卡片。
// 一個頁尾區塊（ToolFaq 帶出：接著用 → 常見問答 → 同類工具 → 出處）的第一格；資料是 shared/registry/next-steps.ts 的情境鏈。
// 「為什麼接著看」那句放在 title（滑過去看得到）跟給螢幕閱讀器的 aria-description，畫面上只留名稱，頁尾才不會又變成一大塊。
// Server Component、沒有彈窗或倒數；每個連結有 data-track（ns:目標），一週後從匿名事件量點擊。連結視覺上只是底線文字，觸控高度仍撐到 44px（min-h-11）。
// 外層的上緣留白與橫線由 ToolFaq 的容器給（接著用→常見問答→出處是同一區），這裡不自己加 mt-*。
const TITLE = { "zh-Hant": "接著用", en: "Next up", ja: "つぎに使う" } as const;

export default function NextSteps({ href, locale = "zh-Hant" }: { href: string; locale?: Locale }) {
  const steps = nextSteps(href, locale).slice(0, 2);
  if (steps.length === 0) return null;
  const to = (h: string) => (locale === "ja" ? `/ja${h}` : locale === "en" ? `/en${h}` : h) as string as Route;
  return (
    <nav aria-label={TITLE[locale]} data-tool-footer className="flex flex-wrap items-baseline gap-x-3 print:hidden">
      <p className="text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono">{TITLE[locale]}</p>
      <ul className="flex flex-wrap items-baseline gap-x-4">
        {steps.map((st) => (
          <li key={st.href}>
            <Link
              href={to(st.href)}
              title={st.why}
              aria-description={st.why}
              data-track={`ns:${st.href.split("/").at(-1)}`}
              className="inline-flex min-h-11 items-center text-[15px] sm:text-sm font-light text-(--text) underline underline-offset-4 decoration-(--border) hover:text-(--accent) hover:decoration-(--accent) transition-colors"
            >
              {st.title} →
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
