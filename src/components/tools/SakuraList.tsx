import Link from "next/link";
import type { Route } from "next";
import { localeHref, type Locale } from "@/lib/i18n/config";
import { airportLinks } from "@/lib/travel/city-guide";
import { bloomToFull, dayOfYear, fmtMD, SAKURA_FORECASTS, SAKURA_NORMALS, viewingWindow, type SakuraNormal } from "@/lib/travel/sakura";
import SortableList from "@/components/ui/SortableList";
import type { SortOption } from "@/components/ui/SortControl";
import { jpCity } from "@/lib/travel/weather-cities";

// 日本櫻花開花時間總覽（2026-12-02，流量第二輪③）：一城一列、手機優先（390px 不放寬表格）。
// 數字全部來自 lib/travel/sakura.ts（氣象廳平年值）；依開花平年由早到晚排。Server Component，沒有 JS。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const navItem = "inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors";
const label = "text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";

// 長條圖的時間軸：1/10 ～ 5/15（沖繩 1 月中旬到札幌 5 月初）
const AXIS_START = dayOfYear([1, 10]);
const AXIS_SPAN = dayOfYear([5, 15]) - AXIS_START;
const pct = (d: [number, number]) => `${(((dayOfYear(d) - AXIS_START) / AXIS_SPAN) * 100).toFixed(1)}%`;

const T = {
  "zh-Hant": {
    bloom: "開花 · Bloom",
    full: "滿開 · Full bloom",
    window: "建議安排",
    weather: (m: number) => `${m} 月天氣穿搭`,
    flight: "飛行時間",
    species: { someiyoshino: "染井吉野", hikan: "寒緋櫻（不是染井吉野）" },
    station: (s: string) => `氣象廳測站：${s}`,
    gap: (n: number) => `開花後約 ${n} 天滿開`,
    listLabel: "各城市櫻花開花與滿開平年值",
    months: ["1月", "2月", "3月", "4月", "5月"],
  },
  en: {
    bloom: "First bloom",
    full: "Full bloom",
    window: "Plan your trip for",
    weather: (m: number) => `${["", "", "", "March", "April"][m] || `Month ${m}`} weather & what to wear`,
    flight: "Flight time",
    species: { someiyoshino: "Somei-Yoshino", hikan: "Taiwan cherry (hikanzakura), not Somei-Yoshino" },
    station: (s: string) => `JMA station: ${s}`,
    gap: (n: number) => `Full bloom about ${n} days after first bloom`,
    listLabel: "Normal cherry blossom first-bloom and full-bloom dates by city",
    months: ["Jan", "Feb", "Mar", "Apr", "May"],
  },
  ja: {
    bloom: "開花",
    full: "満開",
    window: "おすすめの時期",
    weather: (m: number) => `${m}月の天気・服装`,
    flight: "フライト時間",
    species: { someiyoshino: "ソメイヨシノ", hikan: "ヒカンザクラ（ソメイヨシノではありません）" },
    station: (s: string) => `気象庁の観測地点：${s}`,
    gap: (n: number) => `開花から約${n}日で満開`,
    listLabel: "都市別 桜の開花・満開の平年日",
    months: ["1月", "2月", "3月", "4月", "5月"],
  },
} as const;

function cityName(n: SakuraNormal, locale: Locale) {
  const c = jpCity(n.id);
  return locale === "en" ? c.en : locale === "ja" ? c.ja : c.zh;
}

function Row({ n, locale }: { n: SakuraNormal; locale: Locale }) {
  const t = T[locale];
  const c = jpCity(n.id);
  const [w1, w2] = viewingWindow(n);
  const fmt = (d: [number, number]) => fmtMD(d, locale);
  // 3、4 月天氣頁：沖繩連到 1、2 月（花期在那時候）
  const months = n.id === "naha" ? [1, 2] : n.bloom[0] >= 5 ? [4, 5] : [3, 4];
  const airports = airportLinks(n.id, locale === "ja", locale === "en");
  const lang = locale === "ja" ? "ja" : undefined;
  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 lang={lang} className="font-serif text-2xl font-light text-(--text)">
          {cityName(n, locale)}
        </h3>
        <p className="text-xs font-light text-(--muted)">
          {t.species[n.species]}
          {locale !== "en" && ` · ${t.station(n.station)}`}
          {locale === "en" && ` · ${t.station(c.en)}`}
        </p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-4">
        <div>
          <dt className={label}>{t.bloom}</dt>
          <dd className="mt-1 text-2xl font-light tabular-nums text-(--text)">{fmt(n.bloom)}</dd>
        </div>
        <div>
          <dt className={label}>{t.full}</dt>
          <dd className="mt-1 text-2xl font-light tabular-nums text-(--accent)">{fmt(n.full)}</dd>
        </div>
      </dl>
      <div aria-hidden className="mt-3">
        <div className="relative h-1.5 rounded-full bg-(--surface)">
          <span className="absolute inset-y-0 rounded-full bg-(--accent)" style={{ left: pct(n.bloom), width: `calc(${pct(n.full)} - ${pct(n.bloom)})`, minWidth: "6px" }} />
        </div>
        <div className="mt-1 flex justify-between text-[10px] font-mono text-(--muted)">
          {t.months.map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      </div>
      <p className="mt-3 text-sm font-light text-(--text) leading-relaxed">
        {t.window}：<span className="tabular-nums">{fmt(w1)}</span> – <span className="tabular-nums">{fmt(w2)}</span>
        <span className="block text-xs text-(--muted)">{t.gap(bloomToFull(n))}</span>
      </p>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-0">
        {months.map((m) => (
          <li key={m}>
            <Link href={localeHref(locale, `/tools/${c.slug}/${m}` as Route)} className={navItem}>
              {locale === "en" ? `${c.en}: ${["Jan", "Feb", "Mar", "Apr", "May"][m - 1]} weather` : locale === "ja" ? `${c.ja}の${t.weather(m)}` : `${c.zh}${t.weather(m)}`}
            </Link>
          </li>
        ))}
        {airports.map((a) => (
          <li key={a.slug}>
            <Link href={localeHref(locale, `/tools/airport-distance/${a.slug}` as Route)} className={navItem}>
              {t.flight}：{a.label.replace(/多久$/, "")} {a.time}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

// 排序（2026-12-02，使用者要求所有排名清單都能切換方向）：預設開花由早到晚（南 → 北）
type SortKey = "bloom" | "full" | "window";
const SORT_OPTIONS: Record<Locale, SortOption<SortKey>[]> = {
  "zh-Hant": [
    { key: "bloom", label: "開花日", asc: "早 → 晚", desc: "晚 → 早" },
    { key: "full", label: "滿開日", asc: "早 → 晚", desc: "晚 → 早" },
    { key: "window", label: "開花到滿開天數", asc: "短 → 長", desc: "長 → 短" },
  ],
  en: [
    { key: "bloom", label: "First bloom", asc: "Earliest first", desc: "Latest first" },
    { key: "full", label: "Full bloom", asc: "Earliest first", desc: "Latest first" },
    { key: "window", label: "Days to full bloom", asc: "Shortest first", desc: "Longest first" },
  ],
  ja: [
    { key: "bloom", label: "開花日", asc: "早い順", desc: "遅い順" },
    { key: "full", label: "満開日", asc: "早い順", desc: "遅い順" },
    { key: "window", label: "開花から満開までの日数", asc: "短い順", desc: "長い順" },
  ],
};

/** 一城一列的總覽（預設依開花平年由早到晚，可切換欄位與方向） */
export default function SakuraList({ locale = "zh-Hant" }: { locale?: Locale }) {
  const rows = SAKURA_NORMALS.toSorted((a, b) => dayOfYear(a.bloom) - dayOfYear(b.bloom));
  const items = rows.map((n) => ({
    id: n.id,
    values: { bloom: dayOfYear(n.bloom), full: dayOfYear(n.full), window: dayOfYear(n.full) - dayOfYear(n.bloom) },
    node: <Row n={n} locale={locale} />,
  }));
  return (
    <section aria-label={T[locale].listLabel}>
      <SortableList locale={locale} options={SORT_OPTIONS[locale]} defaultSort={{ key: "bloom", dir: "asc" }} items={items} itemClassName="py-6" />
    </section>
  );
}

/** 官方預測連結（氣象廳不發布開花預測，預測由民間氣象公司發布） */
export function ForecastLinks({ locale = "zh-Hant" }: { locale?: Locale }) {
  const key = locale === "en" ? "en" : locale === "ja" ? "ja" : "zh";
  return (
    <ul className="mt-2 space-y-1">
      {SAKURA_FORECASTS.map((f) => (
        <li key={f.url}>
          <a href={f.url} target="_blank" rel="noopener noreferrer" lang={locale === "ja" ? "ja" : undefined} className={link}>
            {f[key]}
          </a>
        </li>
      ))}
    </ul>
  );
}
