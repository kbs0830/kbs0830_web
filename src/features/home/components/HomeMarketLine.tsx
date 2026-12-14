"use client";

import { useLastGood } from "@/features/home/lib/use-last-good";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import type { Locale } from "@/shared/i18n/config";
import type { MarketMood } from "@/features/home/lib/home-live";

// 手機首頁的「今日市場氣氛」一行字（2026-12-14，使用者：「手機版也可以放，但你就是不要太占版面之類的」）。
// 作品區後面、自介前面；不做成卡片、沒有圖，固定兩行高（資料晚到不推動下面，CLS 0）：
//   第 1 行（11px）：三個指數的漲跌%（小數一位；▲ 強調色、▼ 灰，不用紅綠）＋收盤日
//   第 2 行：AI（或依漲跌選的）一句話＋來源＋「非投資建議」（來源跟聲明一定看得到；一句話放不下就截斷，title 有全文）
// 360／390 三種語言量過：第 1 行最寬 ~290px（ja）不溢出；第 2 行 390 中文整句放得下，英日文長句會截掉幾個字
// 桌機（lg 以上）用 02 Live 裡那條（HomeMarket.tsx），這裡 lg:hidden。資料跟桌機同一份：/api/home-live?part=market
const T = {
  "zh-Hant": { names: { taiex: "台股", nikkei: "日經", nasdaq: "那斯達克" }, note: "非投資建議", label: "今日市場氣氛" },
  en: { names: { taiex: "TAIEX", nikkei: "Nikkei", nasdaq: "Nasdaq" }, note: "Not advice", label: "Market mood today" },
  ja: { names: { taiex: "台湾", nikkei: "日経", nasdaq: "ナスダック" }, note: "投資助言ではない", label: "今日のマーケット" },
} as const;

type Res = { at: number; market: MarketMood | null };
const isRes = (x: unknown): x is Res => typeof x === "object" && x !== null && typeof (x as Res).at === "number" && "market" in x;
const md = (iso: string) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

export default function HomeMarketLine({ locale }: { locale: Locale }) {
  const t = T[locale];
  const lang = locale === "en" ? "en" : locale === "ja" ? "ja" : "zh";
  const d = useLastGood(`/api/home-live?lang=${lang}&part=market`, `home-market-line:${lang}`, isRes);
  const m = d?.market;
  // 來源縮短（「Yahoo Finance」→「Yahoo」、「FRED (Nikkei)」→「FRED」）：第二行要留位置給那句話
  const sources = m ? [...new Set(m.indices.map((i) => i.source.replace(/ \(.*\)$/, "").replace(" Finance", "")))].join("·") : "";
  const [q1, q2] = locale === "en" ? ["“", "”"] : ["「", "」"];
  return (
    <div className={`lg:hidden ${HOME_WIDTH} mx-auto px-6 pb-10`}>
      <div data-home-market-line aria-label={t.label} role="group" className="h-[3.25rem] border-t border-(--border) pt-3 text-xs font-light leading-5 text-(--muted)">
        {m && (
          <>
            <p className="flex items-baseline gap-x-2 text-[0.6875rem] font-mono tabular-nums whitespace-nowrap">
              {m.indices.map((i) => {
                const up = i.changePct >= 0;
                return (
                  <span key={i.id} data-market-index={i.id}>
                    <span className="font-sans">{t.names[i.id]}</span>
                    <span className={`ml-0.5 ${up ? "text-(--accent)" : "text-(--muted)"}`}>
                      {up ? "▲" : "▼"}
                      {Math.abs(i.changePct).toFixed(1)}%
                    </span>
                  </span>
                );
              })}
              <span className="ml-auto shrink-0">{[...new Set(m.indices.map((i) => md(i.date)))].join("/")}</span>
            </p>
            <p className="flex items-baseline gap-2">
              <span className="min-w-0 truncate text-(--text)" title={m.mood}>
                {q1}
                {m.mood}
                {q2}
              </span>
              <span className="shrink-0 ml-auto text-[0.6875rem]">
                {sources} · {t.note}
              </span>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
