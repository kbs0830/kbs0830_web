import type { RouteInfo } from "@/features/airport-distance/lib/popular-routes";
import { AIRPORT_JA } from "@/features/airport-distance/lib/popular-routes-ja";
import { AIR_SCHEDULE_UPDATED } from "@/features/airport-distance/lib/air-schedule";
import { hm } from "@/features/airport-distance/lib/flight-calc";
import type { Locale } from "@/shared/i18n/config";

// 航線頁的「班表去程／回程」飛行時間（2026-12-12，GSC：回程比去程多約 50 分鐘，「日本→台灣」字群 71 字）。
// 數字是 popular-routes.ts 的 r.block（TDX 表定算出來的，build 時就有，不打任何 API）；兩個方向並排，本頁的方向用強調色框起來。
// 只有一個方向有直飛班次時另一格寫「沒有資料」；兩邊都沒有就整塊不顯示。伺服器元件，沒有 client JS。

export default function RouteBothWays({ r, locale = "zh-Hant" }: { r: RouteInfo; locale?: Locale }) {
  const { out, back } = r.block;
  if (out === null && back === null) return null;
  const en = locale === "en";
  const ja = locale === "ja";
  const lang = ja ? "ja" : en ? "en" : "zh";
  const tw = r.inbound ? r.to : r.from;
  const jp = r.inbound ? r.from : r.to;
  const name = (a: typeof tw) => (ja ? AIRPORT_JA[a.code].label : en ? a.snEn : a.sn);
  const time = (m: number | null) => (m === null ? (ja ? "データなし" : en ? "No data" : "無資料") : hm(m / 60, lang));
  const diff = out !== null && back !== null ? back - out : null;
  const cells = [
    { key: "out", label: ja ? "往路（台湾発）" : en ? "Outbound" : "去程", route: `${name(tw)} → ${name(jp)}`, m: out, here: !r.inbound },
    { key: "back", label: ja ? "復路（日本発）" : en ? "Return" : "回程", route: `${name(jp)} → ${name(tw)}`, m: back, here: r.inbound },
  ];
  const head = ja ? "時刻表の所要時間（往路・復路）" : en ? "Scheduled flight time, both ways" : "班表飛行時間 · 去程與回程";
  const sentence =
    diff === null
      ? ""
      : ja
        ? diff > 0
          ? `時刻表では、日本発のほうが台湾発より約${diff}分長くなっています（時差の1時間は引き済み。西向きは向かい風になりやすいためです）。`
          : "時刻表では、往路と復路の所要時間はほぼ同じです（時差の1時間は引き済み）。"
        : en
          ? diff > 0
            ? `On the timetable, the return from Japan takes about ${diff} minutes longer than the outbound (the 1-hour time difference is already removed; flying west is usually into the wind).`
            : "On the timetable, the two directions take about the same time (the 1-hour time difference is already removed)."
          : diff > 0
            ? `班表上，從日本飛回台灣比從台灣出發多約 ${diff} 分鐘（已扣掉 1 小時時差；往西飛通常逆風）。`
            : "班表上，去程和回程的飛行時間差不多（已扣掉 1 小時時差）。";
  const src = ja
    ? `出典：台湾交通部TDXの航空定期ダイヤ（${AIR_SCHEDULE_UPDATED}更新）。便名ごとに最も多い離着陸時刻から所要時間を出し、便名間の中央値をとっています。`
    : en
      ? `Source: MOTC TDX air timetable, updated ${AIR_SCHEDULE_UPDATED}. For each flight number, the most common departure and arrival times give the duration, and the median across flight numbers is shown.`
      : `資料：交通部 TDX 航空表定，更新於 ${AIR_SCHEDULE_UPDATED}。每個班號取最常見的起降時間算出飛行時間，再取各班號的中位數。`;
  return (
    <section className="mb-10" aria-labelledby="both-ways-h">
      <h2 id="both-ways-h" className="mb-3 text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
        {head}
      </h2>
      <div className="grid grid-cols-2 gap-3 mb-3">
        {cells.map((c) => (
          <div key={c.key} className={`rounded-sm border px-4 py-3 ${c.here ? "border-(--accent) bg-(--accent-light)" : "border-(--border)"}`}>
            <p className={`font-mono text-[11px] tracking-wide ${c.here ? "text-(--text)" : "text-(--muted)"}`}>{c.label}</p>
            <p className="mt-1 text-xl font-light text-(--text) font-mono">{time(c.m)}</p>
            <p className={`mt-1 text-xs font-light ${c.here ? "text-(--text)" : "text-(--muted)"}`}>{c.route}</p>
          </div>
        ))}
      </div>
      {sentence && <p className="text-sm font-light text-(--text) leading-relaxed mb-2">{sentence}</p>}
      <p className="text-xs font-light text-(--muted) leading-relaxed">{src}</p>
    </section>
  );
}
