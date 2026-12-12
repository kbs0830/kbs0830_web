import Link from "next/link";
import type { Route } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import Phrase from "@/shared/ui/Phrase";
import SkiRetryButton from "@/features/ski-weather/components/SkiRetryButton";
import { twStamp } from "@/shared/format";
import SortableList from "@/shared/ui/SortableList";
import SortableTable from "@/shared/ui/SortableTable";
import type { SortOption } from "@/shared/ui/SortControl";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import JsonLd from "@/shared/ui/JsonLd";
import { breadcrumbLd, webApplicationLd } from "@/shared/site/json-ld";
import { getAllSkiWeather, getSkiWeather, snow3, type SkiWeather } from "@/features/ski-weather/lib/ski-weather";
import { SKI_RESORTS, skiAdvice, skiPath, skiResort, type SkiResort, type SkiResortId } from "@/features/ski-weather/lib/ski-resorts";
import { skiResortFaq } from "@/features/ski-weather/lib/ski-faq";
import { routeInfo } from "@/features/airport-distance/lib/popular-routes";
import { MONTH_SHORT_EN, weatherEn } from "@/features/japan-weather/lib/city-guide-en";
import { jpCity } from "@/shared/registry/weather-cities";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";
import { localeHref, type Locale } from "@/shared/i18n/config";

// 滑雪場天氣（流量第二輪④，2026-12-02）：/tools/ski-weather 總覽＋每個雪場一頁。
// 手機第一屏就是「現在幾度、未來 3 天降雪幾 cm」。即時資料在 features/ski-weather/lib/ski-weather.ts（山上座標＋取樣海拔）。
// 只有中文＋英文；沿用 9 城天氣的版面（PageShell、SectionHeading、ToolNote、ToolFaq），不動 CityWeatherPage。

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const navItem = "inline-block py-1.5 text-sm font-light text-(--muted) hover:text-(--accent) transition-colors";
const h2 = "mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase";

const dayLabel = (date: string, en: boolean) => {
  const dow = new Date(`${date}T12:00:00+09:00`).getUTCDay();
  const m = Number(date.slice(5, 7));
  const d = Number(date.slice(8, 10));
  return en ? `${MONTH_SHORT_EN[m - 1]} ${d} (${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dow]})` : `${m}/${d}（${"日一二三四五六"[dow]}）`;
};

const path = (locale: Locale, p: string): Route => (locale === "en" ? (localeHref(locale, p as Route) as string) : p) as Route;
const name = (r: SkiResort, en: boolean) => (en ? r.en : r.zh);

/** 「12/13 01:38」（台灣時間） */
const stamp = (ms: number) => twStamp(ms).slice(5).replace("-", "/");

/** 資料時間；抓不到新資料而在顯示舊資料時換成醒目的說明＋重試 */
function DataTime({ at, stale, locale }: { at: number; stale: boolean; locale: Locale }) {
  const en = locale === "en";
  if (!stale) {
    return <p className="mb-6 text-xs font-light text-(--muted)">{en ? `Data time ${stamp(at)} (Taiwan time)` : `資料時間 ${stamp(at)}（台灣時間）`}</p>;
  }
  return (
    <div role="status" className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-l-2 border-(--warn) pl-4">
      <p className="text-sm font-light text-(--text) leading-relaxed">
        {en ? `Last successful update ${stamp(at)} (Taiwan time). The latest forecast could not be fetched just now, so this is the previous data.` : `上次成功 ${stamp(at)}（台灣時間）。剛剛抓不到最新預報，先顯示這份舊資料。`}
      </p>
      <SkiRetryButton label={en ? "Try again" : "重試"} busyLabel={en ? "Trying…" : "重試中…"} />
    </div>
  );
}

/** 完全沒有資料可以顯示：說明、重試、官方雪場連結（不寫「卡片右上會標資料時間」這類畫面上不存在的東西） */
function Unavailable({ resorts, locale }: { resorts: SkiResort[]; locale: Locale }) {
  const en = locale === "en";
  return (
    <div role="status" className="mb-10 rounded-sm border border-(--border) px-4 py-4">
      <p className="text-[15px] font-light text-(--text) leading-relaxed">
        {en ? "The weather data source is not responding and there is no earlier copy to show yet. It is not a problem with your connection." : "天氣資料來源暫時沒有回應，也還沒有可以顯示的舊資料，不是你的網路問題。"}
      </p>
      <p className="mt-1 text-xs font-light text-(--muted) leading-relaxed">{en ? "The server asks again at most every 5 minutes. Check the resort's own site for current conditions in the meantime." : "伺服器最多每 5 分鐘重新問一次；等待時請先看雪場官網的雪況。"}</p>
      <div className="mt-3">
        <SkiRetryButton label={en ? "Try again" : "重試"} busyLabel={en ? "Trying…" : "重試中…"} />
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4">
        {resorts.map((r) => (
          <li key={r.id}>
            <a href={r.official.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-flex min-h-11 items-center text-sm font-light`}>
              {en ? r.official.label.en : r.official.label.zh}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** 載入中的骨架（取代整屏一行字）：形狀接近實際內容，資料進來時不會跳 */
function Skeleton({ kind, locale }: { kind: "overview" | "resort"; locale: Locale }) {
  const en = locale === "en";
  const bar = "rounded-sm bg-(--surface) animate-pulse motion-reduce:animate-none";
  return (
    <div aria-busy="true" role="status" aria-label={en ? "Loading the weather…" : "讀取天氣中…"}>
      {kind === "overview" ? (
        <div className="space-y-3">
          {SKI_RESORTS.map((r) => (
            <div key={r.id} className={`${bar} h-[150px]`} />
          ))}
        </div>
      ) : (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3">
            <div className={`${bar} h-24`} />
            <div className={`${bar} h-24`} />
          </div>
          <div className={`${bar} mb-10 h-14`} />
          <div className="space-y-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className={`${bar} h-12`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** 4 個雪場共用：頁尾的「其他雪場」＋ 回總覽 */
function OtherResorts({ current, locale }: { current?: SkiResortId; locale: Locale }) {
  const en = locale === "en";
  return (
    <nav aria-label={en ? "Other ski resorts" : "其他雪場"} className="mt-14">
      <h2 className={h2}>{en ? "Other resorts · weather now" : "其他雪場 · 現在天氣"}</h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {SKI_RESORTS.filter((r) => r.id !== current).map((r) => (
          <li key={r.id}>
            <Link href={path(locale, skiPath(r.id))} className="flex min-h-11 items-center justify-center rounded-sm border border-(--border) px-2 text-center text-sm font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent)">
              {en ? `${r.en} weather` : `${r.zh}天氣`}
            </Link>
          </li>
        ))}
        {current && (
          <li>
            <Link href={path(locale, skiPath())} className="flex min-h-11 items-center justify-center rounded-sm border border-(--border) px-2 text-center text-sm font-light text-(--text) transition-colors hover:border-(--accent) hover:text-(--accent)">
              {en ? "All 4 resorts" : "4 個雪場總覽"}
            </Link>
          </li>
        )}
      </ul>
    </nav>
  );
}

/** 第一屏的兩個大數字：現在幾度＋未來 3 天降雪 */
function Hero({ w, locale }: { w: SkiWeather; locale: Locale }) {
  const en = locale === "en";
  const s = snow3(w);
  return (
    <dl className="mb-6 grid grid-cols-2 gap-px overflow-hidden rounded-sm border border-(--border) bg-(--border)">
      <div className="bg-(--bg) px-4 py-4">
        <dt className="text-[11px] font-mono tracking-wide text-(--muted)">{en ? "Now on the mountain" : "山上現在"}</dt>
        <dd className="mt-1 font-mono text-3xl text-(--accent)">{w.now.temp}°C</dd>
        <dd className="mt-1 text-xs font-light text-(--muted)">
          {en ? `${weatherEn(w.now.label)} · feels ${w.now.feels}°C` : `${w.now.label}・體感 ${w.now.feels}°C`}
        </dd>
      </div>
      <div className="bg-(--bg) px-4 py-4">
        <dt className="text-[11px] font-mono tracking-wide text-(--muted)">{en ? "Snow, next 3 days" : "未來 3 天降雪"}</dt>
        <dd className="mt-1 font-mono text-3xl text-(--text)">{s} cm</dd>
        <dd className="mt-1 text-xs font-light text-(--muted)">{en ? "today to the day after" : "今天～後天合計"}</dd>
      </div>
    </dl>
  );
}

function Shell({ id, locale, children }: { id?: SkiResortId; locale: Locale; children: React.ReactNode }) {
  const en = locale === "en";
  const r = id ? skiResort(id) : undefined;
  const title = r ? (en ? `${r.en} weather & snow forecast` : `${r.zh}滑雪場天氣・降雪預報`) : en ? "Japan ski resort weather & snowfall" : "日本滑雪場天氣・降雪預報";
  const intro = r
    ? en
      ? `Temperature on the mountain at ${r.en} right now, the snowfall forecast for the next few days, what to wear and when the season runs. The advice is cautious and general.`
      : `${r.zh}山上現在幾度、這幾天會下多少雪，怎麼穿、雪季幾月、從台灣怎麼去。建議是保守的大方向。`
    : en
      ? "Mountain temperature and the next 3 days' snowfall for Niseko, Hakuba, Zao and Karuizawa, one page for each resort."
      : "二世谷、白馬、藏王、輕井澤：山上現在幾度、未來 3 天降雪幾 cm，每個雪場各一頁。";
  return (
    <PageShell locale={locale} narrow backHref={toolPath(locale, "/tools")} backLabel={en ? toolUiEn.backToTools : "返回小工具"} eyebrow={en ? "Tools · Ski Weather" : "Tools · Ski Weather"} title={en ? <>{title}</> : <Phrase>{title}</Phrase>} intro={intro}>
      {r ? (
        <>
          <JsonLd data={webApplicationLd({ name: title, description: intro, path: path(locale, skiPath(id)), ...(en && { inLanguage: "en" }) })} />
          <JsonLd
            data={breadcrumbLd([
              { name: en ? "Home" : "首頁", path: en ? "/en" : "" },
              { name: en ? "Tools" : "小工具", path: toolPath(locale, "/tools") },
              { name: en ? "Ski Weather" : "滑雪場天氣", path: path(locale, skiPath()) },
              { name: en ? r.en : r.zh, path: path(locale, skiPath(id)) },
            ])}
          />
        </>
      ) : (
        <ToolJsonLd href={skiPath()} locale={locale} />
      )}
      {children}
    </PageShell>
  );
}

function DataNote({ locale, resort }: { locale: Locale; resort?: SkiResort }) {
  const en = locale === "en";
  return (
    <ToolNote locale={locale}>
      {en ? (
        <>
          <p>Weather data comes from Open-Meteo, a free open-source weather API, refreshed about once an hour. It is a forecast model, not an official resort or Japan Meteorological Agency forecast, and it is not the snow depth on the ground: check the resort&rsquo;s own snow report and the latest forecast before you go.</p>
          <p>
            The temperature is for a point on the mountain: the coordinates and sampling elevation are given on each page{resort ? ` (${resort.point.en}; about ${resort.lat}°N, ${resort.lon}°E)` : ""}. The elevation is a rough mid-mountain setting rather than an official station, and different parts of a resort can differ by several degrees. Monthly averages are not shown because there is no Japan Meteorological Agency station on these slopes, and I would rather leave it out than use town numbers that would mislead.
          </p>
          <p>Season ranges are for a typical year and are not this year&rsquo;s opening dates; the resort&rsquo;s official site always wins.</p>
        </>
      ) : (
        <>
          <p>天氣資料來自 Open-Meteo（免費的開源氣象 API），約每小時更新一次。這是預報模式的數字，不是雪場或日本氣象廳的官方預報，降雪量也不是現場的積雪深度；出發前請看雪場官網的雪況公告與最新預報。</p>
          <p>
            氣溫是山上某一點的數字，座標與取樣海拔寫在每個雪場頁{resort ? `（${resort.point.zh}；座標約北緯 ${resort.lat}°、東經 ${resort.lon}°）` : ""}。取樣海拔是依雪場山腰概略設定的，不是官方測站，雪場高處與低處可能差好幾度。這裡不放每月平均：這些雪場附近沒有氣象廳測站，拿市區的數字會誤導，寧可不放。
          </p>
          <p>雪季是一般年份的大約範圍，不是今年的開放日，一切以各雪場官網為準。</p>
        </>
      )}
    </ToolNote>
  );
}

// 排序（2026-12-02，使用者要求所有排名清單都能切換方向）
type ResortSort = "rec" | "temp" | "snow" | "elev";
const resortSortOptions = (en: boolean): SortOption<ResortSort>[] => [
  { key: "rec", label: en ? "Suggested order" : "預設順序", asc: en ? "Default" : "預設在前", desc: en ? "Reversed" : "反過來" },
  { key: "temp", label: en ? "Temperature now" : "現在氣溫", asc: en ? "Coldest first" : "低 → 高", desc: en ? "Warmest first" : "高 → 低" },
  { key: "snow", label: en ? "3-day snowfall" : "3 天降雪", asc: en ? "Least first" : "少 → 多", desc: en ? "Most first" : "多 → 少" },
  { key: "elev", label: en ? "Elevation" : "海拔", asc: en ? "Lowest first" : "低 → 高", desc: en ? "Highest first" : "高 → 低" },
];
type DaySort = "date" | "max" | "snow";
const daySortOptions = (en: boolean): SortOption<DaySort>[] => [
  { key: "date", label: en ? "Date" : "日期", asc: en ? "Earliest first" : "早 → 晚", desc: en ? "Latest first" : "晚 → 早" },
  { key: "max", label: en ? "High temperature" : "最高溫", asc: en ? "Coldest first" : "低 → 高", desc: en ? "Warmest first" : "高 → 低" },
  { key: "snow", label: en ? "Snowfall" : "降雪", asc: en ? "Least first" : "少 → 多", desc: en ? "Most first" : "多 → 少" },
];

// ── 總覽 ──
async function OverviewContent({ locale }: { locale: Locale }) {
  await connection(); // Cache Components：下面讀的都是即時資料
  const en = locale === "en";
  const all = await getAllSkiWeather();
  const maxSnow = all ? Math.max(...SKI_RESORTS.map((r) => snow3(all.value[r.id]))) : 0;
  // 一句結論（2026-12-03，UX 健檢包 C）：從即時資料用模板算，沒有降雪就改講最冷的雪場
  const topSnow = all ? SKI_RESORTS.filter((r) => snow3(all.value[r.id]) === maxSnow) : [];
  const coldest = all ? SKI_RESORTS.toSorted((a, b) => all.value[a.id].now.temp - all.value[b.id].now.temp)[0] : null;
  return (
    <Shell locale={locale}>
      {all && coldest && (
        <p className="mb-6 border-l-2 border-(--accent) pl-4 text-lg font-light leading-relaxed text-(--text) sm:pl-6 sm:text-xl">
          {maxSnow > 0 ? (
            en ? (
              <>
                Most snow in the next 3 days: <strong className="font-normal text-(--accent)">{topSnow.map((r) => r.en).join(" & ")}</strong>, about {maxSnow} cm. The coldest mountain right now is {coldest.en} at {all.value[coldest.id].now.temp}°C.
              </>
            ) : (
              <>
                未來 3 天雪最多的是 <strong className="font-normal text-(--accent)">{topSnow.map((r) => r.zh).join("、")}</strong>，約 {maxSnow} cm；現在山上最冷的是{coldest.zh} {all.value[coldest.id].now.temp}°C。
              </>
            )
          ) : en ? (
            <>No notable snow is forecast at any of the four resorts in the next 3 days. The coldest mountain right now is {coldest.en} at {all.value[coldest.id].now.temp}°C.</>
          ) : (
            <>未來 3 天四個雪場都沒有明顯降雪；現在山上最冷的是{coldest.zh} {all.value[coldest.id].now.temp}°C。</>
          )}
        </p>
      )}
      {all && <DataTime at={all.at} stale={all.stale} locale={locale} />}
      {all ? (
        <SortableList
          id="sort"
          locale={locale}
          options={resortSortOptions(en)}
          defaultSort={{ key: "rec", dir: "asc" }}
          className="space-y-3"
          items={SKI_RESORTS.map((r, i) => {
            const w = all.value[r.id];
            return {
              id: r.id,
              values: { rec: i, temp: w.now.temp, snow: snow3(w), elev: r.elev },
              node: (
                <Link href={path(locale, skiPath(r.id))} className="block min-h-11 rounded-sm border border-(--border) px-4 py-3.5 transition-colors hover:border-(--accent) focus-visible:border-(--accent)">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-base font-normal text-(--text)">{name(r, en)}</span>
                    <span className="text-[11px] font-mono text-(--muted)">{r.elev.toLocaleString("en-US")} m</span>
                  </div>
                  <div className="mt-2 flex items-baseline gap-x-6">
                    <span>
                      <span className="font-mono text-2xl text-(--accent)">{w.now.temp}°C</span>
                      <span className="ml-1.5 text-xs font-light text-(--muted)">{en ? weatherEn(w.now.label) : w.now.label}</span>
                    </span>
                    <span>
                      <span className="font-mono text-2xl text-(--text)">{snow3(w)} cm</span>
                      <span className="ml-1.5 text-xs font-light text-(--muted)">{en ? "snow, 3 days" : "3 天降雪"}</span>
                    </span>
                  </div>
                  <div className="mt-3 h-1.5 w-full rounded-full bg-(--surface)" role="img" aria-label={en ? `${snow3(w)} cm of ${maxSnow} cm at the snowiest resort` : `降雪 ${snow3(w)} cm（最多的雪場 ${maxSnow} cm）`}>
                    <div className="h-full rounded-full bg-(--accent)" style={{ width: `${maxSnow > 0 ? Math.max(2, Math.round((snow3(w) / maxSnow) * 100)) : 0}%` }} />
                  </div>
                  <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed">{en ? r.place.en : r.place.zh}</p>
                  <p className="mt-1 text-xs font-mono text-(--accent)" aria-hidden>{en ? "Open the resort page →" : "看這個雪場 →"}</p>
                </Link>
              ),
            };
          })}
        />
      ) : (
        <Unavailable resorts={SKI_RESORTS} locale={locale} />
      )}
      {all && (
        <p className="mt-3 text-xs font-light text-(--muted) leading-relaxed">
          {en ? "Mountain temperature at the sampling elevation shown, from a forecast model; snowfall is a model estimate, not the snow depth on the ground." : "氣溫是各雪場取樣海拔（卡片右上角）的山上預報，降雪是模式估算，不是現場積雪深度。"}
        </p>
      )}
      <section className="mt-12">
        <SectionHeading en={en ? undefined : "Season"}>{en ? "Season and official sites" : "雪季與官網"}</SectionHeading>
        <dl className="divide-y divide-(--border) border-y border-(--border) text-sm font-light">
          {SKI_RESORTS.map((r) => (
            <div key={r.id} className="py-2">
              <dt className="text-(--text)">
                <Link href={path(locale, skiPath(r.id))} className={`${link} inline-flex min-h-11 items-center`}>{name(r, en)}</Link>
              </dt>
              <dd className="text-(--muted) leading-relaxed">
                {en ? r.season.en : r.season.zh}
                {" · "}
                <a href={r.official.url} target="_blank" rel="noopener noreferrer" className={`${link} inline-flex min-h-11 items-center`}>
                  {en ? r.official.label.en : r.official.label.zh}
                </a>
              </dd>
            </div>
          ))}
        </dl>
      </section>
      <ToolFaq href="/tools/ski-weather" locale={locale} />
      <DataNote locale={locale} />
    </Shell>
  );
}

export function SkiOverviewPage({ locale = "zh-Hant" }: { locale?: Locale }) {
  return (
    <Suspense
      fallback={
        <Shell locale={locale}>
          <Skeleton kind="overview" locale={locale} />
        </Shell>
      }
    >
      <OverviewContent locale={locale} />
    </Suspense>
  );
}

// ── 單一雪場 ──
function GettingThere({ r, locale }: { r: SkiResort; locale: Locale }) {
  const en = locale === "en";
  const routes = r.routes.flatMap((s) => {
    const info = routeInfo(s);
    return info ? [{ slug: s, label: en ? `${info.from.snEn} to ${info.to.snEn}` : info.h1.replace(/多久？.*/, "多久"), time: en ? info.en.time : info.time }] : [];
  });
  const city = jpCity(r.city);
  return (
    <section className="mt-12" aria-labelledby="ski-access">
      <h2 id="ski-access" className={h2}>{en ? "Getting there from Taiwan" : "從台灣怎麼去 · Access"}</h2>
      {routes.length > 0 && (
        <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1">
          {routes.map((x) => (
            <li key={x.slug}>
              <Link href={path(locale, `/tools/airport-distance/${x.slug}`)} className={navItem}>
                {x.label}：{x.time}
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="text-[15px] font-light text-(--text) leading-relaxed text-pretty">{en ? r.transfer.en : r.transfer.zh}</p>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
        {r.airportToCity && (
          <li>
            <Link href={path(locale, `/tools/airport-to-city/${r.airportToCity}`)} className={navItem}>
              {en ? "Airport to the city" : "機場到市區怎麼走"}
            </Link>
          </li>
        )}
        <li>
          <Link href={path(locale, `/tools/${city.slug}`)} className={navItem}>
            {en ? `${city.en} weather & what to wear` : `${city.zh}天氣與穿搭`}
          </Link>
        </li>
      </ul>
    </section>
  );
}

async function ResortContent({ id, locale }: { id: SkiResortId; locale: Locale }) {
  await connection();
  const r = skiResort(id)!;
  const en = locale === "en";
  const w = await getSkiWeather(id);
  const faq = skiResortFaq(r).flatMap((i) => (en ? (i.qEn && i.aEn ? [{ q: i.qEn, a: i.aEn, source: i.source && { label: en ? i.source.labelEn ?? i.source.label : i.source.label, url: i.source.url } }] : []) : [{ q: i.q, a: i.a, source: i.source }]));
  return (
    <Shell id={id} locale={locale}>
      {w ? (
        <>
          <DataTime at={w.at} stale={w.stale} locale={locale} />
          <Hero w={w.value} locale={locale} />
          <p className="mb-10 text-[15px] font-light text-(--text) leading-relaxed text-pretty">
            {en ? `Right now it is ${w.value.now.temp}°C on the mountain (${weatherEn(w.value.now.label).toLowerCase()}). ${skiAdvice(w.value.now.temp, "en")}` : `${r.zh}山上現在 ${w.value.now.temp}°C（${w.value.now.label}）。${skiAdvice(w.value.now.temp)}`}
          </p>
          <section>
            <SectionHeading en={en ? undefined : "Next days"}>{en ? `${r.en}: the next few days` : `${r.zh}這幾天`}</SectionHeading>
            <SortableTable
              id="sortdays"
              locale={locale}
              regionLabel={en ? "Daily forecast table, scrolls horizontally" : "每日預報表格，可左右捲動"}
              tableClassName="w-full text-sm font-light"
              bodyClassName="divide-y divide-(--border)"
              options={daySortOptions(en)}
              defaultSort={{ key: "date", dir: "asc" }}
              head={
                <tr className="text-[11px] text-(--muted) font-mono tracking-wide text-left border-b border-(--border)">
                  <th className="py-2 pr-3 font-normal">{en ? "Date" : "日期"}</th>
                  <th className="py-2 pr-3 font-normal whitespace-nowrap">{en ? "Weather" : "天氣"}</th>
                  <th className="py-2 pr-3 font-normal">{en ? "High / low" : "最高／最低"}</th>
                  <th className="py-2 font-normal whitespace-nowrap">{en ? "Snow" : "降雪"}</th>
                </tr>
              }
              rows={w.value.days.map((d) => ({
                id: d.date,
                values: { date: d.date, max: d.max, snow: d.snow },
                cells: (
                  <>
                    <td className="py-3 pr-3 font-mono text-(--text) whitespace-nowrap">{dayLabel(d.date, en)}</td>
                    <td className="py-3 pr-3 text-(--text) whitespace-nowrap">{en ? weatherEn(d.label) : d.label}</td>
                    <td className="py-3 pr-3 font-mono text-(--text) whitespace-nowrap">
                      {d.max}° / {d.min}°
                    </td>
                    <td className="py-3 font-mono text-(--text) whitespace-nowrap">
                      {d.snow} cm
                      {d.rain > 0 && <span className="block text-xs font-sans text-(--muted)">{en ? `rain ${d.rain} mm` : `也有雨 ${d.rain} mm`}</span>}
                    </td>
                  </>
                ),
              }))}
            />
            <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed">
              {en ? `Point: ${r.point.en}. Forecast-model values, not the snow depth on the ground.` : `取樣點：${r.point.zh}。預報模式的數字，不是現場積雪深度。`}
            </p>
          </section>
        </>
      ) : (
        <Unavailable resorts={[r]} locale={locale} />
      )}

      <section className="mt-12" aria-labelledby="ski-season">
        <h2 id="ski-season" className={h2}>{en ? `${r.en} ski season` : `${r.zh}雪季 · Season`}</h2>
        <p className="text-[15px] font-light text-(--text) leading-relaxed text-pretty">{en ? r.feature.en : r.feature.zh}。</p>
        <p className="mt-2 text-[15px] font-light text-(--text) leading-relaxed text-pretty">
          {en ? `In a typical year: ${r.season.en}.` : `一般年份：${r.season.zh}。`}
        </p>
        <p className="mt-2 text-xs font-light text-(--muted) leading-relaxed">
          {en ? "A rough range, not this year's opening date. Official site: " : "這是大約範圍，不是今年的開放日。官網："}
          <a href={r.official.url} target="_blank" rel="noopener noreferrer" className={link}>
            {en ? r.official.label.en : r.official.label.zh}
          </a>
        </p>
      </section>

      <GettingThere r={r} locale={locale} />
      <OtherResorts current={id} locale={locale} />
      <ToolFaq href={skiPath(id)} locale={locale} items={faq} />
      <DataNote locale={locale} resort={r} />
    </Shell>
  );
}

export function SkiResortPage({ id, locale = "zh-Hant" }: { id: SkiResortId; locale?: Locale }) {
  const en = locale === "en";
  const r = skiResort(id)!;
  return (
    <Suspense
      fallback={
        <Shell id={id} locale={locale}>
          <p className="text-lg font-light text-(--muted) leading-relaxed mb-12">
            {en ? `How cold is it on the mountain at ${r.en} right now, and how much snow is coming in the next 3 days? The latest forecast is loading and usually appears within a second or two.` : `${r.zh}山上現在幾度、未來 3 天會下多少雪，正在讀取最新預報，通常不到一兩秒就好。`}
          </p>
          <Skeleton kind="resort" locale={locale} />
        </Shell>
      }
    >
      <ResortContent id={id} locale={locale} />
    </Suspense>
  );
}
