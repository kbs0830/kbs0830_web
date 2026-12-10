import { connection } from "next/server";
import SectionHeading from "@/shared/ui/SectionHeading";
import BulletList from "@/shared/ui/BulletList";
import SortableList from "@/shared/ui/SortableList";
import { BarChart, Tiles } from "@/shared/ui/StatCharts";
import type { SortOption } from "@/shared/ui/SortControl";
import { monthDay as md } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";
import { lastDays, loadCaptureDays, placeEnglish, sumDays, type CaptureDay, type Split } from "@/features/radar/lib/radar-capture";
import { twDate } from "@scripts/lib/tw-time.js";

// 雷達「捕捉率／遺失率」區塊（2026-12-03，使用者：「我雷達遺失率有多少?幫我做在雷達網站內」）。
// 三種遺失分開算：漏接航班（主數字）、停機時間、沒解到航班號；定義寫在 scripts/lib/radar-capture.js。
// ⚠️ 隱私：只有比例、班數、航班號、時間、對方城市；不放位置、距離、涵蓋範圍，也不依方位分（只分起飛／抵達、國內／國際）。

const load = () => {
  const now = Date.now();
  return { days: loadCaptureDays(now), today: twDate(now) };
};

type MissSort = "time" | "dir";
const sortOptions = (en: boolean): SortOption<MissSort>[] => [
  { key: "time", label: en ? "Time" : "時間", asc: en ? "Oldest first" : "早 → 晚", desc: en ? "Newest first" : "晚 → 早" },
  { key: "dir", label: en ? "Departure / arrival" : "起飛／抵達", asc: en ? "Arrivals first" : "抵達在前", desc: en ? "Departures first" : "起飛在前" },
];

const pctText = (v: number | null) => (v == null ? "–" : `${v}%`);
const rate = (s: Split) => (s.n ? `${s.got}/${s.n}（${Math.round((s.got / s.n) * 100)}%）` : "–");
const rateEn = (s: Split) => (s.n ? `${s.got}/${s.n} (${Math.round((s.got / s.n) * 100)}%)` : "–");

export default async function RadarCapture({ locale }: { locale: Locale }) {
  const en = locale === "en";
  await connection(); // 讀今天的 CSV 與時刻表：即時資料
  const { days, today } = load();
  const week = lastDays(days, 7, today);
  const s = sumDays(week);

  return (
    <section className="mb-12" aria-labelledby="radar-capture-h" data-testid="radar-capture">
      <div id="radar-capture-h">
        <SectionHeading en={en ? undefined : "Capture rate"}>{en ? "Capture rate" : "捕捉率・遺失率"}</SectionHeading>
      </div>
      {s.scheduled === 0 && s.downtimePct == null ? (
        <p className="text-sm text-(--muted) font-light">{en ? "Not enough data yet. The numbers appear once the recorder has a day of flights to compare." : "資料還不夠。記錄器累積到一天的航班就會出現數字。"}</p>
      ) : (
        <>
          <Tiles
            phoneRows
            idPrefix="capture"
            lang={en ? "en" : undefined}
            items={[
              [
                s.capturePct == null ? "–" : `${Math.round((100 - s.capturePct) * 10) / 10}%`,
                en ? "Missed flights" : "漏接航班 · Missed",
                en
                  ? `Of the flights the Kaohsiung board shows as departed or arrived, the share the receiver never picked up (${s.caught} of ${s.scheduled} picked up). Only periods when the receiver was recording are counted.`
                  : `小港時刻表上「已起飛／已抵達」的航班裡，雷達沒收到的比例（${s.scheduled} 班裡收到 ${s.caught} 班）。只算接收器有在記錄的時段。`,
              ],
              [
                pctText(s.downtimePct),
                en ? "Downtime" : "停機時間 · Downtime",
                en ? "The share of 2-second checks in which the receiver did not answer or was not receiving signals." : "每 2 秒問一次接收器，沒回應或沒在收訊號的比例。",
              ],
              [
                pctText(s.noCallsignPct),
                en ? "No flight number" : "沒解到航班號 · No callsign",
                en
                  ? "Share of received aircraft with no callsign. Private aircraft, military aircraft and helicopters often have none, so this is not all missed decoding."
                  : "收到的飛機裡沒有呼號的比例。私人機、軍機、直升機本來就沒有航班號，不全是漏解。",
              ],
            ]}
          />
          <p className="-mt-8 mb-8 text-xs text-(--muted) font-light leading-relaxed">
            {en
              ? `Last 7 days (${s.days} day${s.days === 1 ? "" : "s" } with data): ${s.caught} of ${s.scheduled} flights picked up, a capture rate of ${pctText(s.capturePct)}.`
              : `近 7 天（有資料 ${s.days} 天）：時刻表已完成 ${s.scheduled} 班、收到 ${s.caught} 班，捕捉率 ${pctText(s.capturePct)}。`}
          </p>

          {s.scheduled > 0 && (
            <dl className="mb-10 grid grid-cols-2 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden sm:grid-cols-4">
              {(
                [
                  [en ? "Departures" : "起飛", s.split.dep],
                  [en ? "Arrivals" : "抵達", s.split.arr],
                  [en ? "Domestic" : "國內線", s.split.dom],
                  [en ? "International" : "國際線", s.split.intl],
                ] as [string, Split][]
              ).map(([label, v]) => (
                <div key={label} className="bg-(--bg) px-4 py-3 flex flex-col-reverse">
                  <dt className="text-[11px] text-(--muted) font-mono tracking-wide">{label}</dt>
                  <dd className="text-base font-light text-(--text) font-mono mb-1 break-keep">{en ? rateEn(v) : rate(v)}</dd>
                </div>
              ))}
            </dl>
          )}

          <Trend days={days} today={today} en={en} />
          <Missed days={week} en={en} locale={locale} />
        </>
      )}

      <BulletList
        items={
          en
            ? [
                "Missed flights (the main number): flights the Kaohsiung airport board lists as departed or arrived, checked against the callsigns the receiver heard (CAL126 is matched to CI126). Flights within 5 minutes of the start or end of a recording period are left out, and so are hours when the recorder was off or the receiver was offline, so a gap in recording is not counted as a miss.",
                "Downtime: the receiver is asked every 2 seconds; this is the share of checks with no answer. It is counted separately and is not subtracted from the other two numbers.",
                "No flight number: aircraft received without a callsign, divided by all aircraft received that day.",
                "Only flights, times and percentages are shown, split by departure/arrival and domestic/international. No position, distance or direction is used.",
              ]
            : [
                "漏接航班（主數字）：小港機場時刻表上「已起飛／已抵達」的班次，拿去對雷達聽到的呼號（CAL126 對應 CI126）。記錄時段開頭、結尾前後 5 分鐘的班次不算，記錄器沒開或接收器離線的整個小時也扣掉，所以沒在記錄的空檔不會被算成漏接。",
                "停機時間：每 2 秒問一次接收器，沒回應的比例。單獨算，不會從另外兩個數字裡再扣一次。",
                "沒解到航班號：收到但沒有呼號的飛機，除以當天收到的全部飛機。",
                "只放班次、時間跟比例，只分起飛／抵達、國內／國際；不使用位置、距離、方位。",
              ]
        }
      />
    </section>
  );
}

function Trend({ days, today, en }: { days: CaptureDay[]; today: string; en: boolean }) {
  const week = lastDays(days, 7, today).filter((d) => d.capturePct != null);
  const month = days.filter((d) => d.capturePct != null);
  if (month.length < 2) {
    return <p className="mb-10 text-xs text-(--muted) font-light">{en ? "The trend appears once there are two or more days of data." : "有兩天以上的資料才會畫趨勢。"}</p>;
  }
  const chart = (list: CaptureDay[], label: string) => (
    <div className="mb-8">
      <p className="text-[13px] text-(--muted) font-mono tracking-wide mb-3">{label}</p>
      <BarChart
        label={label}
        maxLabel={en ? `Highest ${Math.max(...list.map((d) => d.capturePct ?? 0))}%` : `最高 ${Math.max(...list.map((d) => d.capturePct ?? 0))}%`}
        bars={list.map((d) => ({
          key: d.date,
          value: d.capturePct ?? 0,
          title: en ? `${md(d.date)}: ${d.caught} of ${d.scheduled} flights picked up (${d.capturePct}%)` : `${md(d.date)}：${d.scheduled} 班裡收到 ${d.caught} 班（${d.capturePct}%）`,
        }))}
        caption={
          <>
            <span>{md(list[0].date)}</span>
            <span>{md(list.at(-1)!.date)}</span>
          </>
        }
      />
    </div>
  );
  return (
    <div className="mb-4">
      {chart(week, en ? "Capture rate per day, last 7 days" : "每天捕捉率・近 7 天")}
      {month.length > week.length && chart(month, en ? "Capture rate per day, last 30 days" : "每天捕捉率・近 30 天")}
      <p className="-mt-4 mb-8 text-xs text-(--muted) font-light">{en ? "One bar per day that has data; the bar is the share of flights picked up." : "有資料的日子才有一根；高度是收到的班次比例。"}</p>
    </div>
  );
}

function Missed({ days, en, locale }: { days: CaptureDay[]; en: boolean; locale: Locale }) {
  const rows = days.flatMap((d) => d.missed.map((m) => ({ ...m, date: d.date }))).toSorted((a, b) => `${b.date}${b.time}`.localeCompare(`${a.date}${a.time}`)).slice(0, 30);
  if (rows.length === 0) {
    return <p className="mb-10 text-sm font-light text-(--muted)">{en ? "No missed flights in the last 7 days." : "近 7 天沒有漏接的航班。"}</p>;
  }
  return (
    <div className="mb-10">
      <p className="text-[13px] text-(--muted) font-mono tracking-wide mb-3">{en ? `Recent missed flights (${rows.length})` : `最近漏掉的航班（${rows.length} 班）`}</p>
      <SortableList
        id="capture-missed"
        locale={locale}
        options={sortOptions(en)}
        defaultSort={{ key: "time", dir: "desc" }}
        className="divide-y divide-(--border) border-y border-(--border)"
        limit={5}
        moreLabel={en ? "Show {n} more" : "展開其餘 {n} 班"}
        lessLabel={en ? "Show less" : "收起"}
        itemClassName="py-2.5 min-h-12 flex items-baseline gap-3 text-sm font-light"
        items={rows.map((m) => ({
          id: `${m.date}-${m.code}-${m.dir}-${m.time}`,
          values: { time: `${m.date} ${m.time}`, dir: m.dir },
          node: (
            <>
              <span className="font-mono text-(--text) w-20 shrink-0">{m.code}</span>
              <span className="text-(--muted) min-w-0 flex-1 leading-snug">
                {md(m.date)} {m.time} · {en ? (m.dir === "dep" ? "Departure" : "Arrival") : m.dir === "dep" ? "起飛" : "抵達"} ·{" "}
                {en ? placeEnglish(m.place) : m.place} · {en ? (m.domestic ? "Domestic" : "International") : m.domestic ? "國內" : "國際"}
              </span>
            </>
          ),
        }))}
      />
      <p className="mt-3 text-xs text-(--muted) font-light">
        {en ? `Times are Taiwan time, actual where known, otherwise scheduled. At most 30 are listed.` : "時間是台灣時間，有實際時間就用實際、沒有就用表定。最多列 30 班。"}
      </p>
    </div>
  );
}
