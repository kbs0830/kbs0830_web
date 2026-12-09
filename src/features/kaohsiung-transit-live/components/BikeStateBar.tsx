import type { BikeSummary } from "@/features/kaohsiung-transit-live/lib/khh-bike";

// 全市 YouBike 站況的堆疊橫條（圖）＋圖例（文字與數字，不靠顏色分辨）。Server Component。
// 有車＝accent 實心；有車但車位滿了＝accent 淡底＋框；沒車＝虛線框；暫停營運／沒資料＝灰底。
export default function BikeStateBar({ s }: { s: BikeSummary }) {
  const full = s.full;
  const has = s.hasBike - full;
  const parts = [
    { key: "has", label: "有車可借", n: has, cls: "bg-(--accent)", dot: "bg-(--accent)" },
    { key: "full", label: "有車但車位滿了（不能還）", n: full, cls: "bg-(--accent-light) border-y border-(--accent)", dot: "bg-(--accent-light) border border-(--accent)" },
    { key: "empty", label: "沒車了", n: s.empty, cls: "bg-(--bg) border-y border-dashed border-(--text)", dot: "border border-dashed border-(--text)" },
    { key: "stopped", label: "暫停營運", n: s.stopped + s.unknown, cls: "bg-(--border)", dot: "bg-(--border)" },
  ];
  const total = Math.max(1, s.total);
  return (
    <figure className="mt-4">
      <div role="img" aria-label={`全市 ${s.total} 站：${parts.map((p) => `${p.label} ${p.n} 站`).join("、")}`} className="flex h-4 w-full overflow-hidden rounded-sm border border-(--border)">
        {parts.map((p) => p.n > 0 && <span key={p.key} style={{ width: `${(p.n / total) * 100}%` }} className={p.cls} />)}
      </div>
      <figcaption className="mt-3 grid grid-cols-1 gap-x-6 gap-y-1 text-xs font-light text-(--muted) sm:grid-cols-2">
        {parts.map((p) => (
          <span key={p.key} className="flex items-center gap-2">
            <span aria-hidden className={`inline-block size-3 shrink-0 rounded-[2px] ${p.dot}`} />
            <span>
              {p.label}　<b className="font-mono font-normal text-(--text)">{p.n}</b> 站
            </span>
          </span>
        ))}
        <span className="sm:col-span-2">橫條長度＝站數比例，全市共 {s.total} 站。</span>
      </figcaption>
    </figure>
  );
}
