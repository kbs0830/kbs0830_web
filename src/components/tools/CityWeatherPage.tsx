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
import { clothingAdvice, getJapanForecast, getWeather } from "@/lib/live/weather";
import { MONTHS } from "@/lib/travel/fukuoka-climate";
import { JP_WEATHER_CITIES, jpCity, type JpCityId } from "@/lib/travel/weather-cities";
import { CITY_JA, clothingAdviceJa, weatherJa } from "@/lib/travel/climate-ja";
import { localeHref, type Locale } from "@/lib/i18n/config";

// 福岡／大阪／東京共用的「現在去○○要穿什麼」頁（福岡 2026-11-24 TODO J4；大阪、東京 2026-12-02 流量待辦）。
// 現在的溫度跟頁尾時鐘旁的天氣同一份（30 分鐘快取、一次請求），這幾天的最高／最低三個城市一起抓（3 小時快取）。
// 都是伺服器端抓，訪客的瀏覽器不連第三方。穿著建議的規則只有一份：lib/live/weather.ts 的 clothingAdvice。

// 日本中午 12 點＝UTC 凌晨 3 點，同一天，getUTCDay 就是當地星期幾
const dayLabel = (date: string, ja = false) =>
  `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}（${(ja ? "日月火水木金土" : "日一二三四五六")[new Date(`${date}T12:00:00+09:00`).getUTCDay()]}）`;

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
    intro: `${name}はいま何度で、高雄（台湾）と何度違うか。これから数日は何を着ればいいか。台湾の人の体感（やや寒がり）で書いた目安です。`,
    eyebrow: `Tools · ${jpCity(id).en} 天気`,
  };
}

async function CityWeatherContent({ id, locale }: { id: JpCityId; locale: Locale }) {
  await connection(); // Cache Components：下面讀的都是即時資料
  const city = jpCity(id);
  const [now, days] = await Promise.all([getWeather(), getJapanForecast(id)]);
  const kh = now?.value.find((c) => c.id === "kh");
  const here = now?.value.find((c) => c.id === id);
  const diff = kh && here ? kh.temp - here.temp : null;
  // 福岡頁的句子照舊；大阪、東京多一句體感（Open-Meteo 的 apparent_temperature）
  const showFeels = id !== "fk";
  const ja = locale === "ja";
  const nameJa = CITY_JA[id];

  return (
    <Shell id={id} locale={locale}>
      {ja ? (
        here ? (
          <p className="text-lg font-light text-(--text) leading-relaxed mb-12">
            {nameJa}はいま <span className="font-mono text-(--accent)">{here.temp}°C</span>（{weatherJa(here.label)}）
            {showFeels && (
              <>
                、体感は <span className="font-mono">{here.feels}°C</span>
              </>
            )}
            {diff != null && kh && (
              <>
                。高雄（台湾）は <span className="font-mono">{kh.temp}°C</span>
                {diff > 0 ? `で、${nameJa}のほうが ${diff} 度低いです` : diff < 0 ? `で、${nameJa}のほうが ${-diff} 度高いです` : "で、同じ気温です"}
              </>
            )}
            。いま出かけるなら：{clothingAdviceJa(here.temp)}。
          </p>
        ) : (
          <p className="text-sm text-(--muted) font-light mb-12">いまの天気を取得できませんでした。</p>
        )
      ) : here ? (
        <p className="text-lg font-light text-(--text) leading-relaxed mb-12">
          {city.zh}現在 <span className="font-mono text-(--accent)">{here.temp}°C</span>（{here.label}）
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
        <p className="text-sm text-(--muted) font-light mb-12">現在的天氣暫時讀不到。</p>
      )}

      {days && (
        <section>
          <SectionHeading en={ja ? undefined : "Next days"}>{ja ? `${nameJa}のこれから数日` : `${city.zh}這幾天`}</SectionHeading>
          <div className="overflow-x-auto">
            <table className="w-full text-sm font-light">
              <thead>
                <tr className="text-[11px] text-(--muted) font-mono tracking-wide text-left border-b border-(--border)">
                  <th className="py-2 pr-3 font-normal">{ja ? "日付" : "日期"}</th>
                  <th className="py-2 pr-3 font-normal whitespace-nowrap">{ja ? "天気" : "天氣"}</th>
                  <th className="py-2 pr-3 font-normal">{ja ? "最高／最低" : "最高／最低"}</th>
                  <th className="py-2 font-normal">{ja ? "服装" : "怎麼穿"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--border)">
                {days.value.map((d) => (
                  <tr key={d.date}>
                    <td className="py-3 pr-3 font-mono text-(--text) whitespace-nowrap">{dayLabel(d.date, ja)}</td>
                    {/* nowrap：天氣最多兩個字（晴、多雲、雷雨），手機上表格自動排版會把這欄壓成一個字寬（2026-12-01 掃描：「多／雲」） */}
                    <td className="py-3 pr-3 text-(--text) whitespace-nowrap">{ja ? weatherJa(d.label) : d.label}</td>
                    <td className="py-3 pr-3 font-mono text-(--text) whitespace-nowrap">
                      {d.max}° / {d.min}°
                    </td>
                    <td className="py-3 text-(--text)">
                      {ja ? `日中：${clothingAdviceJa(d.max)}` : <>白天{clothingAdvice(d.max)}</>}
                      {clothingAdvice(d.min) !== clothingAdvice(d.max) && <span className="block text-xs text-(--muted)">{ja ? `朝晩：${clothingAdviceJa(d.min)}` : `早晚：${clothingAdvice(d.min)}`}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ToolFaq href={`/tools/${jpCity(id).slug}`} locale={locale} />
      <ToolNote locale={locale}>
        {ja ? (
          <>
            <p>天気のデータは Open-Meteo（無料のオープンソース気象 API）から取得しています。現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。気象庁の発表ではないので、お出かけ前に最新の予報もあわせてご確認ください。</p>
            {id === "fk" && <p>私自身が高雄と福岡を行き来していて、出発前にいつも確認している内容です。</p>}
          </>
        ) : (
          <>
            <p>天氣資料來自 Open-Meteo（免費的開源氣象 API）：現在的溫度 30 分鐘更新一次，每日預報 3 小時一次。</p>
            {id === "fk" && <p>我自己在高雄跟福岡兩邊跑，這是每次出發前都會查的東西。</p>}
            {id === "fk" && (
              <p>
                還沒訂機票：看今天{" "}
                <Link href="/tools/taiwan-fukuoka" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">台灣⇄福岡的直飛班機</Link>
                ；到了要付錢：{" "}
                <Link href="/tools/jpy" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">日幣換匯比價</Link>。
              </p>
            )}
          </>
        )}
      </ToolNote>
    </Shell>
  );
}

// 頁首（標題、說明）是 build 時就畫好的外殼；內容讀即時資料，訪客打開時才串流補進來（Cache Components）
function Shell({ id, children, locale }: { id: JpCityId; children: React.ReactNode; locale: Locale }) {
  const city = jpCity(id);
  const ja = locale === "ja";
  const text = ja ? cityPageTextJa(id) : cityPageText(id);
  const others = JP_WEATHER_CITIES.filter((c) => c.id !== id);
  const path = (p: string) => (ja ? localeHref("ja", p as Route) : (p as Route));
  return (
    <PageShell locale={locale} narrow backHref={ja ? "/ja/tools" : "/tools"} backLabel={ja ? "旅行ツール一覧" : "返回小工具"} eyebrow={text.eyebrow} title={<>{text.title}</>} intro={text.intro}>
      <ToolJsonLd href={`/tools/${city.slug}`} locale={locale} />
      {children}
      {/* 每個月的穿搭（福岡 TODO V2，2026-11-27；大阪、東京 2026-12-02）：三個城市都有近 10 年月平均 */}
      <nav aria-label={ja ? `${CITY_JA[id]}の月別の服装` : `${city.zh}每月穿搭`} className="mt-14">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{ja ? `${CITY_JA[id]}の月別の服装・何月に何を着る？` : `${city.zh}每月穿搭 · 幾月去穿什麼`}</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {MONTHS.map((m) => (
            <li key={m}>
              <Link href={path(`/tools/${city.slug}/${m}`)} className="inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors">
                {ja ? `${m}月` : `${m} 月`}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label={ja ? "ほかの都市の天気と服装" : "其他城市天氣穿搭"} className="mt-14">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{ja ? "ほかの都市・いま何を着る？" : "其他城市 · 現在穿什麼"}</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {others.map((c) => (
            <li key={c.id}>
              <Link href={path(`/tools/${c.slug}`)} className="inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors">
                {ja ? `${CITY_JA[c.id]}の天気と服装` : `${c.zh}天氣與穿搭`}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </PageShell>
  );
}

export default function CityWeatherPage({ id, locale = "zh-Hant" }: { id: JpCityId; locale?: Locale }) {
  const ja = locale === "ja";
  return (
    <Suspense
      fallback={
        <Shell id={id} locale={locale}>
          {/* LCP（2026-12-02）：真正的那段（現在幾度、差幾度、怎麼穿）要等即時天氣才串流進來，而且比說明文字大，LCP 原本被它往後推約 1 秒。
              先放一段同字級、行數不少於它的文字，LCP 在外殼就定下來（福岡手機降速 4 倍 LCP 中位數 2404 → 1832ms） */}
          <p className="text-lg font-light text-(--muted) leading-relaxed mb-12">
            {ja
              ? `${CITY_JA[id]}はいま何度で、高雄（台湾）と何度違うか、いま何を着て出かければいいか。最新の天気を読み込んでいます。たいてい1〜2秒以内に表示され、下の表も一緒に出ます。`
              : `${jpCity(id).zh}現在幾度、跟高雄差幾度、現在出門該穿什麼，正在讀取最新的天氣，通常不到一兩秒就好，下面的表格也會一起出現。`}
          </p>
          <LoadingBlock label={ja ? "天気を読み込み中…" : "讀取天氣中…"} minHeight={600} />
        </Shell>
      }
    >
      <CityWeatherContent id={id} locale={locale} />
    </Suspense>
  );
}
