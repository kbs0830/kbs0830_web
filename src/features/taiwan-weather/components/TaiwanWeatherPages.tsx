import Link from "next/link";
import type { Route } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { ForecastTable, obsNote } from "@/features/japan-weather/components/CityWeatherPage";
import { clothingAdvice, getTaiwanForecast, getWeather } from "@/features/japan-weather/lib/weather";
import { clothingAdviceJa, weatherJa } from "@/features/japan-weather/lib/climate-ja";
import { cityMonthData, MONTHS } from "@/features/japan-weather/lib/fukuoka-climate";
import {
  CWA_SOURCE,
  flightsFromJapan,
  TW_CITIES,
  TW_COMFORT,
  twBestMonths,
  twCity,
  twCityFaq,
  twExtremes,
  twFmtMonths,
  twMonthHref,
  twMonthInfo,
  twMonths,
  type TwCityId,
} from "@/features/taiwan-weather/lib/taiwan-weather";
import { twMonth } from "@/shared/format";
import { localeHref, type Locale } from "@/shared/i18n/config";

// 台北・台中・高雄的「現在天氣與穿著」「每月天氣與穿著」（2026-12-08，日文版需求：要來台灣的日本人看）。
// 中文版跟日文版同一個元件（網站的語言切換與 hreflang 假設每個日文頁都有中文對應頁）；沒有英文版。
// 比較對象是東京（對日本讀者有意義），不寫高雄。現在天氣跟頁尾時鐘旁是同一份快取（30 分鐘、一次請求），這幾天 3 小時一次。
// 數字：每月＝交通部中央氣象署 1991～2020 月平均（taiwan-normals.json）；現在與預報＝Open-Meteo。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const monthBtn = "flex min-h-11 items-center justify-center rounded-sm border border-(--border) text-sm font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent)";
const h2c = "mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";

const path = (locale: Locale, p: string): Route => localeHref(locale, p as string as Route);
const tx = (locale: Locale, zh: string, ja: string) => (locale === "ja" ? ja : zh);
const nameOf = (id: TwCityId, locale: Locale) => (locale === "ja" ? twCity(id).ja : twCity(id).zh);

function MonthButtons({ id, locale, current }: { id: TwCityId; locale: Locale; current?: number }) {
  return (
    <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
      {MONTHS.map((m) => (
        <li key={m}>
          {m === current ? (
            <span aria-current="page" className={`${monthBtn} border-(--accent) bg-(--accent-light) text-(--accent)`}>
              {tx(locale, `${m} 月`, `${m}月`)}
            </span>
          ) : (
            <Link href={path(locale, twMonthHref(id, m))} className={monthBtn}>
              {tx(locale, `${m} 月`, `${m}月`)}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

function OtherCities({ id, locale, month }: { id: TwCityId; locale: Locale; month?: number }) {
  return (
    <nav aria-label={tx(locale, month ? "其他城市同月份" : "其他台灣城市", month ? "ほかの都市の同じ月" : "ほかの台湾の都市")} className="mt-10">
      <h2 className={h2c}>{tx(locale, month ? `其他城市 · ${month} 月` : "其他台灣城市", month ? `ほかの都市・${month}月` : "ほかの台湾の都市")}</h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {TW_CITIES.filter((c) => c.id !== id).map((c) => (
          <li key={c.id}>
            <Link
              href={path(locale, month ? twMonthHref(c.id, month) : `/tools/${c.slug}`)}
              className="flex min-h-11 items-center justify-center rounded-sm border border-(--border) px-2 text-center text-sm font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent)"
            >
              {month ? tx(locale, `${c.zh} ${month} 月`, `${c.ja}の${month}月`) : tx(locale, `${c.zh}天氣與穿搭`, `${c.ja}の天気と服装`)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** 日本から飛んでくる人向け：機場距離ページ（日文は日本発の路線）。中文頁は出さない */
function FlightsFromJapan({ id }: { id: TwCityId }) {
  const list = flightsFromJapan(id);
  if (list.length === 0) return null;
  return (
    <section className="mt-10" aria-labelledby="tw-flights">
      <h2 id="tw-flights" className={h2c}>
        日本から{twCity(id).ja}へ・飛行時間
      </h2>
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {list.map((f) => (
          <li key={f.slug}>
            <Link href={path("ja", `/tools/airport-distance/${f.slug}`)} className="flex min-h-11 items-center justify-between gap-3 rounded-sm border border-(--border) px-3 py-2 text-sm font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent)">
              <span>{f.label} →</span>
              <span className="shrink-0 font-mono text-xs text-(--muted)">{f.time}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Sources({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  return (
    <ToolNote locale={locale}>
      <p>
        {ja ? "月ごとの平均気温・雨量・降水日数は、台湾の交通部中央気象署「気候統計」の月平均（1991〜2020年）です（" : "每月的平均氣溫、雨量、降水日數來自交通部中央氣象署「氣候統計」月平均（1991～2020 年）（"}
        <a href={CWA_SOURCE.url} target="_blank" rel="noopener noreferrer" className={link}>
          {ja ? "気象署のデータ表" : "氣象署資料表"}
        </a>
        {ja ? "）。" : "）。"}
        {ja ? "降水日数の基準は気象署の定義で、日本の気象庁の「1mm以上」と同じとは限らないため、日本の都市の雨の日数とは単純に比べられません。" : "降水日數採氣象署自己的定義，不一定等於日本氣象庁的「1 mm 以上」，不要直接拿來跟日本城市的雨天數比。"}
      </p>
      <p>
        {ja
          ? "現在の気温と数日間の予報は Open-Meteo（無料のオープンソース気象 API）から取得しています（現在は30分ごと、予報は3時間ごとに更新）。台湾の中央気象署の発表ではありません。東京との比較は Open-Meteo の過去10年平均を使っており、台湾側（1991〜2020年）とは年代が違うので、おおよその差を見る目安です。"
          : "現在的溫度與預報來自 Open-Meteo（免費的開源氣象 API，現在 30 分鐘、預報 3 小時更新一次），不是氣象署的預報。跟東京比的數字用 Open-Meteo 近 10 年平均，跟台灣這邊（1991～2020）年份不同，只適合看大概差幾度。"}
      </p>
      <p>
        {ja
          ? "服装の目安は、台湾の人の体感（やや寒がり）をもとにした一般的なものです。暑さ・寒さの感じ方には個人差があるので、東京との差を参考に調整してください。"
          : "穿著建議是以台灣人的體感（偏怕冷）寫的一般建議，每個人感覺不同，請自行加減。"}
      </p>
    </ToolNote>
  );
}

// ── 城市頁 ──

const SHELL_TEXT = (id: TwCityId, locale: Locale) =>
  locale === "ja"
    ? { eyebrow: `Tools · ${id === "taipei" ? "Taipei" : id === "taichung" ? "Taichung" : "Kaohsiung"} 天気`, title: `${nameOf(id, locale)}の天気と服装ガイド（今日・数日先）`, intro: `${nameOf(id, locale)}の今の気温と体感温度、これから数日間の予報に合わせた服装の目安がわかります。東京との気温差も一緒に確認できます。` }
    : { eyebrow: `Tools · ${id === "taipei" ? "Taipei" : id === "taichung" ? "Taichung" : "Kaohsiung"} Weather`, title: `${nameOf(id, locale)}現在天氣與穿著建議`, intro: `${nameOf(id, locale)}現在幾度、體感幾度、跟東京差多少，接下來幾天怎麼穿。建議是以台灣人的體感寫的（偏怕冷）。` };

function Shell({ id, locale, children }: { id: TwCityId; locale: Locale; children: React.ReactNode }) {
  const t = SHELL_TEXT(id, locale);
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={path(locale, "/tools")}
      backLabel={tx(locale, "返回小工具", "旅行ツール一覧")}
      eyebrow={t.eyebrow}
      title={t.title}
      intro={t.intro}
    >
      <ToolJsonLd href={`/tools/${twCity(id).slug}`} locale={locale} />
      {children}
    </PageShell>
  );
}

async function TaiwanCityContent({ id, locale }: { id: TwCityId; locale: Locale }) {
  await connection(); // Cache Components：下面讀的是即時資料
  const city = twCity(id);
  const ja = locale === "ja";
  const [now, days] = await Promise.all([getWeather(), getTaiwanForecast(id)]);
  const here = now?.value.find((c) => c.id === city.liveId);
  const tokyo = now?.value.find((c) => c.id === "tokyo");
  const diff = here && tokyo ? here.temp - tokyo.temp : null;
  const name = nameOf(id, locale);
  const wx = (label: string) => (ja ? weatherJa(label) : label);
  const advice = (t: number) => (ja ? clothingAdviceJa(t) : clothingAdvice(t));
  const best = twBestMonths(id);
  const ex = twExtremes(id);
  const nowMonth = twMonth(new Date());

  return (
    <Shell id={id} locale={locale}>
      {here ? (
        <p className="mb-12 text-lg font-light text-(--text) leading-relaxed">
          {ja ? (
            <>
              {name}はいま <span className="font-mono text-(--accent)">{here.temp}°C</span>（{wx(here.label)}{obsNote(here, "ja", "tw")}）、体感は <span className="font-mono">{here.feels}°C</span>
              {diff != null && tokyo && (
                <>
                  。東京は <span className="font-mono">{tokyo.temp}°C</span>
                  {diff > 0 ? `なので、${name}のほうが ${diff}°C高いです` : diff < 0 ? `なので、${name}のほうが ${-diff}°C低いです` : "で、同じ気温です"}
                </>
              )}
              。いま出かけるなら：{advice(here.temp)}。
            </>
          ) : (
            <>
              {name}現在 <span className="font-mono text-(--accent)">{here.temp}°C</span>（{wx(here.label)}{obsNote(here, "zh-Hant", "tw")}），體感 <span className="font-mono">{here.feels}°C</span>
              {diff != null && tokyo && (
                <>
                  ，東京 <span className="font-mono">{tokyo.temp}°C</span>
                  {diff > 0 ? `，${name}熱 ${diff} 度` : diff < 0 ? `，${name}冷 ${-diff} 度` : "，一樣溫度"}
                </>
              )}
              。現在出門：{advice(here.temp)}。
            </>
          )}
        </p>
      ) : (
        <p className="mb-12 text-sm font-light text-(--muted)">{tx(locale, "現在的天氣暫時讀不到。", "いまの天気を取得できませんでした。")}</p>
      )}

      <p className="-mt-8 mb-12 text-sm font-light">
        <Link href={path(locale, twMonthHref(id, nowMonth))} className={`inline-block py-2 ${link}`}>
          {tx(locale, `${name} ${nowMonth} 月穿什麼 →`, `${name}の${nowMonth}月は何を着る？ →`)}
        </Link>
      </p>

      {days && (
        <section>
          <SectionHeading en={ja ? undefined : "Next days"}>{tx(locale, `${name}這幾天`, `${name}のこれから数日`)}</SectionHeading>
          <ForecastTable days={days.value} locale={locale} />
        </section>
      )}

      <nav aria-label={tx(locale, `${name}每月穿搭`, `${name}の月別の服装`)} className="mt-14">
        <h2 className={h2c}>{tx(locale, `${name}每月穿搭 · 幾月去穿什麼`, `${name}の月別の服装・何月に何を着る？`)}</h2>
        <MonthButtons id={id} locale={locale} />
      </nav>

      <section className="mt-12" aria-labelledby="tw-visit">
        <h2 id="tw-visit" className={h2c}>
          {tx(locale, `${name}幾月去最舒服`, `${name}は何月に行くのがいい？`)}
        </h2>
        <p className="text-[15px] font-light text-(--text) leading-relaxed text-pretty">
          {ja
            ? best.length
              ? `過ごしやすい月（日最高の平均が${TW_COMFORT.highMin}〜${TW_COMFORT.highMax}°C、日最低が${TW_COMFORT.lowMin}°C以上、月間雨量${TW_COMFORT.precipMax}mm未満）は ${twFmtMonths(best, true)} です。`
              : "暑くも寒くもなく雨も少ない月はないので、やりたいことに合わせて選んでください。"
            : best.length
              ? `氣溫舒服（平均最高 ${TW_COMFORT.highMin}～${TW_COMFORT.highMax}°C、最低不低於 ${TW_COMFORT.lowMin}°C、月雨量 ${TW_COMFORT.precipMax} mm 以下）的月份是 ${twFmtMonths(best, false)}。`
              : "沒有哪個月同時不冷不熱又少雨，依想做的事挑月份。"}
          {ja
            ? `いちばん寒いのは${ex.cold}月（平均最低 ${ex.coldLow}°C）、いちばん暑いのは${ex.hot}月（平均最高 ${ex.hotHigh}°C）、雨がいちばん多いのは${ex.wet}月（約${ex.wetMm}mm）。5〜6月は梅雨、7〜9月は台風シーズンです。`
            : `最冷是 ${ex.cold} 月（平均最低 ${ex.coldLow}°C），最熱是 ${ex.hot} 月（平均最高 ${ex.hotHigh}°C），雨最多是 ${ex.wet} 月（約 ${ex.wetMm} mm）。5～6 月是梅雨季、7～9 月是颱風季。`}
        </p>
      </section>

      {ja && <FlightsFromJapan id={id} />}
      <OtherCities id={id} locale={locale} />

      <ToolFaq href={`/tools/${city.slug}`} locale={locale} />
      <Sources locale={locale} />
    </Shell>
  );
}

export function TaiwanCityPage({ id, locale = "zh-Hant" }: { id: TwCityId; locale?: Locale }) {
  const ja = locale === "ja";
  const name = nameOf(id, locale);
  return (
    <Suspense
      fallback={
        <Shell id={id} locale={locale}>
          <p className="mb-12 text-lg font-light text-(--muted) leading-relaxed">
            {ja
              ? `${name}の今の気温と体感温度、東京との差、出かけるときの服装の目安を読み込んでいます。最新の天気は通常1〜2秒以内に表示されます。`
              : `${name}現在幾度、跟東京差幾度、現在出門該穿什麼，正在讀取最新的天氣，通常不到一兩秒就好。`}
          </p>
          <LoadingBlock label={tx(locale, "讀取天氣中…", "天気を読み込み中…")} minHeight={500} />
        </Shell>
      }
    >
      <TaiwanCityContent id={id} locale={locale} />
    </Suspense>
  );
}

// ── 月份頁 ──

/** 這個月的穿著與數字（月份頁本體；全部是 build 時就算好的靜態內容） */
export function TaiwanMonthPage({ id, month, locale = "zh-Hant" }: { id: TwCityId; month: number; locale?: Locale }) {
  const ja = locale === "ja";
  const city = twCity(id);
  const name = nameOf(id, locale);
  const info = twMonthInfo(id, month, locale)!;
  const c = info.city;
  const items = ja ? info.outfitJa.items : info.outfit.items;
  const tier = ja ? info.outfitJa.tier : info.outfit.tier;
  const prev = month === 1 ? 12 : month - 1;
  const next = month === 12 ? 1 : month + 1;
  const t = SHELL_TEXT(id, locale);
  const tokyoNow = cityMonthData("tokyo")[month - 1];
  const stat = (label: string, value: string) => (
    <div className="rounded-sm border border-(--border) px-3 py-2">
      <dt className="text-[11px] font-mono text-(--muted)">{label}</dt>
      <dd className="mt-1 font-mono text-lg font-light text-(--text)">{value}</dd>
    </div>
  );
  return (
    <PageShell
      locale={locale}
      narrow
      backHref={path(locale, `/tools/${city.slug}`)}
      backLabel={tx(locale, `${name}現在天氣`, `${name}のいまの天気へ戻る`)}
      eyebrow={`${t.eyebrow.replace(/ 天気$| Weather$/, "")} ${month}${ja ? "月" : " 月"}`}
      title={tx(locale, `${name} ${month} 月天氣與穿搭`, `${name}の${month}月の天気と服装`)}
      intro={info.answer}
    >
      <ToolJsonLd href={`/tools/${city.slug}`} locale={locale} />

      <dl className="mb-10 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stat(tx(locale, "平均最高", "平均最高"), `${c.high}°C`)}
        {stat(tx(locale, "平均最低", "平均最低"), `${c.low}°C`)}
        {stat(tx(locale, "月雨量", "月間雨量"), `${Math.round(c.precip)} mm`)}
        {stat(tx(locale, "降水日數", "降水日数"), `${c.rainyDays} ${tx(locale, "天", "日")}`)}
      </dl>

      <section className="mb-10" aria-labelledby="tw-outfit">
        <h2 id="tw-outfit" className={h2c}>
          {tx(locale, `${month} 月穿什麼：${tier}`, `${month}月の服装：${tier}`)}
        </h2>
        <ul className="space-y-1.5 text-[15px] font-light text-(--text) leading-relaxed">
          {items.map((x) => (
            <li key={x}>・{x}</li>
          ))}
        </ul>
        {info.rainNote && <p className="mt-3 text-sm font-light text-(--text) leading-relaxed text-pretty">{info.rainNote}</p>}
      </section>

      <section className="mb-10" aria-labelledby="tw-vs-tokyo">
        <h2 id="tw-vs-tokyo" className={h2c}>
          {tx(locale, `跟東京的差 · ${month} 月`, `東京との差・${month}月`)}
        </h2>
        <p className="text-[15px] font-light text-(--text) leading-relaxed text-pretty">
          {ja
            ? `${month}月の東京は平均最低 ${tokyoNow.low}°C・最高 ${tokyoNow.high}°C。${name}は最高が${info.highGap >= 0 ? "約" + Math.abs(Math.round(info.highGap)) + "°C高く" : "約" + Math.abs(Math.round(info.highGap)) + "°C低く"}、最低が${info.lowGap >= 0 ? "約" + Math.abs(Math.round(info.lowGap)) + "°C高い" : "約" + Math.abs(Math.round(info.lowGap)) + "°C低い"}です。${tokyoNow.high >= 27 ? "東京の夏と同じ半袖で問題ありませんが、日差しと暑さ、室内の冷房対策を忘れずに。" : `東京で着ている服から、${info.highGap >= 3 ? "一段階薄着にする" : info.highGap <= -3 ? "一枚足す" : "ほぼ同じ感覚で"}のが目安です。`}`
            : `${month} 月東京平均最低 ${tokyoNow.low}°C、最高 ${tokyoNow.high}°C。${name}最高溫${info.highGap >= 0 ? "高" : "低"}約 ${Math.abs(Math.round(info.highGap))}°C、最低溫${info.lowGap >= 0 ? "高" : "低"}約 ${Math.abs(Math.round(info.lowGap))}°C。`}
        </p>
      </section>

      <nav aria-label={tx(locale, "其他月份", "ほかの月")} className="mb-2">
        <h2 className={h2c}>{tx(locale, `${name}其他月份`, `${name}のほかの月`)}</h2>
        <MonthButtons id={id} locale={locale} current={month} />
        <p className="mt-3 flex justify-between text-sm font-light">
          <Link href={path(locale, twMonthHref(id, prev))} className={`inline-block py-2 ${link}`}>
            ← {tx(locale, `${prev} 月`, `${prev}月`)}
          </Link>
          <Link href={path(locale, twMonthHref(id, next))} className={`inline-block py-2 ${link}`}>
            {tx(locale, `${next} 月`, `${next}月`)} →
          </Link>
        </p>
      </nav>

      <OtherCities id={id} locale={locale} month={month} />
      <ToolFaq href={`/tools/${city.slug}`} locale={locale} />
      <Sources locale={locale} />
    </PageShell>
  );
}

export { twCityFaq, twMonths };
