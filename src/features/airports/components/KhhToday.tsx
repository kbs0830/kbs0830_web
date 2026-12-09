import Link from "next/link";
import { connection } from "next/server";
import type { Flight } from "@/features/airports/lib/airport-board";
import { noteEn, placeEn, statusEn } from "@/features/airports/lib/airport-en";
import { LATE_MIN, todayPunctuality, type DirPunctuality, type LateFlight } from "@/features/airports/lib/khh-punctuality";
import { describeKhhWeather, type Impact } from "@/features/airports/lib/khh-weather";
import { getMetarRaw } from "@/features/metar/lib/metar-live";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { nf, twClock } from "@/shared/format";
import SortableList from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import { Ext } from "@/features/policies/components/PolicyPage";

// /airports/khh 首屏的「今天到目前為止」準點／延誤摘要，加上小港機場現在的天氣白話（流量待辦 #14、#15，2026-12-02）。
// 口徑與保守說法的理由寫在 features/airports/lib/khh-punctuality.ts、khh-weather.ts。位置隱私：這裡完全不提雷達。

const num = (n: number, warn = false) => <span className={`font-mono tabular-nums ${warn && n > 0 ? "text-(--warn)" : "text-(--text)"}`}>{nf.format(n)}</span>;

function Stat({ label, value, warn }: { label: string; value: number; warn?: boolean }) {
  return (
    <div>
      <p className="text-2xl leading-8 font-light">{num(value, warn)}</p>
      <p className="text-xs text-(--muted)">{label}</p>
    </div>
  );
}

function DirBlock({ dir, p, en }: { dir: Flight["dir"]; p: DirPunctuality; en: boolean }) {
  const head = en ? (dir === "dep" ? "Departures" : "Arrivals") : dir === "dep" ? "出發" : "抵達";
  return (
    <div className="min-w-0">
      <h3 className="text-[13px] text-(--muted) font-mono mb-2">{head}</h3>
      <div className="grid grid-cols-3 gap-3 mb-2">
        <Stat label={en ? "On time" : "準點"} value={p.onTime} />
        <Stat label={en ? "Delayed" : "延誤"} value={p.late} warn />
        <Stat label={en ? "Cancelled" : "取消"} value={p.cancelled} warn />
      </div>
      <p className="text-xs text-(--muted) font-light leading-relaxed">
        {en ? `${p.completed} ${dir === "dep" ? "departed" : "landed"} so far` : `已${dir === "dep" ? "飛走" : "抵達"} ${p.completed} 班`}
        {p.onTimePct !== null && (en ? `, on-time rate ${p.onTimePct}%` : `，準點率 ${p.onTimePct}%`)}
        {p.avgLate !== null && (en ? `; delayed flights ran ${p.avgLate} min late on average` : `；延誤的平均晚 ${p.avgLate} 分鐘`)}
        {p.pendingLate > 0 && <span className="text-(--warn)">{en ? `; ${p.pendingLate} more already announced as delayed` : `；另有 ${p.pendingLate} 班已預告延誤`}</span>}
      </p>
    </div>
  );
}

function ProblemRow({ f, minutes, state, en }: { f: Flight; minutes: number | null; state?: LateFlight["state"]; en: boolean }) {
  const cancelled = f.kind === "cancelled";
  const dirTxt = en ? (f.dir === "dep" ? "Dep" : "Arr") : f.dir === "dep" ? "出發" : "抵達";
  const place = en ? placeEn(f) : f.place;
  const note = en ? noteEn(f.note) : f.note;
  return (
    <>
      <span className="font-mono">
        <span className={f.changed || cancelled ? "text-(--muted) line-through decoration-(--border)" : "text-(--text)"}>{f.sched}</span>
        {f.changed && !cancelled && <span className="block text-sm text-(--warn)">{f.changed}</span>}
      </span>
      <span className="min-w-0">
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-mono text-sm">{f.code}</span>
          <span className="text-sm text-(--warn) text-right">
            {cancelled ? (en ? "Cancelled" : "取消") : minutes ? (en ? `${minutes} min late` : `晚 ${minutes} 分`) : en ? statusEn(f.status) : f.status}
            {!cancelled && state === "pending" && <span className="text-(--muted)">{en ? " (announced)" : "（預告）"}</span>}
          </span>
        </span>
        <span className="block text-[15px] font-light">
          {dirTxt} · {place}
        </span>
        {note && <span className="block text-[11px] text-(--muted)">{note}</span>}
      </span>
    </>
  );
}

// 延誤清單的排序（2026-12-02，使用者要求所有排名清單都能切換方向）：預設晚最多的在前；取消的班次沒有分鐘數，永遠排最後
type ProblemSort = "late" | "time";
const problemSortOptions = (en: boolean): SortOption<ProblemSort>[] => [
  { key: "late", label: en ? "Minutes late" : "延誤分鐘", asc: en ? "Shortest first" : "少 → 多", desc: en ? "Longest first" : "多 → 少" },
  { key: "time", label: en ? "Scheduled time" : "表定時間", asc: en ? "Earliest first" : "早 → 晚", desc: en ? "Latest first" : "晚 → 早" },
];

/** 今天到目前為止：出發／抵達各一塊＋展開看延誤與取消的班次＋口徑說明 */
export function TodaySummary({ flights, at, locale }: { flights: Flight[]; at: number; locale: Locale }) {
  const en = locale === "en";
  const dep = todayPunctuality(flights, "dep");
  const arr = todayPunctuality(flights, "arr");
  const rows = [...dep.problems, ...arr.problems].toSorted((a, b) => (b.minutes ?? 0) - (a.minutes ?? 0));
  const cancelled = [...dep.cancelledFlights, ...arr.cancelledFlights];
  const count = rows.length + cancelled.length;
  return (
    <section className="mb-8 max-w-2xl" aria-labelledby="khh-today">
      <h2 id="khh-today" className="text-[13px] text-(--muted) font-mono tracking-wide mb-4">
        {en ? "Today so far · delays and on-time" : "今日延誤・準點（到目前為止）"}
      </h2>
      <div className="grid grid-cols-2 gap-x-5 gap-y-6 sm:gap-x-10">
        <DirBlock dir="dep" p={dep} en={en} />
        <DirBlock dir="arr" p={arr} en={en} />
      </div>
      {count > 0 ? (
        <details className="mt-4 border-t border-(--border) group">
          <summary className="flex items-center justify-between min-h-12 cursor-pointer text-sm text-(--accent) font-mono list-none [&::-webkit-details-marker]:hidden">
            <span>{en ? `Delayed and cancelled flights (${count})` : `看延誤與取消的班次（${count} 班）`}</span>
            <span aria-hidden className="transition-transform group-open:rotate-180">⌄</span>
          </summary>
          <div className="border-t border-(--border) pt-3">
            <SortableList
              id="sort"
              locale={locale}
              options={problemSortOptions(en)}
              defaultSort={{ key: "late", dir: "desc" }}
              className="divide-y divide-(--border) border-t border-(--border)"
              itemClassName="py-3 min-h-14 grid grid-cols-[4.25rem_1fr] gap-x-3"
              items={[
                ...rows.map((r) => ({
                  id: `${r.flight.dir}-${r.flight.code}-${r.flight.sched}`,
                  values: { late: r.minutes ?? 0, time: r.flight.sched },
                  node: <ProblemRow f={r.flight} minutes={r.minutes} state={r.state} en={en} />,
                })),
                ...cancelled.map((f) => ({
                  id: `${f.dir}-${f.code}-${f.sched}`,
                  values: { late: null, time: f.sched },
                  node: <ProblemRow f={f} minutes={null} en={en} />,
                })),
              ]}
            />
          </div>
        </details>
      ) : (
        <p className="mt-4 text-sm font-light text-(--muted)">{en ? "No delayed or cancelled flights on the board so far today." : "到目前為止，看板上沒有延誤或取消的班次。"}</p>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-(--muted) font-light">
        {en
          ? `Delayed = the actual or estimated time is more than ${LATE_MIN} minutes after the schedule. The on-time rate counts only flights that have already left or landed. Cancellations count for the whole day. Source: Kaohsiung International Airport open data, updated ${twClock(at)} (Taiwan time). Rely on your airline's and the airport's announcements.`
          : `延誤＝實際或預計時間比表定晚超過 ${LATE_MIN} 分鐘；準點率只算已經飛走、已經到的班次；取消整天都算。資料：高雄國際航空站開放資料，${twClock(at)} 更新（台灣時間）。以航空公司與機場公告為準。`}
      </p>
    </section>
  );
}

const IMPACT_LABEL: Record<Impact, [string, string]> = { ok: ["沒有明顯影響", "No obvious impact"], watch: ["需要留意", "Worth watching"], warn: ["可能影響起降", "May affect operations"] };

// 「現在」放元件外面（元件裡呼叫 Date.now() 會被 React 的 purity 規則擋）
async function loadWeather(locale: Locale) {
  const m = await getMetarRaw("RCKH");
  return m ? { m, w: describeKhhWeather(m.raw, Date.now(), locale) } : null;
}

/** 小港現在的天氣白話：一句話＋保守的影響說法（取不到電報或太舊就不放） */
/** WeatherNow 串流進來前的佔位（2026-12-03）：同標題、同高度，資料到了不把下面的分頁往下推（A21s 量到 CLS 0.031）。
 * 高度是 390／430／768+ 三種寬度實測的天氣區塊高度（262／215／195px），資料沒回或電報過舊時比這矮，那是少見情況。 */
export function WeatherFallback({ locale }: { locale: Locale }) {
  const en = locale === "en";
  return (
    <section className="mb-8 max-w-2xl min-h-[262px] min-[420px]:min-h-[215px] min-[700px]:min-h-[195px]" aria-hidden="true">
      <h2 className="text-[13px] text-(--muted) font-mono tracking-wide mb-2">{en ? "Weather at the airport now" : "小港機場現在的天氣"}</h2>
      <p className="text-sm font-light text-(--muted)">{en ? "Loading the latest weather report…" : "讀取最新的天氣電報…"}</p>
    </section>
  );
}

export async function WeatherNow({ locale }: { locale: Locale }) {
  await connection();
  const en = locale === "en";
  const r = await loadWeather(locale);
  if (!r) return null;
  const { m, w } = r;
  const old = w.ageMin === null || w.ageMin > 120;
  const warn = w.impact === "warn" && !old;
  return (
    <section className={`mb-8 max-w-2xl ${warn ? "border-l-2 border-(--warn) pl-4" : ""}`} aria-labelledby="khh-weather">
      <h2 id="khh-weather" className="text-[13px] text-(--muted) font-mono tracking-wide mb-2">
        {en ? "Weather at the airport now" : "小港機場現在的天氣"}
        {w.obsHm && <span className="font-normal">{en ? ` · observed ${w.obsHm} Taiwan time` : ` · ${w.obsHm} 觀測`}</span>}
      </h2>
      {old ? (
        <p className="text-sm font-light text-(--muted)">
          {en ? "The latest weather report for the airport is more than two hours old, so it is not used to judge conditions. See the Central Weather Administration or your airline." : "機場最新的天氣電報已超過兩小時，不拿來判斷現況；請看中央氣象署或航空公司公告。"}
        </p>
      ) : (
        <>
          <p className="text-[15px] sm:text-sm font-light text-(--text) leading-relaxed">{w.sentence}</p>
          <p className="mt-2 text-sm font-light leading-relaxed">
            <span className={`font-mono text-xs mr-2 ${w.impact === "ok" ? "text-(--muted)" : w.impact === "warn" ? "text-(--warn)" : "text-(--text)"}`}>{IMPACT_LABEL[w.impact][en ? 1 : 0]}</span>
            <span className={w.impact === "warn" ? "text-(--warn)" : "text-(--muted)"}>{w.impactText}</span>
          </p>
          <details className="mt-1">
            <summary className="flex items-center min-h-11 cursor-pointer text-xs text-(--accent) font-mono list-none [&::-webkit-details-marker]:hidden">{en ? "Details and the original report" : "逐項白話與電報原文"}</summary>
            <ul className="text-xs text-(--muted) font-light leading-relaxed space-y-1 mb-2">
              {w.parts.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <p className="font-mono text-[11px] text-(--muted) break-words mb-2">{m.raw}</p>
            <Link href={localeHref(locale, "/tools/metar")} className="inline-block py-3 -my-3 text-xs text-(--accent) font-mono underline underline-offset-4">
              {en ? "Decode any weather report →" : "自己貼電報翻譯 →"}
            </Link>
          </details>
        </>
      )}
      <p className="text-[11px] text-(--muted) font-light mt-1">
        {en ? "Source: " : "資料："}
        <Ext href="https://aviationweather.gov/">{en ? "NOAA Aviation Weather Center METAR (RCKH)" : "美國 NOAA 航空氣象中心 METAR（RCKH）"}</Ext>
        {en ? ". The cut-offs here are this page's own reminders, not any airline's or regulator's limits." : "。這裡的門檻是本頁自己的提醒標準，不是航空公司或民航局的起降標準。"}
        {m.stale && (en ? " The report could not be refreshed just now." : " 剛剛沒抓到更新的電報。")}
      </p>
    </section>
  );
}
