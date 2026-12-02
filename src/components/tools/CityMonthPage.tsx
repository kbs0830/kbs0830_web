import Link from "next/link";
import type { Route } from "next";
import PageShell from "@/components/layout/PageShell";
import JsonLd from "@/components/ui/JsonLd";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import { breadcrumbLd } from "@/lib/site/json-ld";
import { cityMonthInfo, climateSource, MONTHS } from "@/lib/travel/fukuoka-climate";
import { airportLinks, HIGHLIGHT_NOTE, highlightsFor, JMA_BAIU, JMA_SAKURA, jmaNormalsUrl } from "@/lib/travel/city-guide";
import { JP_WEATHER_CITIES, jpCity, type JpCityId } from "@/lib/travel/weather-cities";
import { CITY_JA, cityMonthInfoJa } from "@/lib/travel/climate-ja";
import { localeHref, type Locale } from "@/lib/i18n/config";

// 大阪、東京每月天氣與穿搭（流量待辦，2026-12-02）：/tools/osaka-weather/3、/tools/tokyo-weather/12，各 12 頁。
// 照福岡每月頁（app/(zh)/tools/fukuoka-weather/[month]/page.tsx）的做法：第一句就是答案，數字來自 climate-data.json（Open-Meteo 近 10 年平均，不是預報）。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const navItem = "inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors";
export const monthHref = (id: JpCityId, m: number, locale: Locale = "zh-Hant") => localeHref(locale, `/tools/${jpCity(id).slug}/${m}` as Route);

const monthBtn = "flex min-h-11 items-center justify-center rounded-sm border border-(--border) text-sm font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent)";

/** 12 個月的按鈕（2026-12-02 手機優先：每顆至少 44px 高、4 欄；目前這個月不是連結）。城市頁跟月份頁共用 */
export function MonthButtons({ id, locale = "zh-Hant", current }: { id: JpCityId; locale?: Locale; current?: number }) {
  const ja = locale === "ja";
  return (
    <ul className="grid grid-cols-4 gap-2 sm:grid-cols-6">
      {MONTHS.map((m) => (
        <li key={m}>
          {m === current ? (
            <span aria-current="page" className={`${monthBtn} border-(--accent) bg-(--accent-light) text-(--accent)`}>
              {ja ? `${m}月` : `${m} 月`}
            </span>
          ) : (
            <Link href={monthHref(id, m, locale)} className={monthBtn}>
              {ja ? `${m}月` : `${m} 月`}
            </Link>
          )}
        </li>
      ))}
    </ul>
  );
}

/** 「這個月的特色」：只寫每年固定的活動日期，花期、紅葉、梅雨寫「通常」（資料在 lib/travel/city-guide.ts）。沒有資料的月份什麼都不畫 */
export function MonthHighlights({ id, month, locale = "zh-Hant" }: { id: JpCityId; month: number; locale?: Locale }) {
  const list = highlightsFor(id, month);
  if (list.length === 0) return null;
  const ja = locale === "ja";
  return (
    <section className="mb-10" aria-labelledby="month-highlights">
      <h2 id="month-highlights" className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
        {ja ? "この月の見どころ" : "這個月的特色 · Highlights"}
      </h2>
      <ul className="space-y-1.5 text-[15px] font-light text-(--text) leading-relaxed">
        {list.map((x) => (
          <li key={x.zh}>・{ja ? x.ja : x.zh}</li>
        ))}
      </ul>
      <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
        {ja ? HIGHLIGHT_NOTE.ja : HIGHLIGHT_NOTE.zh}
        {ja ? "出典：" : "出處："}
        <a href={JMA_SAKURA.url} target="_blank" rel="noopener noreferrer" className={link}>
          {JMA_SAKURA.label}
        </a>
        {"、"}
        <a href={JMA_BAIU.url} target="_blank" rel="noopener noreferrer" className={link}>
          {JMA_BAIU.label}
        </a>
        {ja ? "。" : "。"}
      </p>
    </section>
  );
}

/** 「桃園飛札幌多久」：連到機場距離頁（日文頁連日本發的那幾條） */
export function AirportLinks({ id, locale = "zh-Hant" }: { id: JpCityId; locale?: Locale }) {
  const ja = locale === "ja";
  const list = airportLinks(id, ja);
  if (list.length === 0) return null;
  return (
    <nav aria-label={ja ? "フライト時間" : "飛行時間"} className="mb-10">
      <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{ja ? "台湾との飛行時間" : "從台灣飛過去 · Flight time"}</h2>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {list.map((a) => (
          <li key={a.slug}>
            <Link href={localeHref(locale, `/tools/airport-distance/${a.slug}` as Route)} className={navItem}>
              {ja ? `${a.label}：${a.time}` : `${a.label}：${a.time}`}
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
  return (
    <nav aria-label={ja ? "ほかの都市の同じ月" : "其他城市同月份"} className="mb-10">
      <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{ja ? `ほかの都市・${month}月` : `其他城市 · ${month} 月`}</h2>
      <ul className="flex flex-wrap gap-x-4 gap-y-1">
        {others.map((c) => (
          <li key={c.id}>
            <Link href={monthHref(c.id, month, locale)} className={navItem}>
              {ja ? `${CITY_JA[c.id]}の${month}月の天気と服装` : `${c.zh} ${month} 月天氣與穿搭`}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export default function CityMonthPage({ id, month, locale = "zh-Hant" }: { id: JpCityId; month: number; locale?: Locale }) {
  if (locale === "ja") return <CityMonthPageJa id={id} month={month} />;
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

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">穿什麼 · What to wear</h2>
        <ul className="space-y-1.5 text-[15px] font-light text-(--text) leading-relaxed">
          {i.outfit.items.map((x) => (
            <li key={x}>・{x}</li>
          ))}
        </ul>
        {i.rainNote && <p className="mt-4 text-sm font-light text-(--muted) leading-relaxed">{i.rainNote}</p>}
      </section>

      <p className="text-sm font-light text-(--muted) leading-relaxed mb-10">
        {jmaCity ? `這是日本氣象廳 ${src.period[0]}～${src.period[1]} 年的月平均（平年值），不是預報。` : "這是近 10 年的月平均，不是預報。"}要出發了，看{" "}
        <Link href={base as Route} className={link}>
          {city.zh}現在幾度、接下來幾天的預報與穿搭
        </Link>
        。
      </p>

      <MonthHighlights id={id} month={month} />

      <AirportLinks id={id} />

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
      </ToolNote>
    </PageShell>
  );
}

// 日本語版（2026-12-02 日文版第一階段）：数字は中国語版と同じ cityMonthInfo()、文章は lib/travel/climate-ja.ts
function CityMonthPageJa({ id, month }: { id: JpCityId; month: number }) {
  const city = jpCity(id);
  const name = CITY_JA[id];
  const i = cityMonthInfoJa(id, month)!;
  const c = i.city;
  const k = i.kaohsiung;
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
      <p className="text-lg font-light text-(--text) leading-relaxed mb-10">{i.answer}</p>

      <dl className="grid grid-cols-2 sm:grid-cols-4 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden mb-10">
        {[
          ["平均最高気温", `${c.high}°C`, `高雄 ${k.high}°C`],
          ["平均最低気温", `${c.low}°C`, `高雄 ${k.low}°C`],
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

      <section className="mb-10">
        <h2 className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">何を着る？</h2>
        <ul className="space-y-1.5 text-[15px] font-light text-(--text) leading-relaxed">
          {i.outfit.items.map((x) => (
            <li key={x}>・{x}</li>
          ))}
        </ul>
        {i.rainNote && <p className="mt-4 text-sm font-light text-(--muted) leading-relaxed">{i.rainNote}</p>}
      </section>

      <p className="text-sm font-light text-(--muted) leading-relaxed mb-10">
        {jmaCity ? `これは気象庁の平年値（${src.period[0]}〜${src.period[1]}年の30年平均）で、予報ではありません。` : "これは過去10年の月平均で、予報ではありません。"}出発が近いときは、
        <Link href={base} className={`mx-1 ${link}`}>
          {name}のいまの気温と、これから数日の予報・服装
        </Link>
        をご覧ください。
      </p>

      <MonthHighlights id={id} month={month} locale="ja" />

      <AirportLinks id={id} locale="ja" />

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
          { q: `${name}の${month}月の平均気温は？`, a: `${src.period[0]}〜${src.period[1]}年の月平均${jmaCity ? `（気象庁の平年値、${src.station}）` : ""}で、${name}の${month}月は平均最高 ${c.high}°C、平均最低 ${c.low}°C。同じ月の高雄（台湾）は平均最高 ${k.high}°C、平均最低 ${k.low}°C${jmaCity ? "（Open-Meteo の過去10年平均）" : ""}です。過去の平均で、予報ではありません。`, ...(jmaUrl && { source: { label: `気象庁：平年値（${src.station}）`, url: jmaUrl } }) },
          { q: `${name}の${month}月は雨が多い？`, a: `${name}の${month}月は、日降水量1mm以上の日が平均で約 ${c.rainyDays} 日あります。${i.rainNote ?? ""}`.trim() },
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
              比較に使っている高雄の数字は Open-Meteo の過去10年平均です（出典が違うので1〜2度の差は普通です）。服装は、平均最高・最低気温の区間ごとに決めた一般的な目安で、寒がりか暑がりかは人によって違います。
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
      </ToolNote>
    </PageShell>
  );
}

const SOURCE_JA = "Open-Meteo の過去天気 API（ERA5 再解析）";
