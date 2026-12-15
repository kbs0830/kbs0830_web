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
import { clothingAdvice, getJapanForecast, getWeather, type CityWeather, type DayForecast } from "@/features/japan-weather/lib/weather";
import { climateSource } from "@/features/japan-weather/lib/fukuoka-climate";
import { JP_WEATHER_CITIES, jpCity, type JpCityId } from "@/shared/registry/weather-cities";
import { CITY_JA, cityMonthInfoJa, clothingAdviceJa, OUTFIT_JA, weatherJa } from "@/features/japan-weather/lib/climate-ja";
import { FUKUOKA_DAYS, fmtMonths, jmaNormalsUrl, stationEn, visitGuide, visitGuideEn, visitGuideJa, visitGuideZh } from "@/features/japan-weather/lib/city-guide";
import { MONTH_SHORT_EN, OUTFIT_EN } from "@/features/japan-weather/lib/city-guide-en";
import { clothingAdviceEn, weatherEn } from "@/features/japan-month/lib/climate-en";
import { umbrellaText } from "@/features/japan-weather/lib/rain-advice";
import { sunDay, sunMethodText, type SunDay } from "@/features/japan-weather/lib/sun-text";
import { MonthButtons, monthHref, TripPrepLinks } from "@/features/japan-weather/components/CityMonthPage";
import AnswerLayout from "@/features/japan-weather/components/route-weather/AnswerLayout";
import CityFlightCard from "@/features/japan-weather/components/route-weather/CityFlightCard";
import { AsideLinks, AsideSummary } from "@/features/japan-weather/components/route-weather/cards";
import SunStrip from "@/features/japan-weather/components/SunStrip";
import JaOutfitGuide from "@/features/japan-weather/components/JaOutfitGuide";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { localeHref, type Locale } from "@/shared/i18n/config";

// 福岡／大阪／東京共用的「現在去○○要穿什麼」頁（福岡 2026-11-24 TODO J4；大阪、東京 2026-12-02 流量待辦）。
// 現在的溫度跟頁尾時鐘旁的天氣同一份（30 分鐘快取、一次請求），這幾天的最高／最低三個城市一起抓（3 小時快取）。
// 都是伺服器端抓，訪客的瀏覽器不連第三方。穿著建議的規則只有一份：features/japan-weather/lib/weather.ts 的 clothingAdvice。
// 2026-12-07（流量分析：拿到答案就走、桌機 44%）：答案下面接「從台灣飛過去多久」卡（連航線頁）；桌機 ≥1024px 雙欄、右側欄 sticky（AnswerLayout）。
// 手機版面不變（< 1024px 仍是 max-w-3xl 單欄），只是答案下面多一張卡；原本頁尾的「從台灣飛過去」連結併進這張卡。

// 日本中午 12 點＝UTC 凌晨 3 點，同一天，getUTCDay 就是當地星期幾
const dayLabel = (date: string, locale: Locale = "zh-Hant") => {
  const dow = new Date(`${date}T12:00:00+09:00`).getUTCDay();
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  if (locale === "en") return `${MONTH_SHORT_EN[m - 1]} ${d} (${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dow]})`;
  return `${m}/${d}（${(locale === "ja" ? "日月火水木金土" : "日一二三四五六")[dow]}）`;
};

// 今天（日本時間）的日出日落：Date.now() 不能在元件本體呼叫（Cache Components），所以放在元件外的函式，並且在 connection() 之後才用
function loadSunToday(id: JpCityId): { month: number; day: number; sun: SunDay } {
  const d = new Date(Date.now() + 9 * 3600_000);
  const [y, month, day] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
  return { month, day, sun: sunDay(id, y, month, day) };
}

export interface CityPageText {
  title: string;
  intro: string;
  eyebrow: string;
}

/** 福岡頁的文字照舊（網址、行為、標題都不能變）；大阪、東京用同一個句型 */
export function cityPageText(id: JpCityId): CityPageText {
  const c = jpCity(id);
  if (id === "fk") {
    return { title: "現在去福岡要穿什麼", intro: "福岡跟高雄差幾度、接下來幾天怎麼穿。建議是以台灣人的體感寫的（偏怕冷）。", eyebrow: "Tools · Fukuoka Weather" };
  }
  return {
    title: `${c.zh}現在天氣與穿著建議`,
    intro: `${c.zh}現在幾度、體感幾度、跟高雄差多少，接下來幾天怎麼穿。建議是以台灣人的體感寫的（偏怕冷）。`,
    eyebrow: `Tools · ${c.en} Weather`,
  };
}

/** 日本語版（2026-12-02 日文版第一階段）の見出し・説明 */
export function cityPageTextJa(id: JpCityId): CityPageText {
  const name = CITY_JA[id];
  return {
    title: `${name}の天気と服装ガイド（今日・数日先）`,
    intro: `${name}の今の気温と体感温度、これから数日間の予報に合わせた服装の目安を確認できます。`,
    eyebrow: `Tools · ${jpCity(id).en} 天気`,
  };
}

/** English version (2026-12-02): same sentence pattern for every city */
export function cityPageTextEn(id: JpCityId): CityPageText {
  const c = jpCity(id);
  return {
    title: `${c.en} weather now: temperature & what to wear`,
    intro: `How warm is ${c.en} right now, how much colder or warmer is it than Kaohsiung (Taiwan), and what should you wear over the next few days? The advice is written from a Taiwanese traveler's sense of cold (on the chilly side).`,
    eyebrow: `Tools · ${c.en} Weather`,
  };
}

/**
 * 「現在」是觀測值、預報表是全天：現在那句括號裡補觀測時間（城市當地時間），讓人知道這是幾點的數字，不會跟預報的「最高／最低」當成同一個東西。
 * 舊快取沒有 time 就不寫。給日本、台灣的城市頁共用。
 */
export function obsNote(here: { time?: string }, locale: Locale, zone: "jp" | "tw" = "jp"): string {
  if (!here.time) return "";
  if (locale === "en") return `, observed ${here.time} ${zone === "jp" ? "Japan" : "Taiwan"} time`;
  if (locale === "ja") return `・${zone === "jp" ? "日本" : "台湾"}時間 ${here.time} 観測`;
  return `，${zone === "jp" ? "日本" : "台灣"}時間 ${here.time} 觀測`;
}

/** 「現在幾度、體感、跟高雄差幾度、現在出門穿什麼」那一句（三語）。城市頁跟日本天氣總覽（JapanWeatherPage）共用，不要各寫一份 */
export function NowSentence({ id, here, kh, locale, className = "mb-12" }: { id: JpCityId; here: CityWeather | undefined; kh: CityWeather | undefined; locale: Locale; className?: string }) {
  const city = jpCity(id);
  const diff = kh && here ? kh.temp - here.temp : null;
  // 福岡頁的句子照舊；其他城市多一句體感（Open-Meteo 的 apparent_temperature）
  const showFeels = id !== "fk";
  const ja = locale === "ja";
  const en = locale === "en";
  const nameJa = CITY_JA[id];
  return (
    <>
      {en ? (
        here ? (
          <p className={`text-lg font-light text-(--text) leading-relaxed ${className}`}>
            It is <span className="font-mono text-(--accent)">{here.temp}°C</span> in {city.en} right now ({weatherEn(here.label).toLowerCase()}{obsNote(here, "en")})
            {showFeels && (
              <>
                , and it feels like <span className="font-mono">{here.feels}°C</span>
              </>
            )}
            {diff != null && kh && (
              <>
                . Kaohsiung is <span className="font-mono">{kh.temp}°C</span>
                {diff > 0 ? `, so ${city.en} is ${diff}° colder` : diff < 0 ? `, so ${city.en} is ${-diff}° warmer` : ", so the temperature is the same"}
              </>
            )}
            . If you are heading out now, wear {clothingAdviceEn(here.temp)}.
          </p>
        ) : (
          <p className={`text-sm text-(--muted) font-light ${className}`}>The current weather is temporarily unavailable.</p>
        )
      ) : ja ? (
        here ? (
          <p className={`text-lg font-light text-(--text) leading-relaxed ${className}`}>
            {nameJa}はいま <span className="font-mono text-(--accent)">{here.temp}°C</span>（{weatherJa(here.label)}{obsNote(here, "ja")}）
            {showFeels && (
              <>
                、体感は <span className="font-mono">{here.feels}°C</span>
              </>
            )}
            {diff != null && kh && (
              <>
                。台湾からお越しの方の目安：高雄は <span className="font-mono">{kh.temp}°C</span>
                {diff > 0 ? `で、${nameJa}のほうが ${diff} 度低いです` : diff < 0 ? `で、${nameJa}のほうが ${-diff} 度高いです` : "で、同じ気温です"}
              </>
            )}
            。いま出かけるなら：{clothingAdviceJa(here.temp)}。
          </p>
        ) : (
          <p className={`text-sm text-(--muted) font-light ${className}`}>いまの天気を取得できませんでした。</p>
        )
      ) : here ? (
        <p className={`text-lg font-light text-(--text) leading-relaxed ${className}`}>
          {city.zh}現在 <span className="font-mono text-(--accent)">{here.temp}°C</span>（{here.label}{obsNote(here, "zh-Hant")}）
          {showFeels && (
            <>
              ，體感 <span className="font-mono">{here.feels}°C</span>
            </>
          )}
          {diff != null && kh && (
            <>
              ，高雄 <span className="font-mono">{kh.temp}°C</span>
              {diff > 0 ? `，${city.zh}冷 ${diff} 度` : diff < 0 ? `，${city.zh}反而熱 ${-diff} 度` : "，一樣溫度"}
            </>
          )}
          。現在出門：{clothingAdvice(here.temp)}。
        </p>
      ) : (
        <p className={`text-sm text-(--muted) font-light ${className}`}>現在的天氣暫時讀不到。</p>
      )}
    </>
  );
}

/** 這幾天的最高／最低與怎麼穿（日期、天氣、最高／最低、穿著）。城市頁跟日本天氣總覽共用 */
export function ForecastTable({ days, locale }: { days: DayForecast[]; locale: Locale }) {
  const ja = locale === "ja";
  const en = locale === "en";
  return (
          <div className="overflow-x-auto">
            <table className="w-full text-sm font-light">
              <thead>
                <tr className="text-[11px] text-(--muted) font-mono tracking-wide text-left border-b border-(--border)">
                  <th className="py-2 pr-3 font-normal">{en ? "Date" : ja ? "日付" : "日期"}</th>
                  <th className="py-2 pr-3 font-normal whitespace-nowrap">{en ? "Weather" : ja ? "天気" : "天氣"}</th>
                  <th className="py-2 pr-3 font-normal">{en ? "High / low (full day)" : ja ? "最高／最低（1日）" : "最高／最低（全天）"}</th>
                  <th className="py-2 font-normal">{en ? "What to wear" : ja ? "服装" : "怎麼穿"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--border)">
                {days.map((d) => (
                  <tr key={d.date}>
                    <td className="py-3 pr-3 font-mono text-(--text) whitespace-nowrap">{dayLabel(d.date, locale)}</td>
                    {/* nowrap：天氣最多兩個字（晴、多雲、雷雨），手機上表格自動排版會把這欄壓成一個字寬（2026-12-01 掃描：「多／雲」） */}
                    <td className="py-3 pr-3 text-(--text) whitespace-nowrap">{en ? weatherEn(d.label) : ja ? weatherJa(d.label) : d.label}</td>
                    <td className="py-3 pr-3 font-mono text-(--text) whitespace-nowrap">
                      {d.max}° / {d.min}°
                    </td>
                    <td className="py-3 text-(--text)">
                      {en ? `Day: ${clothingAdviceEn(d.max)}` : ja ? `日中：${clothingAdviceJa(d.max)}` : <>白天{clothingAdvice(d.max)}</>}
                      {clothingAdvice(d.min) !== clothingAdvice(d.max) && <span className="block text-xs text-(--muted)">{en ? `Morning and evening: ${clothingAdviceEn(d.min)}` : ja ? `朝晩：${clothingAdviceJa(d.min)}` : `早晚：${clothingAdvice(d.min)}`}</span>}
                      {(() => {
                        const u = umbrellaText(d, locale);
                        return u && <span className="block text-xs font-normal text-(--accent)">{u}</span>;
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
  );
}

/** 日本語の城市頁、第一画面の一行：今日の最高・最低（予報が取れたとき）＋今月の平年の気温と服装の目安 */
function JaMonthAnswer({ id, month, today }: { id: JpCityId; month: number; today: DayForecast | undefined }) {
  const i = cityMonthInfoJa(id, month);
  if (!i) return null;
  const { low, high } = i.city;
  return (
    <p className="mb-12 text-[15px] font-light text-(--muted) leading-relaxed">
      {today && (
        <>
          今日は最高<span className="font-mono text-(--text)">{today.max}°C</span>・最低<span className="font-mono text-(--text)">{today.min}°C</span>。
        </>
      )}
      {month}月の平年値は最低<span className="font-mono text-(--text)">{low}°C</span>〜最高<span className="font-mono text-(--text)">{high}°C</span>、服装は「{i.outfit.tier}」が目安です。
    </p>
  );
}

async function CityWeatherContent({ id, locale }: { id: JpCityId; locale: Locale }) {
  await connection(); // Cache Components：下面讀的都是即時資料
  const city = jpCity(id);
  const [now, days] = await Promise.all([getWeather(), getJapanForecast(id)]);
  const kh = now?.value.find((c) => c.id === "kh");
  const here = now?.value.find((c) => c.id === id);
  const ja = locale === "ja";
  const en = locale === "en";
  const nameJa = CITY_JA[id];
  const src = climateSource(id);
  const jma = src.kind === "jma" ? src : null;
  const jmaUrl = jmaNormalsUrl(id);
  const today = loadSunToday(id);

  const todayF = days?.value[0];
  const others = JP_WEATHER_CITIES.filter((c) => c.id !== id);
  const tempOf = (cid: string) => now?.value.find((c) => c.id === cid)?.temp;
  const wx = (label: string) => (en ? weatherEn(label) : ja ? weatherJa(label) : label);
  const advice = (t: number) => (en ? clothingAdviceEn(t) : ja ? clothingAdviceJa(t) : clothingAdvice(t));

  return (
    <Shell
      id={id}
      locale={locale}
      top={
        <>
          <NowSentence id={id} here={here} kh={kh} locale={locale} className={ja ? "mb-4" : "mb-12"} />

          {/* 日本語版だけ（2026-12-14、「<都市> 天気 服装」「<都市> N月 気温」で10〜12位・0クリック）：即時の天気が取れなくても第一画面に答えが残るよう、
              「今日の最高・最低」と「今月の平年の気温・服装の目安」を一行で。数字は予報表と気象庁の平年値（月ページと同じ cityMonthInfoJa） */}
          {ja && <JaMonthAnswer id={id} month={today.month} today={todayF} />}

          {/* 冬季（11～3 月）：首屏答案下面直接接「這個月穿什麼」（流量研究第二輪，2026-12-02） */}
          {(today.month >= 11 || today.month <= 3) && (
            <p className="-mt-8 mb-12 text-sm font-light">
              <Link href={monthHref(id, today.month, locale)} className="inline-block py-2 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                {en ? `What to wear in ${city.en} in ${MONTH_SHORT_EN[today.month - 1]} →` : ja ? `${nameJa}の${today.month}月は何を着る？ →` : `${city.zh} ${today.month} 月穿什麼 →`}
              </Link>
            </p>
          )}
        </>
      }
      aside={
        <CityAside
          id={id}
          locale={locale}
          summary={
            here && (
              <AsideSummary
                label={en ? "Right now" : ja ? "いま" : "現在 · Now"}
                big={`${en ? city.en : ja ? nameJa : city.zh} ${here.temp}°C`}
                lines={[
                  // 福岡頁照舊不寫體感（跟 NowSentence 同一個規則，e2e weather-cities 會擋）
                  id === "fk" ? wx(here.label) : en ? `${wx(here.label)}, feels like ${here.feels}°C` : ja ? `${wx(here.label)}・体感 ${here.feels}°C` : `${wx(here.label)}，體感 ${here.feels}°C`,
                  ...(todayF ? [en ? `Full day today: high ${todayF.max}°, low ${todayF.min}°` : ja ? `今日1日：最高 ${todayF.max}°・最低 ${todayF.min}°` : `今天全天：最高 ${todayF.max}°、最低 ${todayF.min}°`] : []),
                  ...(todayF && umbrellaText(todayF, locale) ? [umbrellaText(todayF, locale)!] : []),
                  en ? `Wear: ${advice(here.temp)}` : ja ? `服装：${advice(here.temp)}` : `出門穿：${advice(here.temp)}`,
                ]}
              />
            )
          }
          others={others.map((c) => ({
            href: path(locale, `/tools/${c.slug}`),
            label: en ? c.en : ja ? CITY_JA[c.id] : c.zh,
            sub: tempOf(c.id) != null ? `${tempOf(c.id)}°C` : undefined,
            track: `side-city:${c.id}`,
          }))}
        />
      }
    >

      {days && (
        <section>
          <SectionHeading en={ja || en ? undefined : "Next days"}>{en ? `${city.en}: the next few days` : ja ? `${nameJa}のこれから数日` : `${city.zh}這幾天`}</SectionHeading>
          <ForecastTable days={days.value} locale={locale} />
        </section>
      )}

      {/* 今天日出日落（2026-12-02）：放在預報表後面，手機的第一屏留給「現在幾度、怎麼穿」；一排三格就看得懂 */}
      <section className="mt-10" aria-labelledby="sun-today">
        <h2 id="sun-today" className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
          {en ? `Sunrise & sunset today · ${MONTH_SHORT_EN[today.month - 1]} ${today.day}` : ja ? `今日の日の出・日の入り（${today.month}/${today.day}）` : `今天日出日落 · ${today.month}/${today.day}`}
        </h2>
        <SunStrip sun={today.sun} locale={locale} />
        <p className="mt-2 text-xs font-light text-(--muted)">{en ? "Japan Standard Time (1 hour ahead of Taiwan)." : ja ? "日本標準時（台湾より1時間早い）です。" : "日本時間（比台灣快 1 小時）。"}</p>
      </section>

      {/* 日本語版だけ（2026-12-12）：気温別の服装と衣替え。今日の最高気温の区間を強調 */}
      {ja && <JaOutfitGuide id={id} temp={todayF?.max} tempLabel="今日の最高" month={today.month} />}

      <ToolFaq href={`/tools/${jpCity(id).slug}`} locale={locale} />
      <ToolNote locale={locale}>
        {en ? (
          <>
            <p>Weather data comes from Open-Meteo, a free open-source weather API. The current temperature is refreshed every 30 minutes and the daily forecast every 3 hours. It is not an official Japan Meteorological Agency forecast, so check the latest forecast before you go.</p>
            {jma && (
              <p>
                Monthly averages and rainy days are the Japan Meteorological Agency&rsquo;s climate normals ({jma.period[0]}–{jma.period[1]}, {stationEn(id)} station
                {jmaUrl && (
                  <>
                    ,{" "}
                    <a href={jmaUrl} target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                      JMA data page
                    </a>
                  </>
                )}
                ).
              </p>
            )}
            {id === "fk" && <p>I travel between Kaohsiung and Fukuoka myself, and this is what I check before every trip.</p>}
            <p>{sunMethodText("en")}</p>
          </>
        ) : ja ? (
          <>
            <p>天気のデータは Open-Meteo（無料のオープンソース気象 API）から取得しています。現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。気象庁の発表ではないので、お出かけ前に最新の予報もあわせてご確認ください。</p>
            {jma && <p>月ごとの平均気温・雨の日数は、気象庁の平年値（{jma.period[0]}〜{jma.period[1]}年、{jma.station}）です。</p>}
            {id === "fk" && <p>私自身が高雄と福岡を行き来していて、出発前にいつも確認している内容です。</p>}
            <p>{sunMethodText("ja")}</p>
          </>
        ) : (
          <>
            <p>天氣資料來自 Open-Meteo（免費的開源氣象 API）：現在的溫度 30 分鐘更新一次，每日預報 3 小時一次。</p>
            {jma && (
              <p>
                每月平均來自日本氣象廳「平年值」（{jma.period[0]}～{jma.period[1]} 年的 30 年平均，{jma.station}測站
                {jmaUrl && (
                  <>
                    ，
                    <a href={jmaUrl} target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                      氣象廳資料頁
                    </a>
                  </>
                )}
                ）。
              </p>
            )}
            {id === "fk" && <p>我自己在高雄跟福岡兩邊跑，這是每次出發前都會查的東西。</p>}
            {id === "fk" && (
              <p>
                還沒訂機票：看今天{" "}
                <Link href="/tools/taiwan-fukuoka" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台灣⇄福岡的直飛班機</Link>
                ；到了要付錢：{" "}
                <Link href="/tools/jpy" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">日幣換匯比價</Link>。
              </p>
            )}
            <p>{sunMethodText("zh-Hant")}</p>
          </>
        )}
      </ToolNote>
    </Shell>
  );
}

const path = (locale: Locale, p: string): Route => (locale === "zh-Hant" ? p : (localeHref(locale, p as Route) as string)) as Route;

/** 側欄（手機在答案下面）：桌機才有的答案摘要、「從台灣飛過去多久」卡、桌機才有的其他城市清單（有即時溫度就附上） */
function CityAside({ id, locale, summary, others }: { id: JpCityId; locale: Locale; summary?: React.ReactNode; others?: { href: Route; label: string; sub?: string; track: string }[] }) {
  const ja = locale === "ja";
  const en = locale === "en";
  return (
    <>
      {summary}
      <CityFlightCard id={id} locale={locale} />
      {others && <AsideLinks title={en ? "Other cities now" : ja ? "ほかの都市のいまの気温" : "其他城市現在幾度"} items={others} cols={2} />}
    </>
  );
}

/** 「幾月去最好」＋「每個月穿什麼」一覽：數字全是從每月資料算出來的（features/japan-weather/lib/city-guide.ts）。外殼的一部分，build 時就畫好 */
function VisitSection({ id, locale }: { id: JpCityId; locale: Locale }) {
  const ja = locale === "ja";
  const en = locale === "en";
  const city = jpCity(id);
  const g = visitGuide(id);
  const t = en ? visitGuideEn(id) : ja ? visitGuideJa(id) : visitGuideZh(id);
  return (
    <section className="mt-14" aria-labelledby={`visit-${id}`}>
      <h2 id={`visit-${id}`} className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
        {en ? `Best time to visit ${city.en}` : ja ? `${city.ja}は何月に行く？` : `${city.zh}幾月去最好 · Best time`}
      </h2>
      <p className="text-[15px] font-light text-(--text) leading-relaxed text-pretty">{t.lead}</p>
      <ul className="mt-3 space-y-1.5 text-sm font-light text-(--muted) leading-relaxed">
        {t.facts.map((f) => (
          <li key={f}>・{f}</li>
        ))}
      </ul>
      <dl className="mt-5 divide-y divide-(--border) border-y border-(--border) text-sm font-light">
        {g.tiers.map((x) => (
          <div key={x.tier} className="flex items-baseline justify-between gap-4 py-2.5">
            <dt className="text-(--text)">{en ? OUTFIT_EN[x.tier]?.tier ?? x.tier : ja ? OUTFIT_JA[x.tier]?.tier ?? x.tier : x.tier}</dt>
            <dd className="shrink-0 font-mono text-xs text-(--muted)">{fmtMonths(x.months, ja, en)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** 福岡自由行幾天（流量待辦）：以景點間的交通時間為基礎的一般建議 */
function TripDays({ locale }: { locale: Locale }) {
  const ja = locale === "ja";
  const en = locale === "en";
  return (
    <section className="mt-14" aria-labelledby="fk-days">
      <h2 id="fk-days" className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
        {en ? "How many days in Fukuoka?" : ja ? "福岡旅行は何日あればいい？" : "福岡自由行要幾天 · How many days"}
      </h2>
      <ul className="space-y-3 text-[15px] font-light text-(--text) leading-relaxed">
        {FUKUOKA_DAYS.map((d) => (
          <li key={d.days}>
            <span className="font-normal">{en ? d.daysEn : ja ? d.daysJa : d.days}</span>
            <span className="text-(--muted)">{en ? ": " : "："}{en ? d.en : ja ? d.ja : d.zh}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
        {en ? "This is a general guide based on travel times between sights; what you want to see will differ. On the arrival and departure days you only get about half a day." : ja ? "景色や食事の好みで変わる一般的な目安です。往復の飛行機は到着日・出発日の半日分を見込んでください。" : "這是依景點之間的交通時間排的一般建議，每個人想逛的東西不同；來回機票的抵達日、離開日各只有半天可以逛。"}
      </p>
    </section>
  );
}

const switchChip = "flex min-h-11 shrink-0 items-center rounded-sm border px-4 text-sm font-light transition-colors";

// 頁首（標題、說明）是 build 時就畫好的外殼；內容讀即時資料，訪客打開時才串流補進來（Cache Components）
function Shell({ id, top, aside, children, locale }: { id: JpCityId; top: React.ReactNode; aside: React.ReactNode; children: React.ReactNode; locale: Locale }) {
  const city = jpCity(id);
  const ja = locale === "ja";
  const en = locale === "en";
  const text = en ? cityPageTextEn(id) : ja ? cityPageTextJa(id) : cityPageText(id);
  const others = JP_WEATHER_CITIES.filter((c) => c.id !== id);
  // 2026-12-07：不用 PageShell 的 narrow（max-w-3xl 會把桌機側欄擠掉）。標題、說明、內容各自收 max-w-3xl，
  // 內容到 ≥1024px 才放寬成雙欄——1024px 以下的寬度、換行跟原本 narrow 一模一樣
  return (
    <PageShell
      locale={locale}
      backHref={(ja ? "/ja/tools" : (toolPath(locale, "/tools") as string)) as Route}
      backLabel={en ? toolUiEn.backToTools : ja ? "旅行ツール一覧" : "返回小工具"}
      eyebrow={text.eyebrow}
      title={<span className="block max-w-3xl">{text.title}</span>}
      intro={<span className="block max-w-3xl">{text.intro}</span>}
    >
      <ToolJsonLd href={`/tools/${city.slug}`} locale={locale} />
      <div className="max-w-3xl lg:max-w-none">
      <AnswerLayout
        asideLabel={en ? "Summary and related" : ja ? "要点と関連ページ" : "重點與相關"}
        top={
          <>
      {/* 其他城市切換（2026-12-02，9 城合成一個入口）：第一顆連到總覽（切換城市、9 城今天溫度一覽），後面是 9 個城市，目前這個不是連結。
          一排可橫向捲動，每顆至少 44px 高；城市頁網址照舊，這排只是換城市的捷徑 */}
      {/* 日本語版だけ（2026-12-14）：答えを都市切り替えの上に出す（390px の第一画面に「いま・今日・今月の気温と服装」を収める） */}
      {ja && <div className="-mb-5">{top}</div>}
      <nav aria-label={en ? "Switch city" : ja ? "都市を切り替える" : "切換城市"} className="filter-scroll -mx-6 mb-8 flex gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <Link href={path(locale, "/tools/japan-weather")} className={`${switchChip} border-(--border) text-(--muted) hover:border-(--accent) hover:text-(--accent)`}>
          {en ? "All 20 cities" : ja ? "20都市まとめ" : "20 城總覽"}
        </Link>
        {JP_WEATHER_CITIES.map((c) =>
          c.id === id ? (
            <span key={c.id} aria-current="page" className={`${switchChip} border-(--accent) bg-(--accent-light) text-(--accent)`}>
              {en ? c.en : ja ? CITY_JA[c.id] : c.zh}
            </span>
          ) : (
            <Link key={c.id} href={path(locale, `/tools/${c.slug}`)} className={`${switchChip} border-(--border) text-(--text) hover:border-(--accent) hover:text-(--accent)`}>
              {en ? c.en : ja ? CITY_JA[c.id] : c.zh}
            </Link>
          ),
        )}
      </nav>
            {!ja && top}
          </>
        }
        aside={aside}
      >
      {children}
      {/* 每個月的穿搭（福岡 TODO V2，2026-11-27；大阪、東京 2026-12-02；新增六城同日）：手機優先，12 顆按鈕每顆至少 44px 高 */}
      <nav aria-label={en ? `${city.en} weather by month` : ja ? `${CITY_JA[id]}の月別の服装` : `${city.zh}每月穿搭`} className="mt-14">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? `${city.en} month by month · what to wear` : ja ? `${CITY_JA[id]}の月別の服装・何月に何を着る？` : `${city.zh}每月穿搭 · 幾月去穿什麼`}</h2>
        <MonthButtons id={id} locale={locale} />
      </nav>
      <VisitSection id={id} locale={locale} />
      {id === "fk" && <TripDays locale={locale} />}
      <div className="mt-14">
        <TripPrepLinks locale={locale} />
      </div>
      <nav aria-label={en ? "Weather in other Japanese cities" : ja ? "ほかの都市の天気と服装" : "其他城市天氣穿搭"} className="mt-2">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{en ? "Other cities · what to wear now" : ja ? "ほかの都市・いま何を着る？" : "其他城市 · 現在穿什麼"}</h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {others.map((c) => (
            <li key={c.id}>
              <Link href={path(locale, `/tools/${c.slug}`)} className="flex min-h-11 items-center justify-center rounded-sm border border-(--border) px-2 text-center text-sm font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent)">
                {en ? `${c.en} weather` : ja ? `${CITY_JA[c.id]}の天気と服装` : `${c.zh}天氣與穿搭`}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      </AnswerLayout>
      </div>
    </PageShell>
  );
}

export default function CityWeatherPage({ id, locale = "zh-Hant" }: { id: JpCityId; locale?: Locale }) {
  const ja = locale === "ja";
  const en = locale === "en";
  return (
    <Suspense
      fallback={
        <Shell
          id={id}
          locale={locale}
          aside={<CityAside id={id} locale={locale} />}
          top={
          /* LCP（2026-12-02）：真正的那段（現在幾度、差幾度、怎麼穿）要等即時天氣才串流進來，而且比說明文字大，LCP 原本被它往後推約 1 秒。
              先放一段同字級、行數不少於它的文字，LCP 在外殼就定下來（福岡手機降速 4 倍 LCP 中位數 2404 → 1832ms） */
          <p className="text-lg font-light text-(--muted) leading-relaxed mb-12">
            {en
              ? `How warm is ${jpCity(id).en} right now, how far is that from Kaohsiung, and what should you wear if you head out now? The latest weather is loading; it usually appears within a second or two, along with the table below.`
              : ja
              ? `${CITY_JA[id]}の今の気温と体感温度、出かけるときの服装の目安を読み込んでいます。最新の天気は通常1〜2秒以内に表示され、下の表も一緒に出ます。`
              : `${jpCity(id).zh}現在幾度、跟高雄差幾度、現在出門該穿什麼，正在讀取最新的天氣，通常不到一兩秒就好，下面的表格也會一起出現。`}
          </p>
          }
        >
          <LoadingBlock label={en ? "Loading the weather…" : ja ? "天気を読み込み中…" : "讀取天氣中…"} minHeight={600} />
        </Shell>
      }
    >
      <CityWeatherContent id={id} locale={locale} />
    </Suspense>
  );
}
