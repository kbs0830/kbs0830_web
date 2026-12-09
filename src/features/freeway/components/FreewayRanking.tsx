"use client";

import { useSortState } from "@/shared/client/use-sort";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import { sortRows, type SortKey } from "@/features/freeway/lib/model";
import { LEVEL_FILL, LEVEL_TEXT } from "@/features/freeway/components/levels";

// 國道壅塞排行（2026-12-06）：伺服器先挑出全國最慢的 N 段傳進來，這裡只負責「慢→快／快→慢」「依時速／依通過時間」切換
// （網址 ?rank=speed.asc 可分享）。每列左邊一條細槓＝時速（滿格 100 km/h），顏色是壅塞等級的 accent 深淺。
export interface RankRow {
  id: string;
  label: string;
  where: string;
  speed: number;
  timeSec: number;
  level: number;
  len: number;
}

const OPTIONS: readonly SortOption<SortKey>[] = [
  { key: "speed", label: "時速", asc: "慢 → 快", desc: "快 → 慢" },
  { key: "time", label: "通過這段要多久", asc: "短 → 長", desc: "長 → 短" },
];
const KEYS = OPTIONS.map((o) => o.key);

const mmss = (s: number) => (s >= 90 ? `${Math.round(s / 60)} 分鐘` : `${Math.round(s)} 秒`);

export default function FreewayRanking({ rows }: { rows: RankRow[] }) {
  const [sort, setSort] = useSortState<SortKey>("rank", KEYS, { key: "speed", dir: "asc" });
  const list = sortRows(rows, sort.key, sort.dir);
  return (
    <div>
      <SortControl options={OPTIONS} value={sort} onChange={setSort} />
      <ol className="mt-4 divide-y divide-(--border) border-y border-(--border)">
        {list.map((r) => (
          <li key={r.id} className="py-3">
            <div className="flex items-baseline justify-between gap-4">
              <p className="min-w-0 text-sm font-light text-(--text) text-pretty">
                <span className="font-normal">{r.label}</span> {r.where}
              </p>
              <p className="shrink-0 text-sm font-light tabular-nums text-(--text)">
                時速 <b className="font-medium">{r.speed}</b>
              </p>
            </div>
            <div className="mt-2 h-1.5 w-full rounded-full bg-(--surface)" aria-hidden>
              <div className="h-full rounded-full" style={{ width: `${Math.min(100, r.speed)}%`, background: LEVEL_FILL[r.level] }} />
            </div>
            <p className="mt-1.5 text-xs font-light text-(--muted)">
              {LEVEL_TEXT[r.level]}・這段 {r.len} 公里，現在開過去要 {mmss(r.timeSec)}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
