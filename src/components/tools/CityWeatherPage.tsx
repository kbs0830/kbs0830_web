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

// 福岡／大阪／東京共用的「現在去○○要穿什麼」頁（福岡 2026-11-24 TODO J4；大阪、東京 2026-12-02 流量待辦）。
// 現在的溫度跟頁尾時鐘旁的天氣同一份（30 分鐘快取、一次請求），這幾天的最高／最低三個城市一起抓（3 小時快取）。
// 都是伺服器端抓，訪客的瀏覽器不連第三方。穿著建議的規則只有一份：lib/live/weather.ts 的 clothingAdvice。

// 日本中午 12 點＝UTC 凌晨 3 點，同一天，getUTCDay 就是當地星期幾
const dayLabel = (date: string) =>
  `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}（${"日一二三四五六"[new Date(`${date}T12:00:00+09:00`).getUTCDay()]}）`;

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

async function CityWeatherContent({ id }: { id: JpCityId }) {
  await connection(); // Cache Components：下面讀的都是即時資料
  const city = jpCity(id);
  const [now, days] = await Promise.all([getWeather(), getJapanForecast(id)]);
  const kh = now?.value.find((c) => c.id === "kh");
  const here = now?.value.find((c) => c.id === id);
  const diff = kh && here ? kh.temp - here.temp : null;
  // 福岡頁的句子照舊；大阪、東京多一句體感（Open-Meteo 的 apparent_temperature）
  const showFeels = id !== "fk";

  return (
    <Shell id={id}>
      {here ? (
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
          <SectionHeading en="Next days">{city.zh}這幾天</SectionHeading>
          <div className="overflow-x-auto">
            <table className="w-full text-sm font-light">
              <thead>
                <tr className="text-[11px] text-(--muted) font-mono tracking-wide text-left border-b border-(--border)">
                  <th className="py-2 pr-3 font-normal">日期</th>
                  <th className="py-2 pr-3 font-normal whitespace-nowrap">天氣</th>
                  <th className="py-2 pr-3 font-normal">最高／最低</th>
                  <th className="py-2 font-normal">怎麼穿</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-(--border)">
                {days.value.map((d) => (
                  <tr key={d.date}>
                    <td className="py-3 pr-3 font-mono text-(--text) whitespace-nowrap">{dayLabel(d.date)}</td>
                    {/* nowrap：天氣最多兩個字（晴、多雲、雷雨），手機上表格自動排版會把這欄壓成一個字寬（2026-12-01 掃描：「多／雲」） */}
                    <td className="py-3 pr-3 text-(--text) whitespace-nowrap">{d.label}</td>
                    <td className="py-3 pr-3 font-mono text-(--text) whitespace-nowrap">
                      {d.max}° / {d.min}°
                    </td>
                    <td className="py-3 text-(--text)">
                      白天{clothingAdvice(d.max)}
                      {clothingAdvice(d.min) !== clothingAdvice(d.max) && <span className="block text-xs text-(--muted)">早晚：{clothingAdvice(d.min)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <ToolFaq href={`/tools/${jpCity(id).slug}`} />
      <ToolNote>
        <p>天氣資料來自 Open-Meteo（免費的開源氣象 API）：現在的溫度 30 分鐘更新一次，每日預報 3 小時一次。</p>
        {id === "fk" && <p>我自己在高雄跟福岡兩邊跑，這是每次出發前都會查的東西。</p>}
      </ToolNote>
    </Shell>
  );
}

// 頁首（標題、說明）是 build 時就畫好的外殼；內容讀即時資料，訪客打開時才串流補進來（Cache Components）
function Shell({ id, children }: { id: JpCityId; children: React.ReactNode }) {
  const city = jpCity(id);
  const text = cityPageText(id);
  const others = JP_WEATHER_CITIES.filter((c) => c.id !== id);
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow={text.eyebrow} title={<>{text.title}</>} intro={text.intro}>
      <ToolJsonLd href={`/tools/${city.slug}`} />
      {children}
      {/* 每個月的穿搭（福岡 TODO V2，2026-11-27；大阪、東京 2026-12-02）：三個城市都有近 10 年月平均 */}
      <nav aria-label={`${city.zh}每月穿搭`} className="mt-14">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{city.zh}每月穿搭 · 幾月去穿什麼</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {MONTHS.map((m) => (
            <li key={m}>
              <Link href={`/tools/${city.slug}/${m}` as Route} className="inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors">
                {m} 月
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-label="其他城市天氣穿搭" className="mt-14">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">其他城市 · 現在穿什麼</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {others.map((c) => (
            <li key={c.id}>
              <Link href={`/tools/${c.slug}` as Route} className="inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors">
                {c.zh}天氣與穿搭
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </PageShell>
  );
}

export default function CityWeatherPage({ id }: { id: JpCityId }) {
  return (
    <Suspense
      fallback={
        <Shell id={id}>
          {/* LCP（2026-12-02）：真正的那段（現在幾度、差幾度、怎麼穿）要等即時天氣才串流進來，而且比說明文字大，LCP 原本被它往後推約 1 秒。
              先放一段同字級、行數不少於它的文字，LCP 在外殼就定下來（福岡手機降速 4 倍 LCP 中位數 2404 → 1832ms） */}
          <p className="text-lg font-light text-(--muted) leading-relaxed mb-12">
            {jpCity(id).zh}現在幾度、跟高雄差幾度、現在出門該穿什麼，正在讀取最新的天氣，通常不到一兩秒就好，下面的表格也會一起出現。
          </p>
          <LoadingBlock label="讀取天氣中…" minHeight={600} />
        </Shell>
      }
    >
      <CityWeatherContent id={id} />
    </Suspense>
  );
}
