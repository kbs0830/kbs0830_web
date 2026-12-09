import LineChip from "@/features/mrt/components/LineChip";
import { SOON_MIN, type LineOverview, type MetroStationRow } from "@/features/kaohsiung-transit-live/lib/khh-metro";

// 一條線的到站概況：上面一排圓點（一站一點，實心＝5 分鐘內有車進站），下面收起來的逐站清單（站號、月台、兩個方向的下一班）。
// 清單的「幾分鐘」是資料更新那一刻的數字，不會自己倒數（額度只夠 5 分鐘抓一次），所以文字一律寫「約」。
export default function MetroLineStrip({ overview, stations }: { overview: LineOverview; stations: MetroStationRow[] }) {
  const soon = (s: MetroStationRow) => s.dirs.some((d) => d.mins[0] !== undefined && d.mins[0] <= SOON_MIN);
  return (
    <section aria-label={overview.line} className="mt-8 first:mt-0">
      <h3 className="text-sm font-normal text-(--text)">
        {overview.line}
        <span className="ml-2 text-xs font-light text-(--muted)">
          {overview.soon}/{overview.stationCount} 站 {SOON_MIN} 分鐘內有車
        </span>
      </h3>
      <figure className="mt-3">
        <div role="img" aria-label={`${overview.line}各站：實心表示 ${SOON_MIN} 分鐘內有車進站，共 ${overview.soon} 站`} className="flex w-full items-center gap-[3px]">
          {stations.map((s) => (
            <span key={s.code} className={`h-2.5 min-w-0 flex-1 rounded-full border ${soon(s) ? "border-(--accent) bg-(--accent)" : "border-(--border) bg-(--bg)"}`} />
          ))}
        </div>
        <div className="mt-1 flex justify-between text-[11px] font-light text-(--muted)">
          <span>{stations[0]?.zh}</span>
          <span>{stations.at(-1)?.zh}</span>
        </div>
        <figcaption className="sr-only">每個圓點是一個車站，依站號排列。</figcaption>
      </figure>
      <details className="group mt-2 border-y border-(--border)">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-2 text-xs font-light text-(--muted) [&::-webkit-details-marker]:hidden">
          <span>逐站看下一班（{stations.length} 站）</span>
          <span aria-hidden className="font-mono transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
        </summary>
        <ul className="divide-y divide-(--border) pb-2">
          {stations.map((s) => (
            <li key={s.code} className="py-2.5">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                <LineChip system={s.system} code={s.code} />
                <span className="text-sm font-light text-(--text)">{s.zh}</span>
                {s.platform && <span className="text-xs font-light text-(--muted)">{s.platform}</span>}
              </div>
              <p className="mt-1 text-xs font-light text-(--muted)">
                {s.dirs.length === 0
                  ? "目前沒有列車資料"
                  : s.dirs.map((d, i) => (
                      <span key={d.dir}>
                        {i > 0 && "　"}
                        {d.dir}　
                        <b className="font-mono font-normal text-(--text) tabular-nums">{d.mins.length ? d.mins.slice(0, 2).map((m) => (m === 0 ? "進站" : `${m} 分`)).join("、") : "—"}</b>
                      </span>
                    ))}
              </p>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
