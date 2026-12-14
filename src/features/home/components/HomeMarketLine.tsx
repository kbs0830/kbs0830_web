"use client";

import { useLastGood } from "@/features/home/lib/use-last-good";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import type { Locale } from "@/shared/i18n/config";
import type { MarketMood } from "@/features/home/lib/home-live";

// 手機首頁的「今日市場氣氛」一句話（2026-12-14，使用者：「手機版也可以放，但你就是不要太占版面之類的」）。
// 作品區後面、自介前面；不做成卡片、沒有圖，固定兩行高（資料晚到不推動下面，CLS 0）：
//   第 1 行：「今日市場氣氛」＋聲明（非投資建議）；第 2 行：AI（或依漲跌選的）一句話（放不下就截斷，title 有全文）
// 同一天傍晚（使用者要股價放第一屏）：三個指數的數字搬到 Hero 的行情列（HeroMarketBar，手機桌機都有、即時價），這裡不再重複數字，只留那一句話；
// 也是 Hero 行情列在手機上點下去捲到的地方（id="market-line"）。桌機（lg 以上）用 02 Live 裡那條（HomeMarket.tsx），這裡 lg:hidden
const T = {
  "zh-Hant": { note: "非投資建議", label: "今日市場氣氛" },
  en: { note: "Not advice", label: "Market mood today" },
  ja: { note: "投資助言ではない", label: "今日のマーケット" },
} as const;

type Res = { at: number; market: MarketMood | null };
const isRes = (x: unknown): x is Res => typeof x === "object" && x !== null && typeof (x as Res).at === "number" && "market" in x;

export default function HomeMarketLine({ locale }: { locale: Locale }) {
  const t = T[locale];
  const lang = locale === "en" ? "en" : locale === "ja" ? "ja" : "zh";
  const d = useLastGood(`/api/home-live?lang=${lang}&part=market`, `home-market-line:${lang}`, isRes);
  const m = d?.market;
  const [q1, q2] = locale === "en" ? ["“", "”"] : ["「", "」"];
  return (
    <div id="market-line" className={`lg:hidden scroll-mt-20 ${HOME_WIDTH} mx-auto px-6 pb-10`}>
      <div data-home-market-line aria-label={t.label} role="group" className="h-[3.25rem] border-t border-(--border) pt-3 text-xs font-light leading-5 text-(--muted)">
        {m?.mood && (
          <>
            <p className="flex items-baseline justify-between gap-2 text-[0.6875rem]">
              <span>{t.label}</span>
              <span className="shrink-0">{t.note}</span>
            </p>
            <p className="truncate text-(--text)" title={m.mood}>
              {q1}
              {m.mood}
              {q2}
            </p>
          </>
        )}
      </div>
    </div>
  );
}
