import { formatCode, lineOf, type SystemId } from "@/features/mrt/lib/data";

// 路線色小色塊＋站號。路線色只放在 12px 的方塊上，文字一律用主文字色（對比不看路線色）。
export default function LineChip({ system, code, big = false }: { system: SystemId; code: string; big?: boolean }) {
  const line = lineOf(system, code);
  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden className="inline-block size-3 shrink-0 rounded-[2px] border border-black/10" style={{ background: line ? `#${line.color}` : "transparent" }} />
      <span className={`text-(--text) tracking-wide tabular-nums ${big ? "text-3xl font-medium" : "text-base"}`}>{formatCode(system, code)}</span>
    </span>
  );
}
