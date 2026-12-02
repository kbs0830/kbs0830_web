import Link from "next/link";
import type { Route } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import PageShell from "@/components/layout/PageShell";
import SectionHeading from "@/components/ui/SectionHeading";
import LoadingBlock from "@/components/ui/LoadingBlock";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import JapanWeatherSwitcher from "@/components/tools/JapanWeatherSwitcher";
import { ForecastTable, NowSentence } from "@/components/tools/CityWeatherPage";
import { MonthButtons, monthHref } from "@/components/tools/CityMonthPage";
import { getJapanForecast, getWeather } from "@/lib/live/weather";
import { JP_WEATHER_CITIES, type JpCityId, type JpWeatherCity } from "@/lib/travel/weather-cities";
import { CITY_JA, weatherJa } from "@/lib/travel/climate-ja";
import { weatherEn } from "@/lib/travel/climate-en";
import { MONTH_SHORT_EN } from "@/lib/travel/city-guide-en";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";
import { hasJapanese, localeHref, type Locale } from "@/lib/i18n/config";

// 日本天氣與穿搭總覽（2026-12-02，使用者：「日本那幾個穿搭把他們合起來」）：9 個城市的天氣穿搭合成一個入口 /tools/japan-weather。
// 第一屏＝城市切換＋這個城市現在幾度、現在穿什麼；下面是「9 城今天溫度一覽」，再連到滑雪場、櫻花、雪祭。
// 資料、句子、預報表全部沿用城市頁（CityWeatherPage 的 NowSentence、ForecastTable、MonthButtons），不另寫一套；
// 現在的溫度跟頁尾時鐘旁的天氣同一份（30 分鐘快取），這幾天 9 城同一次請求（3 小時快取），所以這頁不會多打外部 API。
// 9 個城市頁自己的網址、每月頁都照舊（福岡天氣是搜尋點擊最多的頁），這頁只是入口。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const h2 = "mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";
const cityHref = (c: JpWeatherCity, locale: Locale): Route => localeHref(locale, `/tools/${c.slug}` as Route);
/** #osaka 這種短名字（網址 hash 與切換元件的 key） */
const keyOf = (c: JpWeatherCity) => c.slug.replace("-weather", "");

function pageText(locale: Locale) {
  if (locale === "en") {
    return {
      eyebrow: "Tools · Japan Weather",
      title: "Japan weather now: what to wear in 9 cities",
      intro: "Pick a city to see how warm it is right now, how it compares with Kaohsiung (Taiwan), what to wear over the next few days and month by month. Advice is written from a Taiwanese traveler's sense of cold (on the chilly side).",
    };
  }
  if (locale === "ja") {
    return {
      eyebrow: "Tools · 日本の天気",
      title: "日本の天気と服装ガイド（9都市）",
      intro: "都市を選ぶと、いまの気温、高雄（台湾）との差、これから数日と月ごとの服装の目安が見られます。台湾の人の体感（やや寒がり）で書いています。",
    };
  }
  return {
    eyebrow: "Tools · Japan Weather",
    title: "日本天氣與穿搭：現在幾度、穿什麼",
    intro: "選一個城市，看現在幾度、跟高雄差幾度，這幾天與每個月怎麼穿。建議是以台灣人的體感寫的（偏怕冷）。",
  };
}

const cityName = (c: JpWeatherCity, locale: Locale) => (locale === "en" ? c.en : locale === "ja" ? CITY_JA[c.id] : c.zh);

// 日本現在是幾月：Date.now() 不能在元件本體呼叫（Cache Components），放在元件外的函式，並且在 connection() 之後才用
function japanMonthNow() {
  return new Date(Date.now() + 9 * 3600_000).getUTCMonth() + 1;
}

async function JapanWeatherContent({ locale }: { locale: Locale }) {
  await connection(); // Cache Components：下面讀的都是即時資料
  const now = await getWeather();
  // 9 城的每日預報是同一份快取（一次請求）；先等第一個把快取暖起來，其餘直接讀
  const first = await getJapanForecast(JP_WEATHER_CITIES[0].id);
  const rest = await Promise.all(JP_WEATHER_CITIES.slice(1).map((c) => getJapanForecast(c.id)));
  const forecast = new Map<JpCityId, NonNullable<typeof first>["value"] | undefined>(JP_WEATHER_CITIES.map((c, i) => [c.id, (i === 0 ? first : rest[i - 1])?.value]));
  const kh = now?.value.find((c) => c.id === "kh");
  const en = locale === "en";
  const ja = locale === "ja";
  const thisMonth = japanMonthNow();

  const items = JP_WEATHER_CITIES.map((c) => {
    const here = now?.value.find((w) => w.id === c.id);
    const days = forecast.get(c.id);
    const name = cityName(c, locale);
    return {
      key: keyOf(c),
      label: name,
      panel: (
        <div>
          <NowSentence id={c.id} here={here} kh={kh} locale={locale} className="mb-4" />
          {/* 連到這個城市自己的頁面（每月穿搭、幾月去最好、日出日落）：點擊範圍 44px */}
          <p className="mb-8 text-sm font-light">
            <Link href={cityHref(c, locale)} className={`inline-flex min-h-11 items-center ${link}`}>
              {en ? `${c.en} in detail: by month, best time to visit, sunrise & sunset →` : ja ? `${name}の詳しいページ：月別の服装・何月に行く？・日の出日の入り →` : `${name}完整頁面：每月穿搭、幾月去最好、日出日落 →`}
            </Link>
          </p>
          {days && days.length > 0 && (
            <section>
              <SectionHeading en={ja || en ? undefined : "Next days"}>{en ? `${c.en}: the next few days` : ja ? `${name}のこれから数日` : `${name}這幾天`}</SectionHeading>
              <div className="overflow-x-auto">
                <ForecastTable days={days} locale={locale} />
              </div>
            </section>
          )}
          <nav aria-label={en ? `${c.en} weather by month` : ja ? `${name}の月別の服装` : `${name}每月穿搭`} className="mt-10">
            <h2 className={h2}>{en ? `${c.en} month by month · what to wear` : ja ? `${name}の月別の服装` : `${name}每月穿搭 · 幾月去穿什麼`}</h2>
            <MonthButtons id={c.id} locale={locale} />
            {(thisMonth >= 11 || thisMonth <= 3) && (
              <p className="mt-2 text-sm font-light">
                <Link href={monthHref(c.id, thisMonth, locale)} className={`inline-flex min-h-11 items-center ${link}`}>
                  {en ? `What to wear in ${c.en} in ${MONTH_SHORT_EN[thisMonth - 1]} →` : ja ? `${name}の${thisMonth}月は何を着る？ →` : `${name} ${thisMonth} 月穿什麼 →`}
                </Link>
              </p>
            )}
          </nav>
        </div>
      ),
    };
  });

  return (
    <>
      <JapanWeatherSwitcher items={items} label={en ? "Choose a city" : ja ? "都市を選ぶ" : "選城市"} />

      {/* 9 城今天溫度一覽：一眼看出北海道跟沖繩差幾度。城市名是連結（44px 高），連到各城頁 */}
      <section className="mt-14" aria-labelledby="jp-today">
        <h2 id="jp-today" className={h2}>
          {en ? "Today in 9 cities" : ja ? "9都市の今日の気温" : "9 城今天溫度一覽"}
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm font-light">
            <thead>
              <tr className="border-b border-(--border) text-left font-mono text-[11px] tracking-wide text-(--muted)">
                <th className="py-2 pr-3 font-normal">{en ? "City" : ja ? "都市" : "城市"}</th>
                <th className="py-2 pr-3 font-normal whitespace-nowrap">{en ? "Now" : ja ? "いま" : "現在"}</th>
                <th className="py-2 pr-3 font-normal whitespace-nowrap">{en ? "Today H / L" : ja ? "今日 最高／最低" : "今天 高／低"}</th>
                <th className="py-2 font-normal whitespace-nowrap">{en ? "vs Kaohsiung" : ja ? "高雄との差" : "比高雄"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--border)">
              {JP_WEATHER_CITIES.map((c) => {
                const here = now?.value.find((w) => w.id === c.id);
                const today = forecast.get(c.id)?.[0];
                const diff = kh && here ? here.temp - kh.temp : null;
                return (
                  <tr key={c.id}>
                    <td className="pr-3">
                      <Link href={cityHref(c, locale)} className="inline-flex min-h-11 items-center text-(--text) hover:text-(--accent) transition-colors">
                        {cityName(c, locale)}
                      </Link>
                    </td>
                    <td className="py-2 pr-3 font-mono whitespace-nowrap text-(--text)">
                      {here ? (
                        <>
                          {here.temp}°
                          <span className="ml-1 font-sans text-xs text-(--muted)">{en ? weatherEn(here.label) : ja ? weatherJa(here.label) : here.label}</span>
                        </>
                      ) : (
                        "–"
                      )}
                    </td>
                    <td className="py-2 pr-3 font-mono whitespace-nowrap text-(--text)">{today ? `${today.max}° / ${today.min}°` : "–"}</td>
                    <td className="py-2 font-mono whitespace-nowrap text-(--muted)">{diff == null ? "–" : diff > 0 ? `+${diff}°` : diff < 0 ? `−${-diff}°` : "±0°"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed text-pretty">
          {en
            ? "Today's high and low are Japan time; the last column is the current temperature minus Kaohsiung's. Tap a city for its own page."
            : ja
            ? "最高・最低は日本時間の今日。右端は、いまの気温から高雄の気温を引いた差です。都市名をタップするとその都市のページへ。"
            : "今天的最高／最低是日本時間；最右欄是現在的溫度減掉高雄的溫度。點城市名連到那個城市自己的頁面。"}
        </p>
        {kh && <p className="sr-only">{en ? `Kaohsiung is ${kh.temp}°C right now.` : ja ? `高雄はいま${kh.temp}°Cです。` : `高雄現在 ${kh.temp}°C。`}</p>}
      </section>
    </>
  );
}

/** 連到別的季節性工具：滑雪場、櫻花、雪祭是各自的頁面，不併進來（只放連結，日文版沒有的就不列） */
function RelatedWeatherTools({ locale }: { locale: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const all: { href: string; zh: string; en: string; ja: string; noteZh: string; noteEn: string; noteJa: string }[] = [
    { href: "/tools/ski-weather", zh: "滑雪場天氣", en: "Ski resort weather", ja: "スキー場の天気", noteZh: "二世谷、白馬、藏王、輕井澤山上現在幾度、降雪預報", noteEn: "Mountain temperature and snowfall for Niseko, Hakuba, Zao and Karuizawa", noteJa: "" },
    { href: "/tools/sakura", zh: "日本櫻花開花時間", en: "Cherry blossom dates", ja: "桜の開花・満開 平年日", noteZh: "9 城的開花日與滿開日", noteEn: "First-bloom and full-bloom dates for 9 cities", noteJa: "9都市の開花日・満開日" },
    { href: "/tools/sapporo-snow-festival", zh: "札幌雪祭 × 春節 2027", en: "Sapporo Snow Festival 2027", ja: "", noteZh: "日期、穿什麼、怎麼去", noteEn: "Dates, what to wear and how to get there", noteJa: "" },
  ];
  const list = all.filter((t) => locale === "zh-Hant" || (en ? true : hasJapanese(t.href)));
  if (list.length === 0) return null;
  return (
    <nav aria-label={en ? "More seasonal weather tools" : ja ? "季節の天気ツール" : "季節性的天氣工具"} className="mt-14">
      <h2 className={h2}>{en ? "Seasonal pages · ski, cherry blossoms, snow festival" : ja ? "季節のページ" : "季節性頁面 · 滑雪、櫻花、雪祭"}</h2>
      <ul className="divide-y divide-(--border) border-y border-(--border)">
        {list.map((t) => (
          <li key={t.href}>
            <Link href={localeHref(locale, t.href as Route)} className="group flex min-h-11 flex-col justify-center py-2.5">
              <span className="text-[15px] font-light text-(--text) transition-colors group-hover:text-(--accent)">{en ? t.en : ja ? t.ja : t.zh}</span>
              <span className="text-xs font-light text-(--muted)">{en ? t.noteEn : ja ? t.noteJa : t.noteZh}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Shell({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const text = pageText(locale);
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={(ja ? "/ja/tools" : (toolPath(locale, "/tools") as string)) as Route}
      backLabel={en ? toolUiEn.backToTools : ja ? "旅行ツール一覧" : "返回小工具"}
      eyebrow={text.eyebrow}
      title={<>{text.title}</>}
      intro={text.intro}
    >
      <ToolJsonLd href="/tools/japan-weather" locale={locale} />
      {children}
      <RelatedWeatherTools locale={locale} />
      <ToolFaq href="/tools/japan-weather" locale={locale} />
      <ToolNote locale={locale}>
        {en ? (
          <>
            <p>Weather data comes from Open-Meteo, a free open-source weather API. The current temperature is refreshed every 30 minutes and the daily forecast every 3 hours. It is not an official Japan Meteorological Agency forecast, so check the latest forecast before you go.</p>
            <p>Monthly averages: Fukuoka, Osaka and Tokyo use the last 10 years of Open-Meteo data; the other six cities use the Japan Meteorological Agency&rsquo;s climate normals (1991–2020). Each city page has the details.</p>
          </>
        ) : ja ? (
          <>
            <p>天気のデータは Open-Meteo（無料のオープンソース気象 API）から取得しています。現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。気象庁の発表ではないので、お出かけ前に最新の予報もあわせてご確認ください。</p>
            <p>月ごとの平均は、福岡・大阪・東京が Open-Meteo の直近10年、そのほかの6都市は気象庁の平年値（1991〜2020年）です。詳しくは各都市のページをご覧ください。</p>
          </>
        ) : (
          <>
            <p>天氣資料來自 Open-Meteo（免費的開源氣象 API）：現在的溫度 30 分鐘更新一次，每日預報 3 小時一次。不是日本氣象廳的官方預報，出發前請再看一次最新預報。</p>
            <p>每月平均：福岡、大阪、東京用 Open-Meteo 近 10 年的資料，其他六個城市用日本氣象廳「平年值」（1991～2020 年），各城市頁有詳細說明。</p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}

// 頁首、說明、FAQ、備註是 build 時就畫好的外殼；只有 <Suspense> 裡讀即時資料，訪客打開時才串流補進來（Cache Components）
export default function JapanWeatherPage({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  return (
    <Shell locale={locale}>
      <Suspense
        fallback={
          <>
            {/* 先放城市名單（不讀即時資料）＋一段同字級的說明文字，LCP 在外殼就定下來（跟城市頁同一個做法） */}
            <ul className="-mx-6 mb-6 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
              {JP_WEATHER_CITIES.map((c) => (
                <li key={c.id} className="flex min-h-11 shrink-0 items-center rounded-sm border border-(--border) px-4 text-sm font-light text-(--text)">
                  {cityName(c, locale)}
                </li>
              ))}
            </ul>
            <p className="mb-12 text-lg font-light leading-relaxed text-(--muted)">
              {en
                ? "How warm is it right now, how far is that from Kaohsiung, and what should you wear if you head out now? The latest weather is loading; it usually appears within a second or two."
                : ja
                ? "いまの気温、高雄（台湾）との差、いま何を着て出かければいいか。最新の天気を読み込んでいます。たいてい1〜2秒以内に表示されます。"
                : "現在幾度、跟高雄差幾度、現在出門該穿什麼，正在讀取最新的天氣，通常不到一兩秒就好。"}
            </p>
            <LoadingBlock label={en ? "Loading the weather…" : ja ? "天気を読み込み中…" : "讀取天氣中…"} minHeight={600} />
          </>
        }
      >
        <JapanWeatherContent locale={locale} />
      </Suspense>
    </Shell>
  );
}
