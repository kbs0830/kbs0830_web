import { nf } from "@/shared/format";
import type { AccidentData } from "@/features/kaohsiung-accidents/lib/model";
import type { Locale } from "@/shared/i18n/config";

// 高雄交通事故頁的圖表：星期 × 小時的熱度圖、逐年對照表（Server Component、零 JS），以及探索器用的 24 小時長條 HourBars。
// 要互動的（年份／嚴重度篩選、熱點地圖）在 AccidentExplorer.tsx。

const DAYS = ["週一", "週二", "週三", "週四", "週五", "週六", "週日"];
const DAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * 星期 × 小時熱度圖：全部年份、A1＋A2。顏色深淺＝該格事故數占最大格的比例（只用強調色一種顏色）。
 * 2026-12-03 健檢包 F：原本是 viewBox 360 寬的 SVG，手機上軸標字縮到 7px；改成 HTML 格線，標籤是真的 12px 文字。
 */
export function WeekHourHeat({ d, locale = "zh-Hant" }: { d: Pick<AccidentData, "weekHour">; locale?: Locale }) {
  const en = locale === "en";
  const days = en ? DAYS_EN : DAYS;
  const max = Math.max(1, ...d.weekHour.flat());
  const cell = (v: number) => `color-mix(in srgb, var(--accent) ${Math.round(7 + 93 * (v / max))}%, var(--surface))`;
  return (
    <figure className="max-w-xl">
      <div
        role="img"
        aria-label={en ? "Heat map of crashes by day of the week and hour: weekday mornings 7–9 and evenings 5–7 are busiest" : "一週七天、每個小時的事故數熱度圖：平日早上 7 到 9 點與傍晚 5 到 7 點最多"}
        className="grid gap-px text-xs text-(--muted)"
        style={{ gridTemplateColumns: "2.25rem repeat(24, minmax(0, 1fr))" }}
      >
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="font-mono text-center" aria-hidden="true">
            {h % 6 === 0 ? h : ""}
          </span>
        ))}
        {d.weekHour.map((row, wd) => (
          <div key={wd} className="contents">
            <span className="pr-1 text-right leading-4">{days[wd]}</span>
            {row.map((v, h) => (
              <span
                key={h}
                className="h-4 rounded-[2px]"
                style={{ background: cell(v) }}
                title={en ? `${days[wd]} ${h}:00–${h}:59: ${nf.format(v)} crashes` : `${days[wd]} ${h}:00–${h}:59：${nf.format(v)} 起`}
              />
            ))}
          </div>
        ))}
      </div>
      <figcaption className="text-xs text-(--muted) font-light leading-relaxed mt-2 flex flex-wrap items-center gap-x-2">
        <span>{en ? "Fewer" : "少"}</span>
        <span className="inline-block w-24 h-2.5 rounded-sm" style={{ background: `linear-gradient(90deg, ${cell(0)}, ${cell(max)})` }} aria-hidden="true" />
        <span>{en ? `More (busiest hour: ${nf.format(max)})` : `多（最多的一格 ${nf.format(max)} 起）`}</span>
        <span className="basis-full">{en ? "Horizontal axis: hours 0–23. All years, fatal and injury crashes (A1 + A2) combined." : "橫軸：0–23 時。全部年份、傷亡事故（A1＋A2）合計。"}</span>
      </figcaption>
    </figure>
  );
}

/** 24 小時長條（探索器用，跟著篩選變）：最多的那一小時用強調色原色，其他淡一點；軸標 12px（共用的 BarChart 軸標是 11px） */
export function HourBars({ hours, en, label }: { hours: number[]; en: boolean; label: string }) {
  const max = Math.max(1, ...hours);
  const peak = hours.indexOf(max);
  return (
    <figure className="max-w-xl">
      <div role="img" aria-label={label} className="flex items-end gap-px h-28">
        {hours.map((v, h) => (
          <span
            key={h}
            className="flex-1 rounded-t-[2px]"
            style={{ height: `${Math.max(2, (v / max) * 100)}%`, background: h === peak ? "var(--accent)" : "color-mix(in srgb, var(--accent) 45%, var(--surface))" }}
            title={en ? `${h}:00–${h}:59  ${nf.format(v)} crashes` : `${h}:00–${h}:59　${nf.format(v)} 起`}
          />
        ))}
      </div>
      <figcaption className="flex justify-between text-xs text-(--muted) font-mono mt-2">
        <span>{en ? "0:00" : "0 時"}</span>
        <span>6</span>
        <span>12</span>
        <span>18</span>
        <span>{en ? "23:00" : "23 時"}</span>
      </figcaption>
    </figure>
  );
}

const th = "py-2 pr-3 font-normal text-xs text-(--muted) font-mono tracking-wide text-right";

/** 逐年對照表：高雄的 A1／A2，以及全國 A1（對照用） */
export function YearlyTable({ d, locale = "zh-Hant" }: { d: Pick<AccidentData, "years" | "yearly" | "national">; locale?: Locale }) {
  const en = locale === "en";
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm font-light">
        <thead>
          <tr className="border-b border-(--border)">
            <th className={`${th} text-left`}>{en ? "Year" : "年"}</th>
            <th className={th}>{en ? "Fatal crashes A1" : "死亡事故 A1"}</th>
            <th className={th}>{en ? "Deaths" : "死亡人數"}</th>
            <th className={th}>{en ? "Injury crashes A2" : "受傷事故 A2"}</th>
            <th className={`${th} hidden sm:table-cell`}>{en ? "Injured" : "受傷人數"}</th>
            <th className={`${th} hidden sm:table-cell`}>{en ? "Taiwan A1" : "全國 A1"}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-(--border) font-mono">
          {d.years.map((y) => {
            const v = d.yearly[String(y)];
            const n = d.national[String(y)];
            return (
              <tr key={y}>
                <td className="py-2 pr-3 text-(--text)">{y}</td>
                <td className="py-2 pr-3 text-right text-(--text)">{nf.format(v.a1)}</td>
                <td className="py-2 pr-3 text-right text-(--text)">{nf.format(v.dead)}</td>
                <td className="py-2 pr-3 text-right text-(--text)">{nf.format(v.a2)}</td>
                <td className="py-2 pr-3 text-right text-(--muted) hidden sm:table-cell">{nf.format(v.injured)}</td>
                <td className="py-2 pr-3 text-right text-(--muted) hidden sm:table-cell">{n ? nf.format(n.a1) : "—"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
