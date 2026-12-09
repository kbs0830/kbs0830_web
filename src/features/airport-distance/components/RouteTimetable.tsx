import { cacheLife } from "next/cache";
import type { RouteInfo } from "@/features/airport-distance/lib/popular-routes";
import { airlineOf } from "@/features/airport-distance/lib/route-flights";
import type { Locale } from "@/shared/i18n/config";
import { BOARD_PLACES, timetable, type Timetable } from "@/features/airport-distance/lib/route-timetable";
import { readDelays, delaysUpdatedAt } from "@/features/airports/lib/airport-delay-recorder";
import { monthDay, twStamp } from "@/shared/format";
import { AIRPORT_JA } from "@/features/airport-distance/lib/popular-routes-ja";
import { twDate } from "@scripts/lib/tw-time.js";

// 航線頁的時刻表（高雄出發／飛往高雄的航線）。資料來源與限制見 features/airport-distance/lib/route-timetable.ts。
// Cache Components：這頁有 ensureStatic = "navigation"（整頁必須是預先產生的），不能用 connection()；
// 所以用 "use cache"：build 時產生一份，之後每 30 分鐘背景重算（revalidate），記錄檔更新了就換新。
// 沒有記錄檔（例如 CI 沒有 data/）回 null、整塊不顯示，30 分鐘後再試（不丟例外，build 不能因為這個失敗）。

async function load(otherCode: string) {
  "use cache";
  cacheLife({ stale: 300, revalidate: 1800, expire: 86400 });
  const place = BOARD_PLACES[otherCode];
  if (!place) return null;
  const store = readDelays();
  const today = twDate(Date.now());
  const at = delaysUpdatedAt();
  return { out: timetable(store, place, "dep", today), back: timetable(store, place, "arr", today), updated: at ? twStamp(at) : null };
}

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// 一天 24 小時的時間軸：每個班號的主要時間畫一根刻度，一眼看出「早班、午後、晚班」集中在哪。
// 純 CSS（left＝分鐘／1440），沒有 JS；完整資料在下面的卡片裡，這條只是圖，所以 aria-hidden。
function DayStrip({ times, label }: { times: string[]; label: string }) {
  return (
    <div aria-hidden className="mb-4">
      <div className="relative h-6 rounded-xs bg-(--surface)">
        {[6, 12, 18].map((h) => (
          <span key={h} className="absolute inset-y-0 w-px bg-(--border)" style={{ left: `${(h / 24) * 100}%` }} />
        ))}
        {times.map((t, i) => (
          <span key={`${t}-${i}`} className="absolute inset-y-1 w-0.5 -translate-x-1/2 rounded-full bg-(--accent)" style={{ left: `${(mins(t) / 1440) * 100}%` }} />
        ))}
      </div>
      <div className="relative mt-1 h-4 font-mono text-xs text-(--muted)">
        {[0, 6, 12, 18, 24].map((h) => (
          <span key={h} className={`absolute ${h === 0 ? "" : h === 24 ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ left: `${(h / 24) * 100}%` }}>
            {String(h).padStart(2, "0")}
          </span>
        ))}
      </div>
      <span className="sr-only">{label}</span>
    </div>
  );
}

// 班表：每個班號一張小卡（大時間＋班號／航空公司＋「近 N 天出現幾天」的小長條），上面一條一天的時間軸。
// 91 個航線頁共用（只有高雄有看板資料的 22 頁會顯示）。伺服器端 HTML，沒有 client JS。
function Table({ title, timeLabel, t, locale }: { title: string; timeLabel: string; t: Timetable; locale: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const rows = t.rows.toSorted((x, y) => mins(x.main) - mins(y.main));
  const dayWord = ja ? "日" : en ? "days" : "天";
  return (
    <div className="mb-8">
      <h3 className="mb-3 text-sm font-light text-(--text)">{title}</h3>
      <DayStrip times={rows.map((x) => x.main)} label={ja ? `${timeLabel}時刻の分布（0〜24時）` : en ? `${timeLabel} times across the day (00–24)` : `${timeLabel}時間在一天裡的分布（0–24 時）`} />
      <ul className="grid gap-3 sm:grid-cols-2" aria-label={title}>
        {rows.map((x) => (
          <li key={x.code} className="rounded-sm border border-(--border) px-4 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="font-mono text-2xl font-light text-(--text)">{x.main}</span>
              <span className="font-mono text-xs text-(--muted)">{timeLabel}</span>
            </div>
            <p className="mt-1 text-sm font-light text-(--text)">
              <span className="font-mono">{x.code}</span>
              <span className="ml-2 text-(--muted)">{(ja ? airlineOf(x.code, "ja") : en ? airlineOf(x.code, "en") : x.airline) ?? "—"}</span>
            </p>
            {x.others.length > 0 && (
              <p className="mt-1 text-xs text-(--muted)">
                {ja ? "他の時刻：" : en ? "Also: " : "也出現過："}
                {x.others.map((o) => (en ? `${o.t} (${o.n} days)` : ja ? `${o.t}（${o.n}日）` : `${o.t}（${o.n} 天）`)).join(en ? ", " : "、")}
              </p>
            )}
            <div className="mt-2 flex items-center gap-2">
              <div className="h-1.5 flex-1 rounded-xs bg-(--surface)">
                <div className="h-full rounded-xs bg-(--accent)" style={{ width: `${Math.min(100, (x.seen / Math.max(1, t.days)) * 100)}%` }} />
              </div>
              <span className="font-mono text-xs text-(--muted)">
                {ja ? "確認 " : en ? "Seen " : "出現 "}
                {x.seen}/{t.days} {dayWord}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function RouteTimetable({ r, locale = "zh-Hant" }: { r: RouteInfo; locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const other = r.from.code === "KHH" ? r.to : r.from;
  const d = await load(other.code);
  if (!d) return null;
  const primary = r.from.code === "KHH" ? d.out : d.back;
  if (!primary) return null;
  const go = r.from.code === "KHH";
  const k = ja ? "高雄" : en ? "Kaohsiung" : "高雄", o = ja ? (AIRPORT_JA[other.code]?.label ?? other.label) : en ? other.labelEn : other.label;
  const goT = d.out, backT = d.back;
  return (
    <section className="mb-10" aria-labelledby="timetable-h">
      <h2 id="timetable-h" className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">{ja ? "時刻表" : en ? "Timetable" : "時刻表 · Timetable"}</h2>
      <p className="mb-5 text-sm font-light text-(--text) leading-relaxed">
        {ja
          ? `高雄（小港）空港の運航情報（${monthDay(primary.from)}〜${monthDay(primary.to)}、直近 ${primary.days} 日分）をまとめました。${go ? `${k}から${o}` : `${o}から${k}`}の直行便は ${primary.rows.length} 便（${primary.rows.map((x) => x.code).join("、")}）で、同じ日に最大 ${primary.perDayMax} 便が確認でき、所要時間は${r.ja.time}です。時刻は高雄空港の現地時間（台湾時間）で、${go ? "出発時刻" : "到着時刻"}です。${o}側の時刻は運航情報にないため、ここには載せていません。`
          : en
          ? `Based on the Kaohsiung (Siaogang) Airport flight board for ${monthDay(primary.from)}–${monthDay(primary.to)} (the last ${primary.days} days): ${go ? `${k} to ${o}` : `${o} to ${k}`} has ${primary.rows.length} direct flight numbers (${primary.rows.map((x) => x.code).join(", ")}), with at most ${primary.perDayMax} on the same day, and a flight time of ${r.en.time}. Times are local time at Kaohsiung Airport (Taiwan time)${go ? " and are departure times" : " and are arrival times"}; the ${o} end's times are not on the board, so they are not listed here.`
          : `依 ${monthDay(primary.from)}–${monthDay(primary.to)}（近 ${primary.days} 天）小港機場看板整理：${go ? `${k}飛${o}` : `${o}飛${k}`}有 ${primary.rows.length} 個直飛班號（${primary.rows.map((x) => x.code).join("、")}），同一天最多出現 ${primary.perDayMax} 班，飛行時間${r.time}。時間是${k}小港機場的當地時間（台灣時間）${go ? "，列的是起飛時間" : "，列的是抵達時間"}；${o}那一端的時間看板上沒有，這裡不列。`}
      </p>
      {goT && <Table locale={locale} title={ja ? `往路　${k} → ${o}（${k}の出発時刻）` : en ? `Outbound  ${k} → ${o} (departure time at ${k})` : `去程　${k} → ${o}（${k}起飛時間）`} timeLabel={ja ? "出発" : en ? "Departs" : "起飛"} t={goT} />}
      {backT && <Table locale={locale} title={ja ? `復路　${o} → ${k}（${k}の到着時刻）` : en ? `Return  ${o} → ${k} (arrival time at ${k})` : `回程　${o} → ${k}（${k}抵達時間）`} timeLabel={ja ? "到着" : en ? "Arrives" : "抵達"} t={backT} />}
      <p className="text-xs font-light text-(--muted) leading-relaxed">
        {ja
          ? `出典：高雄国際空港の運航情報（台湾政府のオープンデータ）を、このサイトが20分ごとに記録したものです。記録が抜けることもあるため、「確認」は直近 ${primary.days} 日のうち何日、運航情報に載っていたかを表し、完全な時刻表ではありません。時刻が複数あるものは、括弧内が確認できた日数です（季節による変更や曜日の違いでよくあります）。${d.updated ? `記録の最終更新：${d.updated}（台湾時間）。` : ""}ダイヤは変わりますので、ご予約の前に航空会社や空港の公式サイトでご確認ください。`
          : en
          ? `Source: the Kaohsiung International Airport flight board (government open data), recorded by this site every 20 minutes. Records occasionally miss, so "Seen" is the number of the last ${primary.days} days on which the flight appeared on the board, not a full timetable. Where times differ, the figure in brackets is the number of days it appeared (common with seasonal changes or different weekdays). ${d.updated ? `Records last updated: ${d.updated} (Taiwan time). ` : ""}Schedules change, so check the airline or airport website before booking.`
          : `出處：高雄國際航空站航班看板（政府開放資料），本站每 20 分鐘記錄一次；記錄偶爾會漏，所以「出現」是近 ${primary.days} 天裡有幾天在看板上看到，不是完整班表。時間有不同的，括號是出現的天數（常見於季節調整或不同星期）。${d.updated ? `記錄最後更新：${d.updated}（台灣時間）。` : ""}班表會調整，訂票前請以航空公司或機場官網為準。`}
      </p>
    </section>
  );
}
