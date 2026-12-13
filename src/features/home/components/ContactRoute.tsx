"use client";

import { PlaneIcon } from "@/shared/ui/icons";
import { useTwoCityTimes } from "@/features/home/lib/two-city-times";
import { useLocale } from "@/shared/client/use-locale";
import { ui } from "@/shared/i18n/ui";

// 連絡先最底下的一條航線（TODO M16，2026-11-26）：● 高雄 HH:MM ─ ─ ✈ ─ ─ 福岡 HH:MM ●
// 接住全站的飛機主題，當頁尾前的收尾。虛線畫出來、小飛機從高雄滑到福岡都是 CSS 捲動動畫（globals.css .contact-route-*），
// 這個元件只負責兩地時刻（features/home/lib/two-city-times.ts）。減少動態效果、不支援的瀏覽器：直接顯示畫好的線、飛機停在終點
// 2026-12-14（八方討論共識 4／麻糬 H2）：lg 以上聯絡區改兩欄，這條放到右欄、放大成「城市＋大字時刻」兩端夾一條航線，上面一行小標。
// 只加 lg: 的 class，手機、平板一模一樣
const caption = { "zh-Hant": "高雄 ⇄ 福岡 · 時差 1 小時", en: "Kaohsiung ⇄ Fukuoka · 1 hour apart", ja: "高雄 ⇄ 福岡・時差 1 時間" } as const;

export default function ContactRoute() {
  const [kh, fk] = useTwoCityTimes();
  const locale = useLocale();
  const t = ui(locale);
  // 英文版用機場代號（2026-12-01）：Kaohsiung／Fukuoka 太長，320px 會撐出畫面 6px（overflow-320.spec 抓到）；代號本來就是全站的飛機主題
  const city = (code: string, name: string) => (locale === "en" ? <abbr title={name} className="no-underline">{code}</abbr> : name);
  const route = (big: boolean) => (
    <span aria-hidden className={`contact-route relative flex-1 h-4 flex items-center${big ? " self-end mb-3" : ""}`}>
      <span className="contact-route-line absolute inset-x-0 top-1/2 h-px" />
      <PlaneIcon size={16} className="contact-route-plane absolute top-0 left-0 text-(--accent)" />
    </span>
  );
  const bigTime = "text-(--text) text-[2.5rem] 3xl:text-[3rem] font-light leading-none tracking-normal";
  return (
    <div data-back-to-top-clear>
      {/* 手機、平板（lg 以下）：原本那一條，一模一樣 */}
      <div className="lg:hidden flex items-center gap-3 sm:gap-5 text-xs text-(--muted) font-mono tracking-[0.15em]">
        <span className="flex items-center gap-2 shrink-0">
          <span aria-hidden className="size-1.5 rounded-full bg-(--accent)" />
          {city("KHH", t.kaohsiung)} <time className="text-(--text)">{kh}</time>
        </span>
        {route(false)}
        <span className="flex items-center gap-2 shrink-0">
          {city("FUK", t.fukuoka)} <time className="text-(--text)">{fk}</time>
          <span aria-hidden className="size-1.5 rounded-full bg-(--accent)" />
        </span>
      </div>
      {/* lg 以上：右欄放大版 */}
      <div className="hidden lg:block border-t border-(--border) pt-6 3xl:pt-8 text-xs 3xl:text-sm text-(--muted) font-mono tracking-[0.15em]">
        <p className="mb-8 3xl:mb-10">{caption[locale]}</p>
        <div className="flex items-end gap-6 3xl:gap-8">
          <span className="flex flex-col items-start gap-3 shrink-0">
            <span className="flex items-center gap-2">
              <span aria-hidden className="size-1.5 rounded-full bg-(--accent)" />
              {city("KHH", t.kaohsiung)}
            </span>
            <time className={bigTime}>{kh}</time>
          </span>
          {route(true)}
          <span className="flex flex-col items-end gap-3 shrink-0">
            <span className="flex items-center gap-2">
              {city("FUK", t.fukuoka)}
              <span aria-hidden className="size-1.5 rounded-full bg-(--accent)" />
            </span>
            <time className={bigTime}>{fk}</time>
          </span>
        </div>
      </div>
    </div>
  );
}
