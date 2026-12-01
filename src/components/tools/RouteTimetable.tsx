import { cacheLife } from "next/cache";
import type { RouteInfo } from "@/lib/tools/popular-routes";
import { BOARD_PLACES, timetable, type Timetable } from "@/lib/tools/route-timetable";
import { readDelays, delaysUpdatedAt } from "@/lib/travel/airport-delay-recorder";
import { monthDay, twStamp } from "@/lib/format";
import { twDate } from "../../../scripts/lib/tw-time.js";

// 航線頁的時刻表（高雄出發／飛往高雄的航線）。資料來源與限制見 lib/tools/route-timetable.ts。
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

function Table({ title, timeLabel, t }: { title: string; timeLabel: string; t: Timetable }) {
  return (
    <div className="mb-6">
      <h3 className="mb-2 text-sm font-light text-(--text)">{title}</h3>
      <table className="w-full text-sm font-light">
        <caption className="sr-only">{title}</caption>
        <thead>
          <tr className="border-y border-(--border) text-left text-[11px] text-(--muted) font-mono tracking-wide">
            <th scope="col" className="py-2 pr-3 font-normal">班號</th>
            <th scope="col" className="py-2 pr-3 font-normal">航空公司</th>
            <th scope="col" className="py-2 pr-3 font-normal">{timeLabel}</th>
            <th scope="col" className="py-2 text-right font-normal">出現</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-(--border) border-b border-(--border)">
          {t.rows.map((x) => (
            <tr key={x.code}>
              <th scope="row" className="py-2 pr-3 text-left font-mono font-normal text-(--text)">{x.code}</th>
              <td className="py-2 pr-3 text-(--muted)">{x.airline ?? "—"}</td>
              <td className="py-2 pr-3 font-mono text-(--text)">
                {x.main}
                {x.others.length > 0 && <span className="block text-xs text-(--muted)">{x.others.map((o) => `${o.t}（${o.n} 天）`).join("、")}</span>}
              </td>
              <td className="py-2 text-right font-mono text-xs text-(--muted)">
                {x.seen}/{t.days} 天
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default async function RouteTimetable({ r }: { r: RouteInfo }) {
  const other = r.from.code === "KHH" ? r.to : r.from;
  const d = await load(other.code);
  if (!d) return null;
  const primary = r.from.code === "KHH" ? d.out : d.back;
  if (!primary) return null;
  const go = r.from.code === "KHH";
  const k = "高雄", o = other.label;
  const goT = d.out, backT = d.back;
  return (
    <section className="mb-10" aria-labelledby="timetable-h">
      <h2 id="timetable-h" className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">時刻表 · Timetable</h2>
      <p className="mb-5 text-sm font-light text-(--text) leading-relaxed">
        依 {monthDay(primary.from)}–{monthDay(primary.to)}（近 {primary.days} 天）小港機場看板整理：{go ? `${k}飛${o}` : `${o}飛${k}`}有{" "}
        {primary.rows.length} 個直飛班號（{primary.rows.map((x) => x.code).join("、")}），同一天最多出現 {primary.perDayMax} 班，飛行時間{r.time}。
        時間是{k}小港機場的當地時間（台灣時間）{go ? "，列的是起飛時間" : "，列的是抵達時間"}；
        {o}那一端的時間看板上沒有，這裡不列。
      </p>
      {goT && <Table title={`去程　${k} → ${o}（${k}起飛時間）`} timeLabel="起飛" t={goT} />}
      {backT && <Table title={`回程　${o} → ${k}（${k}抵達時間）`} timeLabel="抵達" t={backT} />}
      <p className="text-xs font-light text-(--muted) leading-relaxed">
        出處：高雄國際航空站航班看板（政府開放資料），本站每 20 分鐘記錄一次；記錄偶爾會漏，所以「出現」是近 {primary.days} 天裡有幾天在看板上看到，
        不是完整班表。時間有不同的，括號是出現的天數（常見於季節調整或不同星期）。
        {d.updated ? `記錄最後更新：${d.updated}（台灣時間）。` : ""}班表會調整，訂票前請以航空公司或機場官網為準。
      </p>
    </section>
  );
}
