import { nf } from "@/lib/format";
import type { AccidentData } from "@/lib/accidents/model";
import type { Locale } from "@/lib/i18n/config";

// 高雄交通事故頁的兩個靜態圖表（Server Component、純 SVG、零 JS）：星期 × 小時的熱度圖、逐年對照表。
// 要互動的（年份／嚴重度篩選、熱點地圖）在 AccidentExplorer.tsx。

const DAYS = ["週一", "週二", "週三", "週四", "週五", "週六", "週日"];
const DAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** 星期 × 小時熱度圖：全部年份、A1＋A2。顏色深淺＝該格事故數占最大格的比例（只用強調色一種顏色）。 */
export function WeekHourHeat({ d, locale = "zh-Hant" }: { d: Pick<AccidentData, "weekHour">; locale?: Locale }) {
  const en = locale === "en";
  const days = en ? DAYS_EN : DAYS;
  const W = 360;
  const left = 26;
  const top = 14;
  const cw = (W - left - 2) / 24;
  const ch = 16;
  const H = top + ch * 7 + 4;
  const max = Math.max(1, ...d.weekHour.flat());
  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full max-w-xl h-auto" role="img" aria-label={en ? "Heat map of crashes by day of the week and hour: weekday mornings 7–9 and evenings 5–7 are busiest" : "一週七天、每個小時的事故數熱度圖：平日早上 7 到 9 點與傍晚 5 到 7 點最多"}>
        {[0, 6, 12, 18, 23].map((h) => (
          <text key={h} x={left + cw * h + cw / 2} y={9} textAnchor="middle" fontSize={9} className="font-mono" style={{ fill: "var(--muted)" }}>
            {h}
          </text>
        ))}
        {d.weekHour.map((row, wd) => (
          <g key={wd}>
            <text x={left - 4} y={top + ch * wd + ch / 2 + 3} textAnchor="end" fontSize={9.5} style={{ fill: "var(--muted)" }}>
              {days[wd]}
            </text>
            {row.map((v, h) => (
              <rect key={h} x={left + cw * h + 0.5} y={top + ch * wd + 0.5} width={cw - 1} height={ch - 1} rx={1.5} style={{ fill: "var(--accent)" }} opacity={0.07 + 0.93 * (v / max)}>
                {/* <title> 的內容要是「單一字串」：React 19 對多個文字子節點會 hydration 出錯 */}
                <title>{en ? `${days[wd]} ${h}:00–${h}:59: ${nf.format(v)} crashes` : `${days[wd]} ${h}:00–${h}:59：${nf.format(v)} 起`}</title>
              </rect>
            ))}
          </g>
        ))}
      </svg>
      <figcaption className="text-[11px] text-(--muted) font-light leading-relaxed mt-2">
        {en ? "Horizontal axis: hours 0–23; darker means more crashes. All years, fatal and injury crashes (A1 + A2) combined." : "橫軸：0–23 時；越深＝事故越多。全部年份、傷亡事故（A1＋A2）合計。"}
      </figcaption>
    </figure>
  );
}

const th = "py-2 pr-3 font-normal text-[11px] text-(--muted) font-mono tracking-wide text-right";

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
