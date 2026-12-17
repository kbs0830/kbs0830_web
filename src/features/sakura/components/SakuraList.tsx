import Link from "next/link";
import type { Route } from "next";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { airportLinks } from "@/features/japan-weather/lib/city-guide";
import { bloomToFull, dayOfYear, fmtMD, jmcBloom, JMC_2027_1, SAKURA_FORECASTS, SAKURA_NORMALS, viewingWindow, type SakuraNormal } from "@/features/sakura/lib/sakura";
import Em from "@/shared/ui/Em";
import SortableList from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import { jpCity } from "@/shared/registry/weather-cities";

// 日本櫻花開花時間總覽（2026-12-02，流量第二輪③）：一城一列、手機優先（390px 不放寬表格）。
// 數字全部來自 features/sakura/lib/sakura.ts（氣象廳平年值）；依開花平年由早到晚排。Server Component，沒有 JS。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
// 可點的就要看得出來（2026-12-13 模式 3）：原本淡灰字、只有 hover 才變色，手機上看不出是連結
const navItem = "inline-block py-1.5 text-sm font-light text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) transition-colors";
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
  // 2026-12-12：中文頁的觀測地點叫「那霸」（日期檢查下拉、氣象廳測站同名），不再一處「沖繩」一處「那霸」；品種寫在標題（見 headingName）
  return locale === "en" ? c.en : locale === "ja" ? c.ja : n.id === "naha" ? "那霸" : c.zh;
}
/** 一城一列的標題：中文頁那霸寫成「那霸（寒緋櫻）」，跟日期檢查下拉同名 */
const headingName = (n: SakuraNormal, locale: Locale) => (locale === "zh-Hant" && n.species === "hikan" ? `${cityName(n, locale)}（寒緋櫻）` : cityName(n, locale));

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
        <h3 id={`sakura-${n.id}`} lang={lang} className="scroll-mt-24 font-serif text-2xl font-light text-(--text)">
          {headingName(n, locale)}
        </h3>
        <p className="text-xs font-light text-(--muted)">
          {t.species[n.species]}
          {locale !== "en" && ` · ${t.station(n.station)}`}
          {locale === "en" && ` · ${t.station(c.en)}`}
        </p>
      </div>
      {locale === "zh-Hant" && jmcBloom(n.id) && (
        <p className="mt-2 text-sm font-light text-(--text)" data-testid="sakura-jmc-row">
          <span className="tabular-nums">{fmt(jmcBloom(n.id)!.date)}</span> 預測開花
          <span className="text-(--muted)"> · JMC 第 1 回預測（12/17），比平年早 {-jmcBloom(n.id)!.diff} 天；下面是平年值，對照用</span>
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-4">
        <div>
          <dt className={label}>{t.bloom}{locale === "zh-Hant" ? " · 平年" : ""}</dt>
          <dd className="mt-1 text-2xl font-light tabular-nums text-(--text)">{fmt(n.bloom)}</dd>
        </div>
        <div>
          <dt className={label}>{t.full}{locale === "zh-Hant" ? " · 平年" : ""}</dt>
          <dd className="mt-1 text-2xl font-light tabular-nums text-(--text)">{fmt(n.full)}</dd>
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

// 結論句裡的城市名：不可點，用 <Em>（2026-12-13 模式 3：原本 accent 字看起來像連結）
const B = Em;

/** 一句結論（2026-12-03，UX 健檢包 C；2026-12-10 結論先行包：從列表裡拉出來放在頁面最上面，第一屏就看得到）：從平年值資料算，沒有寫死的日期。
 *  資料是氣象廳平年值（過去 30 年平均），不是 2027 年的預測——文字裡照實寫「平年」。
 *  頁面把它放在標題下面（中文頁前面再加「今天」那句，見 SakuraToday）。 */
export function SakuraLead({ locale = "zh-Hant", className = "mb-8", skipFukuoka = false }: { locale?: Locale; className?: string; /** 上面已經有「今天福岡」那句（日期重複）時不再寫福岡 */ skipFukuoka?: boolean }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const rows = SAKURA_NORMALS.toSorted((a, b) => dayOfYear(a.bloom) - dayOfYear(b.bloom));
  const earliest = rows[0];
  const firstSomei = rows.find((n) => n.species === "someiyoshino")!;
  const fuk = skipFukuoka ? undefined : SAKURA_NORMALS.find((n) => n.id === "fk");
  const [fw1, fw2] = fuk ? viewingWindow(fuk) : ([[0, 0], [0, 0]] as [[number, number], [number, number]]);
  const fmt = (d: [number, number]) => fmtMD(d, locale);
  return (
    <div className={className}>
      <p className="border-l-2 border-(--accent) pl-4 text-lg font-light leading-relaxed text-(--text) sm:pl-6 sm:text-xl">
        {ja ? (
          <>
            平年では、最初に咲くのは <B>{cityName(earliest, locale)}</B>（ヒカンザクラ、{fmt(earliest.bloom)}）。ソメイヨシノは <B>{cityName(firstSomei, locale)}</B> が {fmt(firstSomei.bloom)} 開花でいちばん早く、
            {fuk && <>福岡は {fmt(fuk.bloom)} 開花・{fmt(fuk.full)} 満開、おすすめは {fmt(fw1)}〜{fmt(fw2)}。</>}
          </>
        ) : en ? (
          <>
            In a normal year the earliest bloom is in <B>{cityName(earliest, locale)}</B> (Taiwan cherry, {fmt(earliest.bloom)}). For Somei-Yoshino, <B>{cityName(firstSomei, locale)}</B> is first, opening around {fmt(firstSomei.bloom)}.
            {fuk && <> Fukuoka normally blooms {fmt(fuk.bloom)}, full bloom {fmt(fuk.full)}; plan for {fmt(fw1)} – {fmt(fw2)}.</>}
          </>
        ) : (
          <>
            平年最早開的是 <B>{cityName(earliest, locale)}</B>（寒緋櫻，{fmt(earliest.bloom)}）；染井吉野最早是 <B>{cityName(firstSomei, locale)}</B>，約 {fmt(firstSomei.bloom)} 開花。
            {fuk && <>福岡平年 {fmt(fuk.bloom)} 開花、{fmt(fuk.full)} 滿開，建議 {fmt(fw1)}～{fmt(fw2)} 去。</>}
          </>
        )}
      </p>
      <p className="mt-1 pl-4 text-xs font-light text-(--muted) sm:pl-6">
        {ja ? "気象庁の平年値（1991〜2020年平均）で、2027年の予想ではありません。" : en ? "JMA normal dates (1991–2020 average), not a 2027 forecast." : "氣象廳平年值（1991～2020 年平均），不是 2027 年的預測。"}
      </p>
    </div>
  );
}

/** 全日本一條時間軸（2026-12-03，UX 健檢包 C） */
function SakuraTimeline({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const rows = SAKURA_NORMALS.toSorted((a, b) => dayOfYear(a.bloom) - dayOfYear(b.bloom));
  const fmt = (d: [number, number]) => fmtMD(d, locale);
  const ticks: [number, number][] = [[2, 1], [3, 1], [4, 1], [5, 1]];
  const tickName = (d: [number, number]) => T[locale].months[d[0] - 1];
  return (
    <div className="mb-10">
      <figure>
        <figcaption className={label}>{ja ? "全国の開花〜満開（平年）" : en ? "Bloom to full bloom, all cities (normal year)" : "全日本一條時間軸 · 開花到滿開"}</figcaption>
        <div className="mt-3">
          <div className="relative ml-20 h-5 sm:ml-28" aria-hidden>
            {ticks.map((d) => (
              <span key={d[0]} className="absolute -translate-x-1/2 font-mono text-xs text-(--muted)" style={{ left: pct(d) }}>
                {tickName(d)}
              </span>
            ))}
          </div>
          <ul className="space-y-1">
            {rows.map((n) => (
              <li key={n.id}>
                <a href={`#sakura-${n.id}`} className="flex min-h-11 items-center gap-2 rounded-sm text-sm transition-colors hover:bg-(--surface) focus-visible:bg-(--surface)">
                  <span lang={ja ? "ja" : undefined} className="w-18 shrink-0 text-(--text) sm:w-26">{cityName(n, locale)}</span>
                  <span className="relative h-2 flex-1 rounded-full bg-(--surface)" aria-hidden>
                    {ticks.map((d) => (
                      <span key={d[0]} className="absolute inset-y-0 w-px bg-(--border)" style={{ left: pct(d) }} />
                    ))}
                    <span className="absolute inset-y-0 rounded-full bg-(--accent)" style={{ left: pct(n.bloom), width: `calc(${pct(n.full)} - ${pct(n.bloom)})`, minWidth: "8px" }} />
                  </span>
                  <span className="w-26 shrink-0 text-right font-mono text-xs tabular-nums text-(--muted) sm:w-32">
                    {fmt(n.bloom)}–{fmt(n.full)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </figure>
    </div>
  );
}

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
      <SakuraTimeline locale={locale} />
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

/** 2027 第 1 回預測（JMC，2026-12-17）：放在第一屏。只列新聞稿核對得到的數字；沒預測的城市（福岡等）維持平年值並標明 */
export function Jmc2027Panel() {
  const fk = SAKURA_NORMALS.find((n) => n.id === "fk")!;
  const rows = (["tokyo", "nagoya", "sapporo"] as const).map((id) => ({ n: SAKURA_NORMALS.find((x) => x.id === id)!, f: JMC_2027_1.bloom[id] }));
  const fmt = (d: [number, number]) => fmtMD(d, "zh-Hant");
  return (
    <section className="mb-8 rounded-sm border border-(--border) p-4" aria-labelledby="sakura-forecast" data-testid="sakura-jmc">
      <h2 id="sakura-forecast" className="text-sm font-normal text-(--text)">2027 櫻花預測 · JMC 第 1 回（12/17 公布）</h2>
      <ul className="mt-3 grid gap-2 text-sm font-light text-(--text) sm:grid-cols-3">
        {rows.map(({ n, f }) => (
          <li key={n.id} className="rounded-sm bg-(--surface) px-3 py-2">
            <span className="block text-xs text-(--muted)">{cityName(n, "zh-Hant")}{n.id === "tokyo" ? "（全國最早）" : ""}</span>
            <span className="text-xl tabular-nums">{fmt(f.date)}</span> 開花
            <span className="block text-xs text-(--muted)">預測 · 平年 {fmt(n.bloom)}，早 {-f.diff} 天</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm font-light text-(--text) leading-relaxed text-pretty">
        福岡：新聞稿沒有單獨日期，九州整體是「{JMC_2027_1.kyushu}」，先看<strong className="font-normal">平年值 {fmt(fk.bloom)} 開花、{fmt(fk.full)} 滿開</strong>（不是預測）。滿開日這一回沒有公布。
      </p>
      <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed text-pretty">
        資料：{JMC_2027_1.issuer}第 1 回預測（{JMC_2027_1.issued}，
        <a href={JMC_2027_1.url} target="_blank" rel="noopener noreferrer" className={link}>PR TIMES 新聞稿</a>
        ）。預測會再更新，出發前再確認。其他機構的預測：
      </p>
      <ForecastLinks />
    </section>
  );
}
