import Link from "next/link";
import type { Route } from "next";
import PageShell from "@/shared/layout/PageShell";
import JsonLd from "@/shared/ui/JsonLd";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import { breadcrumbLd } from "@/shared/site/json-ld";
import { cityMonthInfo, climateSource, MONTHS } from "@/features/japan-weather/lib/fukuoka-climate";
import { HIGHLIGHT_NOTE, highlightsFor, JMA_BAIU, JMA_SAKURA, jmaNormalsUrl, stationEn } from "@/features/japan-weather/lib/city-guide";
import { HIGHLIGHT_NOTE_EN, highlightsEn, MONTH_EN, MONTH_SHORT_EN } from "@/features/japan-weather/lib/city-guide-en";
import { cityMonthInfoEn } from "@/features/japan-month/lib/climate-en";
import { clockText, daylightText, sunMethodText, sunMid, sunNote, type SunDay } from "@/features/japan-weather/lib/sun-text";
import SunStrip from "@/features/japan-weather/components/SunStrip";
import { toolPath } from "@/shared/registry/tool-en";
import { JP_WEATHER_CITIES, jpCity, type JpCityId } from "@/shared/registry/weather-cities";
import { CITY_JA, cityMonthInfoJa } from "@/features/japan-weather/lib/climate-ja";
import { localeHref, type Locale } from "@/shared/i18n/config";
import JaOutfitGuide from "@/features/japan-weather/components/JaOutfitGuide";
import { dayOfYear, fmtMD, SAKURA_NORMALS } from "@/features/sakura/lib/sakura";
import AnswerLayout from "@/features/japan-weather/components/route-weather/AnswerLayout";
import CityFlightCard from "@/features/japan-weather/components/route-weather/CityFlightCard";
import { AsideLinks, AsideSummary } from "@/features/japan-weather/components/route-weather/cards";

// 大阪、東京每月天氣與穿搭（流量待辦，2026-12-02）：/tools/osaka-weather/3、/tools/tokyo-weather/12，各 12 頁。
// 照福岡每月頁（app/(zh)/tools/fukuoka-weather/[month]/page.tsx）的做法：第一句就是答案，數字來自 climate-data.json（Open-Meteo 近 10 年平均，不是預報）。
// 2026-12-07：答案與數字下面接「從台灣飛過去多久」卡（MonthAside）；桌機 ≥1024px 雙欄、右側欄 sticky（AnswerLayout）。原本下方的 AirportLinks 併進這張卡。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const navItem = "inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors";
export const monthHref = (id: JpCityId, m: number, locale: Locale = "zh-Hant") => localeHref(locale, `/tools/${jpCity(id).slug}/${m}` as Route);

const monthBtn = "flex min-h-11 items-center justify-center rounded-sm border border-(--border) text-sm font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent)";

/** 12 個月的按鈕（2026-12-02 手機優先：每顆至少 44px 高、4 欄；目前這個月不是連結）。城市頁跟月份頁共用 */
export function MonthButtons({ id, locale = "zh-Hant", current }: { id: JpCityId; locale?: Locale; current?: number }) {
  const ja = locale === "ja";
  const label = (m: number) => (locale === "en" ? MONTH_SHORT_EN[m - 1] : ja ? `${m}月` : `${m} 月`);
  return (
    <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
      {MONTHS.map((m) => (
        <li key={m}>
          {m === current ? (
            <span aria-current="page" className={`${monthBtn} border-(--accent) bg-(--accent-light) text-(--accent)`}>
              {label(m)}
            </span>
          ) : (
            <Link href={monthHref(id, m, locale)} className={monthBtn}>
              {label(m)}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/** 櫻花季（平年開花到滿開後一週所在的月份）加上 3、4 月，一行連到櫻花總覽頁（2026-12-02，流量第二輪③）。其他月份什麼都不畫 */
export function SakuraLine({ id, month, locale = "zh-Hant" }: { id: JpCityId; month: number; locale?: Locale }) {
  const n = SAKURA_NORMALS.find((x) => x.id === id);
  if (!n) return null;
  const end = dayOfYear(n.full) + 7;
  const inSeason = month >= n.bloom[0] && dayOfYear([month, 1]) <= end;
  if (!inSeason && month !== 3 && month !== 4) return null; // 3、4 月每個城市都連（賞櫻的人最常查的月份），沖繩多連 1、2 月、札幌多連 5 月
  const en = locale === "en";
  const ja = locale === "ja";
  const c = jpCity(id);
  const href = localeHref(locale, "/tools/sakura");
  const b = fmtMD(n.bloom, locale);
  const f = fmtMD(n.full, locale);
  return (
    <p className="mb-10 text-sm font-light text-(--text) leading-relaxed text-pretty">
      {en ? `${c.en} cherry blossoms normally open on ${b} and peak on ${f}. ` : ja ? `${c.ja}の桜は、平年だと${b}に開花、${f}に満開です。` : `${c.zh}櫻花平年 ${b} 開花、${f} 滿開。`}
      <Link href={href} className={link}>
        {en ? "All 13 cities: cherry blossom dates →" : ja ? "13都市の桜の開花日はこちら →" : "13 個城市的櫻花開花時間 →"}
      </Link>
    </p>
  );
}

/** 「這個月的特色」：只寫每年固定的活動日期，花期、紅葉、梅雨寫「通常」（資料在 features/japan-weather/lib/city-guide.ts）。沒有資料的月份什麼都不畫 */
export function MonthHighlights({ id, month, locale = "zh-Hant" }: { id: JpCityId; month: number; locale?: Locale }) {
  const en = locale === "en";
  const list = en ? highlightsEn(id, month).map((t) => ({ zh: t, ja: t })) : highlightsFor(id, month);
  if (list.length === 0) return null;
  const ja = locale === "ja";
  return (
    <section className="mb-10" aria-labelledby="month-highlights">
      <h2 id="month-highlights" className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
        {en ? "Highlights this month" : ja ? "この月の見どころ" : "這個月的特色 · Highlights"}
      </h2>
      <ul className="space-y-1.5 text-[15px] font-light text-(--text) leading-relaxed">
        {list.map((x) => (
          <li key={x.zh}>・{ja ? x.ja : x.zh}</li>
        ))}
      </ul>
      <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
        {en ? HIGHLIGHT_NOTE_EN : ja ? HIGHLIGHT_NOTE.ja : HIGHLIGHT_NOTE.zh} {en ? "Sources: " : ja ? "出典：" : "出處："}
        <a href={JMA_SAKURA.url} target="_blank" rel="noopener noreferrer" className={link}>
          {en ? JMA_SAKURA.labelEn : JMA_SAKURA.label}
        </a>
        {en ? ", " : "、"}
        <a href={JMA_BAIU.url} target="_blank" rel="noopener noreferrer" className={link}>
          {en ? JMA_BAIU.labelEn : JMA_BAIU.label}
        </a>
        {en ? "." : "。"}
      </p>
    </section>
  );
}

/** 日出日落（月中）：一排三格＋從數字推出來的實用說法（「下午 4 點天就黑」「白天比高雄短」）。計算方式在頁面的 ToolNote */
export function MonthSun({ id, month, locale = "zh-Hant" }: { id: JpCityId; month: number; locale?: Locale }) {
  const sun = sunMid(id, month);
  const note = sunNote(id, month, locale);
  const en = locale === "en";
  const ja = locale === "ja";
  return (
    <section className="mb-10" aria-labelledby="month-sun">
      <h2 id="month-sun" className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
        {en ? `Sunrise & sunset · mid-${MONTH_SHORT_EN[month - 1]}` : ja ? `日の出・日の入り（${month}月中旬）` : `日出日落 · ${month} 月中旬`}
      </h2>
      <SunStrip sun={sun} locale={locale} />
      <p className="mt-2 text-xs font-light text-(--muted)">{en ? "Japan Standard Time, for the 15th of the month." : ja ? "日本標準時、月の15日の値です。" : "日本時間，取該月 15 日。"}</p>
      {note && <p className="mt-3 text-sm font-light text-(--text) leading-relaxed text-pretty">{note}</p>}
    </section>
  );
}

/** 「幾點天黑」的問答（zh／ja／en 各一題）：數字是算的，跟頁面上那排一樣 */
function sunFaq(id: JpCityId, month: number, locale: Locale): { q: string; a: string } {
  const sun: SunDay = sunMid(id, month);
  const c = jpCity(id);
  const note = sunNote(id, month, locale);
  if (locale === "en") return { q: `What time does the sun set in ${c.en} in ${MONTH_EN[month - 1]}?`, a: `In mid-${MONTH_EN[month - 1]} the sun rises at about ${clockText(sun.sunrise, "en")} and sets at about ${clockText(sun.sunset, "en")} (Japan Standard Time), giving roughly ${daylightText(sun.daylight, "en")} of daylight. ${note ?? ""}`.trim() };
  if (locale === "ja") return { q: `${c.ja}の${month}月は何時に暗くなる？`, a: `${month}月中旬の${c.ja}は、日の出が ${sun.sunrise} ごろ、日の入りが ${sun.sunset} ごろ（日本標準時）で、昼の長さは約${daylightText(sun.daylight, "ja")}です。${note ?? ""}`.trim() };
  return { q: `${c.zh} ${month} 月幾點天黑？`, a: `${c.zh} ${month} 月中旬日出約 ${sun.sunrise}、日落約 ${sun.sunset}（日本時間，比台灣快 1 小時），白天約 ${daylightText(sun.daylight, "zh-Hant")}。${note ?? ""}`.trim() };
}

/** 月份頁的側欄（手機在答案下面）：桌機才有的這個月重點、「從台灣飛過去多久」卡、桌機才有的其他城市同月份（附平均溫度）。
 *  中英日、福岡中文月份頁（app/(zh)/tools/fukuoka-weather/[month]）共用 */
export function MonthAside({ id, month, locale = "zh-Hant" }: { id: JpCityId; month: number; locale?: Locale }) {
  const ja = locale === "ja";
  const en = locale === "en";
  const i = cityMonthInfo(id, month)!;
  const tier = en ? cityMonthInfoEn(id, month)!.outfit.tier : ja ? cityMonthInfoJa(id, month)!.outfit.tier : i.outfit.tier;
  const { city: c, kaohsiung: k } = i;
  const others = JP_WEATHER_CITIES.filter((x) => x.id !== id);
  return (
    <>
      <AsideSummary
        label={en ? `${MONTH_SHORT_EN[month - 1]} in short` : ja ? `${month}月の要点` : `${month} 月重點 · Summary`}
        big={`${c.low}～${c.high}°C`}
        lines={
          en
            ? [`Pack for “${tier}”`, `Rain on about ${c.rainyDays} days`, `Kaohsiung: ${k.low}–${k.high}°C`]
            : ja
              ? [`服装の目安：${tier}`, `雨の日 約${c.rainyDays}日`]
              : [`建議穿：${tier}`, `下雨約 ${c.rainyDays} 天`, `高雄同月：${k.low}～${k.high}°C`]
        }
      />
      <CityFlightCard id={id} locale={locale} />
      <AsideLinks
        cols={2}
        title={en ? `${MONTH_EN[month - 1]}: other cities` : ja ? `${month}月・ほかの都市の気温` : `${month} 月其他城市幾度`}
        items={others.map((x) => {
          const o = cityMonthInfo(x.id, month)!.city;
          return { href: monthHref(x.id, month, locale), label: en ? x.en : ja ? CITY_JA[x.id] : x.zh, sub: `${Math.round(o.low)}～${Math.round(o.high)}°`, track: `side-month:${x.id}` };
        })}
      />
    </>
  );
}

/** 出發前順便看：日幣匯率、日本連假（2026-12-05，Search Console 排名第 2 頁的頁面要內部連結）。三個語言各連到同語言的頁面，都有對應頁 */
export function TripPrepLinks({ locale = "zh-Hant" }: { locale?: Locale }) {
  const ja = locale === "ja";
  const en = locale === "en";
  const list = en
    ? [
        { href: "/tools/jpy", label: "Yen to NT$: compare 5 banks today" },
        { href: "/tools/jp-holidays", label: "Japan long weekends: when is it least crowded?" },
      ]
    : ja
      ? [
          { href: "/tools/jpy", label: "台湾で日本円に両替：銀行5行のレート比較" },
          { href: "/tools/jp-holidays", label: "祝日・連休カレンダー" },
        ]
      : [
          { href: "/tools/jpy", label: "日幣換台幣：5 家銀行今日牌價" },
          { href: "/tools/jp-holidays", label: "日本連假：幾月去人比較少" },
        ];
  return (
    <nav aria-label={en ? "Before you go" : ja ? "出発前にチェック" : "出發前順便看"} className="mb-10">
      <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "Before you go · yen & holidays" : ja ? "出発前に・円相場と連休" : "出發前 · 匯率與連假"}</h2>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {list.map((a) => (
          <li key={a.href}>
            <Link href={localeHref(locale, a.href as Route)} className={navItem}>
              {a.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** 所有城市的同一個月份互相連結（福岡每月頁也用這個） */
export function SameMonthNav({ id, month, locale = "zh-Hant" }: { id: JpCityId; month: number; locale?: Locale }) {
  const others = JP_WEATHER_CITIES.filter((c) => c.id !== id);
  const ja = locale === "ja";
  const en = locale === "en";
  return (
    <nav aria-label={en ? "Same month in other cities" : ja ? "ほかの都市の同じ月" : "其他城市同月份"} className="mb-10">
      <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? `Other cities · ${MONTH_EN[month - 1]}` : ja ? `ほかの都市・${month}月` : `其他城市 · ${month} 月`}</h2>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {/* 英文版才有（2026-12-09）：泛指「weather in japan in june」的字落在單一城市頁，連到 9 城總覽 /en/tools/japan-month/<月>。中文、日文輸出不變 */}
        {en && (
          <li>
            <Link href={`/en/tools/japan-month/${month}` as Route} className={navItem}>
              All of Japan in {MONTH_EN[month - 1]} →
            </Link>
          </li>
        )}
        {others.map((c) => (
          <li key={c.id}>
            <Link href={monthHref(c.id, month, locale)} className={navItem}>
              {en ? `${c.en} in ${MONTH_EN[month - 1]}` : ja ? `${CITY_JA[c.id]}の${month}月の天気と服装` : `${c.zh} ${month} 月天氣與穿搭`}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function CityMonthPage({ id, month, locale = "zh-Hant" }: { id: JpCityId; month: number; locale?: Locale }) {
  if (locale === "ja") return <CityMonthPageJa id={id} month={month} />;
  if (locale === "en") return <CityMonthPageEn id={id} month={month} />;
  const city = jpCity(id);
  const i = cityMonthInfo(id, month)!;
  const c = i.city;
  const k = i.kaohsiung;
  const prev = month === 1 ? 12 : month - 1;
  const next = month === 12 ? 1 : month + 1;
  const base = `/tools/${city.slug}`;
  const src = climateSource(id);
  const jmaUrl = jmaNormalsUrl(id);
  const jmaCity = src.kind === "jma";

  return (
    <PageShell backHref={base as Route} backLabel={`返回${city.zh}現在天氣`} eyebrow={`Tools · ${city.en} ${month}月`} title={<>{city.zh} {month} 月天氣與穿搭</>}>
      <JsonLd
        data={breadcrumbLd([
          { name: "首頁", path: "" },
          { name: "小工具", path: "/tools" },
          { name: `${city.zh}天氣與穿著建議`, path: base },
          { name: `${city.zh} ${month} 月天氣與穿搭`, path: `${base}/${month}` },
        ])}
      />
      <AnswerLayout
        asideLabel="重點與相關"
        top={
          <>
      <p className="text-lg font-light text-(--text) leading-relaxed mb-10">{i.answer}</p>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-10">
        {[
          ["平均最高溫", `${c.high}°C`, `高雄 ${k.high}°C`],
          ["平均最低溫", `${c.low}°C`, `高雄 ${k.low}°C`],
          ["下雨的天數", `${c.rainyDays} 天`, "日降水 ≥ 1 mm"],
          ["建議", i.outfit.tier, "一般建議"],
        ].map(([term, value, sub]) => (
          <div key={term} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
            <dt className="text-[11px] text-(--muted) font-mono tracking-wide">
              {term}
              <span className="block mt-0.5">{sub}</span>
            </dt>
            <dd className="text-lg font-light text-(--text) mb-1">{value}</dd>
          </div>
        ))}
      </dl>
          </>
        }
        aside={<MonthAside id={id} month={month} locale="zh-Hant" />}
      >

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">穿什麼 · What to wear</h2>
        <ul className="space-y-1.5 text-[15px] font-light text-(--text) leading-relaxed">
          {i.outfit.items.map((x) => (
            <li key={x}>・{x}</li>
          ))}
        </ul>
        {i.rainNote && <p className="mt-4 text-sm font-light text-(--muted) leading-relaxed">{i.rainNote}</p>}
      </section>

      <MonthSun id={id} month={month} locale="zh-Hant" />

      <p className="text-sm font-light text-(--muted) leading-relaxed mb-10">
        {jmaCity ? `這是日本氣象廳 ${src.period[0]}～${src.period[1]} 年的月平均（平年值），不是預報。` : "這是近 10 年的月平均，不是預報。"}要出發了，看{" "}
        <Link href={base as Route} className={link}>
          {city.zh}現在幾度、接下來幾天的預報與穿搭
        </Link>
        。
      </p>

      <MonthHighlights id={id} month={month} />
      <SakuraLine id={id} month={month} />

      <TripPrepLinks />

      <nav aria-label="其他月份" className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{city.zh}其他月份</h2>
        <MonthButtons id={id} current={month} />
        <p className="mt-3 text-xs font-light text-(--muted)">
          <Link href={monthHref(id, prev)} className={`inline-block py-2 ${link}`}>← {prev} 月</Link>　<Link href={monthHref(id, next)} className={`inline-block py-2 ${link}`}>{next} 月 →</Link>
        </p>
      </nav>

      <SameMonthNav id={id} month={month} />

      <ToolFaq
        href={`${base}/${month}`}
        items={[
          { q: `${city.zh} ${month} 月會冷嗎？要穿什麼？`, a: `建議穿「${i.outfit.tier}」：${i.outfit.items.join("、")}。這是依歷史平均溫度給的一般建議。` },
          { q: `${city.zh} ${month} 月平均幾度？`, a: `${src.period[0]}～${src.period[1]} 年的月平均${jmaCity ? `（日本氣象廳平年值，${src.station}測站）` : ""}：${month} 月${city.zh}平均最高 ${c.high}°C、最低 ${c.low}°C；同一個月高雄平均最高 ${k.high}°C、最低 ${k.low}°C${jmaCity ? "（Open-Meteo 近 10 年平均）" : ""}。這是歷史平均，不是預報。`, ...(jmaUrl && { source: { label: `気象庁：平年値（${src.station}）`, url: jmaUrl } }) },
          { q: `${city.zh} ${month} 月常下雨嗎？`, a: `${month} 月${city.zh}平均約有 ${c.rainyDays} 天日降水量 ≥ 1 mm。${i.rainNote ?? ""}`.trim() },
          sunFaq(id, month, "zh-Hant"),
        ]}
      />
      <ToolNote>
        {jmaCity ? (
          <>
            <p>
              {city.zh}的平均最高溫、最低溫與雨天數來自日本氣象廳「平年值」（{src.period[0]}～{src.period[1]} 年的 30 年平均），測站是{src.station}
              {jmaUrl && (
                <>
                  （
                  <a href={jmaUrl} target="_blank" rel="noopener noreferrer" className={link}>
                    氣象廳「過去の気象データ検索」
                  </a>
                  ）
                </>
              )}
              ；雨天數是日降水量 1 mm 以上的天數，雪日數也是氣象廳的統計。數字由程式從氣象廳的表格轉出，不是手寫的。
            </p>
            <p>
              {id === "naha" ? "沖繩的數字是沖繩本島那霸測站，石垣、宮古等離島的氣溫與雨量會不同。" : "測站在市區，山區或郊外（例如滑雪場、近郊山上）會更冷。"}
              比較用的高雄數字是 Open-Meteo 近 10 年平均（來源不同，差一兩度屬正常）。穿著建議是照平均最高溫、最低溫分區間給的一般建議，每個人怕冷怕熱不同。
            </p>
          </>
        ) : (
          <>
            <p>
              溫度與雨天數來自 {src.label}，取 {src.period[0]}～{src.period[1]} 十年每天的最高、最低溫與降水量，再算每個月的平均。
              這是約 25 公里格點的再分析資料，跟氣象站的實測會差一兩度（大都市的最低溫尤其可能不一樣），所以寫的是「大約」，不是日本氣象廳的官方統計。
            </p>
            <p>穿著建議是照平均最高溫、最低溫分區間給的一般建議，每個人怕冷怕熱不同；梅雨、颱風的說明是{city.zh}一帶的一般氣候。這頁的數字都由程式從資料算出，不是手寫的。</p>
          </>
        )}
        <p>{sunMethodText("zh-Hant")}</p>
      </ToolNote>
      </AnswerLayout>
    </PageShell>
  );
}

// 日本語版（2026-12-02 日文版第一階段）：数字は中国語版と同じ cityMonthInfo()、文章は features/japan-weather/lib/climate-ja.ts
function CityMonthPageJa({ id, month }: { id: JpCityId; month: number }) {
  const city = jpCity(id);
  const name = CITY_JA[id];
  const i = cityMonthInfoJa(id, month)!;
  const c = i.city;
  const prev = month === 1 ? 12 : month - 1;
  const next = month === 12 ? 1 : month + 1;
  const base = `/ja/tools/${city.slug}` as Route;
  const mh = (m: number) => monthHref(id, m, "ja");
  const src = climateSource(id);
  const jmaUrl = jmaNormalsUrl(id);
  const jmaCity = src.kind === "jma";

  return (
    <PageShell locale="ja" backHref={base} backLabel={`${name}のいまの天気へ戻る`} eyebrow={`Tools · ${city.en} ${month}月`} title={<>{name}の{month}月の天気と服装</>}>
      <JsonLd
        data={breadcrumbLd([
          { name: "ホーム", path: "/ja" },
          { name: "旅行ツール", path: "/ja/tools" },
          { name: `${name}の天気と服装ガイド`, path: base },
          { name: `${name}の${month}月の天気と服装`, path: `${base}/${month}` },
        ])}
      />
      <AnswerLayout
        asideLabel="要点と関連ページ"
        top={
          <>
      <p className="text-lg font-light text-(--text) leading-relaxed mb-10">{i.answer}</p>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-10">
        {[
          ["平均最高気温", `${c.high}°C`, "月平均"],
          ["平均最低気温", `${c.low}°C`, "月平均"],
          ["雨の日", `${c.rainyDays} 日`, "日降水量 1 mm 以上"],
          ["おすすめ", i.outfit.tier, "一般的な目安"],
        ].map(([term, value, sub]) => (
          <div key={term} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
            <dt className="text-[11px] text-(--muted) font-mono tracking-wide">
              {term}
              <span className="block mt-0.5">{sub}</span>
            </dt>
            <dd className="text-lg font-light text-(--text) mb-1">{value}</dd>
          </div>
        ))}
      </dl>
          </>
        }
        aside={<MonthAside id={id} month={month} locale="ja" />}
      >

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">何を着る？</h2>
        <ul className="space-y-1.5 text-[15px] font-light text-(--text) leading-relaxed">
          {i.outfit.items.map((x) => (
            <li key={x}>・{x}</li>
          ))}
        </ul>
        {i.rainNote && <p className="mt-4 text-sm font-light text-(--muted) leading-relaxed">{i.rainNote}</p>}
      </section>

      {/* 気温別の服装・衣替え（2026-12-12、日本語クエリ「N度 服装」「衣替え」）：この月の平均最高気温の区間を強調 */}
      <div className="mb-10 -mt-4">
        <JaOutfitGuide id={id} temp={c.high} tempLabel="平均最高" month={month} />
      </div>

      <MonthSun id={id} month={month} locale="ja" />

      <p className="text-sm font-light text-(--muted) leading-relaxed mb-10">
        {jmaCity ? `これは気象庁の平年値（${src.period[0]}〜${src.period[1]}年の30年平均）で、天気予報ではありません。` : "これは過去10年の平均値で、天気予報ではありません。"}出発が近いときは、
        <Link href={base} className={`mx-1 ${link}`}>
          {name}のいまの気温と、これから数日の予報・服装
        </Link>
        をご覧ください。
      </p>

      <MonthHighlights id={id} month={month} locale="ja" />
      <SakuraLine id={id} month={month} locale="ja" />

      <TripPrepLinks locale="ja" />

      <nav aria-label="ほかの月" className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{name}のほかの月</h2>
        <MonthButtons id={id} locale="ja" current={month} />
        <p className="mt-3 text-xs font-light text-(--muted)">
          <Link href={mh(prev)} className={`inline-block py-2 ${link}`}>← {prev}月</Link>　<Link href={mh(next)} className={`inline-block py-2 ${link}`}>{next}月 →</Link>
        </p>
      </nav>

      <SameMonthNav id={id} month={month} locale="ja" />

      <ToolFaq
        href={`${base}/${month}`}
        locale="ja"
        items={[
          { q: `${name}の${month}月は寒い？何を着ればいい？`, a: `「${i.outfit.tier}」が目安です：${i.outfit.items.join("、")}。過去の平均気温をもとにした一般的な目安です。` },
        { q: `${name}の${month}月の平均気温は？`, a: `${src.period[0]}〜${src.period[1]}年の月平均${jmaCity ? `（気象庁の平年値、${src.station}）` : ""}で、${name}の${month}月は平均最高 ${c.high}°C、平均最低 ${c.low}°C。${jmaCity ? "気象庁の平年値で、天気予報ではありません。" : "過去10年の平均値で、天気予報ではありません。"}`, ...(jmaUrl && { source: { label: `気象庁：平年値（${src.station}）`, url: jmaUrl } }) },
          { q: `${name}の${month}月は雨が多い？`, a: `${name}の${month}月は、日降水量1mm以上の日が平均で約 ${c.rainyDays} 日あります。${i.rainNote ?? ""}`.trim() },
          sunFaq(id, month, "ja"),
        ]}
      />
      <ToolNote locale="ja">
        {jmaCity ? (
          <>
            <p>
              {name}の平均最高・最低気温と雨の日数は、気象庁の「平年値」（{src.period[0]}〜{src.period[1]}年の30年平均）の{src.station}観測所の値です
              {jmaUrl && (
                <>
                  （
                  <a href={jmaUrl} target="_blank" rel="noopener noreferrer" className={link}>
                    気象庁「過去の気象データ検索」
                  </a>
                  ）
                </>
              )}
              。雨の日は日降水量1mm以上の日数、雪の日数も気象庁の統計です。数字は気象庁の表からプログラムで取り込んでいます。
            </p>
            <p>
              {id === "naha" ? "沖縄の数字は沖縄本島の那覇観測所のもので、石垣島・宮古島などの離島とは気温も雨量も異なります。" : "観測所は市街地にあるため、山間部やスキー場などはもっと寒くなります。"}
              服装は、平均最高・最低気温の区間ごとに決めた一般的な目安で、寒がりか暑がりかは人によって違います。
            </p>
          </>
        ) : (
          <>
            <p>
              気温と雨の日数は {SOURCE_JA} から取得しています。{src.period[0]}〜{src.period[1]}年の10年分について、毎日の最高・最低気温と降水量を月ごとに平均しました。
              約25kmの格子で計算された再解析データなので、観測所の実測とは1〜2度ずれることがあります（大都市の最低気温は特に違う場合があります）。気象庁の公式な統計ではなく、あくまで「目安」です。
            </p>
            <p>服装は、平均最高・最低気温の区間ごとに決めた一般的な目安で、寒がりか暑がりかは人によって違います。梅雨や台風の説明は、{name}周辺の一般的な気候によるものです。このページの数字はすべて、データからプログラムで計算しています。</p>
          </>
        )}
        <p>{sunMethodText("ja")}</p>
      </ToolNote>
      </AnswerLayout>
    </PageShell>
  );
}

const SOURCE_JA = "Open-Meteo の過去天気 API（ERA5 再解析）";

// English version (2026-12-02): same numbers as the Chinese page (cityMonthInfo), English text from features/japan-month/lib/climate-en.ts.
// Title pattern follows how English speakers search: "Sapporo weather in December: average temps & what to wear".
function CityMonthPageEn({ id, month }: { id: JpCityId; month: number }) {
  const city = jpCity(id);
  const i = cityMonthInfoEn(id, month)!;
  const c = i.city;
  const k = i.kaohsiung;
  const m = MONTH_EN[month - 1];
  const prev = month === 1 ? 12 : month - 1;
  const next = month === 12 ? 1 : month + 1;
  const base = `/en/tools/${city.slug}` as Route;
  const mh = (n: number) => monthHref(id, n, "en");
  const src = climateSource(id);
  const jmaUrl = jmaNormalsUrl(id);
  const jmaCity = src.kind === "jma";
  const f = (n: number) => Math.round((n * 9) / 5 + 32);
  const sourceEn = jmaCity ? `Japan Meteorological Agency climate normals (${src.period[0]}–${src.period[1]}, ${stationEn(id)} station)` : `Open-Meteo Historical Weather API (ERA5 reanalysis, ${src.period[0]}–${src.period[1]})`;

  return (
    <PageShell locale="en" backHref={base} backLabel={`${city.en} weather now`} eyebrow={`Tools · ${city.en} ${MONTH_SHORT_EN[month - 1]}`} title={<>{city.en} in {m}: weather &amp; what to wear</>}>
      <JsonLd
        data={breadcrumbLd([
          { name: "Home", path: "/en" },
          { name: "Tools", path: toolPath("en", "/tools") },
          { name: `${city.en} weather and what to wear`, path: base },
          { name: `${city.en} weather in ${m}`, path: `${base}/${month}` },
        ])}
      />
      <AnswerLayout
        asideLabel="Summary and related"
        top={
          <>
      <p className="text-lg font-light text-(--text) leading-relaxed mb-10">{i.answer}</p>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-10">
        {[
          ["Average high", `${c.high}°C`, `${f(c.high)}°F · Kaohsiung ${k.high}°C`],
          ["Average low", `${c.low}°C`, `${f(c.low)}°F · Kaohsiung ${k.low}°C`],
          ["Rainy days", `${c.rainyDays} days`, "1 mm or more of rain"],
          ["Outfit", i.outfit.tier, "General advice"],
        ].map(([term, value, sub]) => (
          <div key={term} className="bg-(--bg) px-4 py-4 flex flex-col-reverse">
            <dt className="text-[11px] text-(--muted) font-mono tracking-wide">
              {term}
              <span className="block mt-0.5">{sub}</span>
            </dt>
            <dd className="text-lg font-light text-(--text) mb-1">{value}</dd>
          </div>
        ))}
      </dl>
          </>
        }
        aside={<MonthAside id={id} month={month} locale="en" />}
      >

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">What to wear</h2>
        <ul className="space-y-1.5 text-[15px] font-light text-(--text) leading-relaxed">
          {i.outfit.items.map((x) => (
            <li key={x}>・{x}</li>
          ))}
        </ul>
        {i.rainNote && <p className="mt-4 text-sm font-light text-(--muted) leading-relaxed">{i.rainNote}</p>}
      </section>

      <MonthSun id={id} month={month} locale="en" />

      <p className="text-sm font-light text-(--muted) leading-relaxed mb-10">
        These are {jmaCity ? `the Japan Meteorological Agency's ${src.period[0]}–${src.period[1]} monthly averages (climate normals)` : "averages of the last 10 years"}, not a forecast. Heading out soon? See{" "}
        <Link href={base} className={link}>
          the temperature in {city.en} right now, the forecast for the next few days and what to wear
        </Link>
        .
      </p>

      <MonthHighlights id={id} month={month} locale="en" />
      <SakuraLine id={id} month={month} locale="en" />

      <TripPrepLinks locale="en" />

      <nav aria-label="Other months" className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">Other months in {city.en}</h2>
        <MonthButtons id={id} locale="en" current={month} />
        <p className="mt-3 text-xs font-light text-(--muted)">
          <Link href={mh(prev)} className={`inline-block py-2 ${link}`}>← {MONTH_SHORT_EN[prev - 1]}</Link>　<Link href={mh(next)} className={`inline-block py-2 ${link}`}>{MONTH_SHORT_EN[next - 1]} →</Link>
        </p>
      </nav>

      <SameMonthNav id={id} month={month} locale="en" />

      <ToolFaq
        href={`${base}/${month}`}
        locale="en"
        items={[
          { q: `Is ${city.en} cold in ${m}? What should I wear?`, a: `Wear "${i.outfit.tier}": ${i.outfit.items.join("; ")}. This is general advice based on historical average temperatures.` },
          {
            q: `What is the average temperature in ${city.en} in ${m}?`,
            a: `${sourceEn}: in ${m}, ${city.en} averages a high of ${c.high}°C (${f(c.high)}°F) and a low of ${c.low}°C (${f(c.low)}°F). In the same month Kaohsiung averages a high of ${k.high}°C and a low of ${k.low}°C${jmaCity ? " (Open-Meteo, last 10 years)" : ""}. These are historical averages, not a forecast.`,
            ...(jmaUrl && { source: { label: `Japan Meteorological Agency: climate normals (${stationEn(id)})`, url: jmaUrl } }),
          },
          { q: `Does it rain a lot in ${city.en} in ${m}?`, a: `${city.en} averages about ${c.rainyDays} days a month with 1 mm or more of rain in ${m}. ${i.rainNote ?? ""}`.trim() },
          sunFaq(id, month, "en"),
        ]}
      />
      <ToolNote locale="en">
        {jmaCity ? (
          <>
            <p>
              The average highs, lows and rainy days for {city.en} are the Japan Meteorological Agency&rsquo;s climate normals (the 30-year average for {src.period[0]}–{src.period[1]}) for the {stationEn(id)} station
              {jmaUrl && (
                <>
                  {" "}
                  (
                  <a href={jmaUrl} target="_blank" rel="noopener noreferrer" className={link}>
                    JMA past weather data search
                  </a>
                  )
                </>
              )}
              . A rainy day is a day with 1 mm or more of rain, and snow days are also JMA statistics. The figures are converted from the JMA tables by a script, not typed by hand.
            </p>
            <p>
              {id === "naha" ? "The Okinawa figures are for the Naha station on the main island; remote islands such as Ishigaki and Miyako have different temperatures and rainfall." : "The station is in the city, so mountains and ski areas outside it are colder."} The Kaohsiung figures used for comparison are Open-Meteo&rsquo;s average of the last 10 years (a different source, so a difference of a degree or two is normal). The outfit advice comes from splitting the average high and low into ranges; people feel hot and cold differently.
            </p>
          </>
        ) : (
          <>
            <p>
              Temperatures and rainy days come from the {sourceEn}: the daily highs, lows and rainfall for those ten years, averaged by month. It is reanalysis data on a grid of about 25 km, so it can differ from a weather station by a degree or two (big-city night temperatures especially); that is why the page says &ldquo;about&rdquo; and does not present it as official Japan Meteorological Agency statistics.
            </p>
            <p>The outfit advice comes from splitting the average high and low into ranges, so it is general advice and people feel hot and cold differently; the rainy-season and typhoon notes describe the general climate around {city.en}. The numbers on this page are calculated from the data by a script, not typed by hand.</p>
          </>
        )}
        <p>{sunMethodText("en")}</p>
      </ToolNote>
      </AnswerLayout>
    </PageShell>
  );
}
