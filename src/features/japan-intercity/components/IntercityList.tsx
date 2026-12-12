"use client";

import { useState, type ReactNode } from "react";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import { compareBy, useSortState } from "@/shared/client/use-sort";

// 日本城市間交通時間的清單（2026-12-08）：地區切換＋排序。每張卡是 server 畫好的 ReactNode（資料檔不進 client bundle），
// 這裡只決定顯示哪幾張、照什麼順序。沒開 JS 時全部照預設順序顯示。
// 地區不放網址（排序有：?sort=time.asc），地區是看完就換的，分享網址時通常想給的是「全部」。
type Key = "rec" | "time";
const OPTIONS: SortOption<Key>[] = [
  { key: "rec", label: "依地區（東京到北海道）", asc: "東京 → 北海道", desc: "北海道 → 東京" },
  { key: "time", label: "最快要多久", asc: "短 → 長", desc: "長 → 短" },
];

export type IntercityItem = { id: string; area: string; rec: number; time: number; node: ReactNode };

const chip = "min-h-11 rounded-sm border px-3 text-sm font-light transition-colors";
const on = "border-(--accent) text-(--accent) bg-(--accent-light)";
const off = "border-(--border) text-(--muted) hover:text-(--accent) hover:border-(--accent)";

export default function IntercityList({ areas, items }: { areas: { id: string; label: string }[]; items: IntercityItem[] }) {
  const [area, setArea] = useState<string>("all");
  const [sort, setSort] = useSortState<Key>("sort", ["rec", "time"], { key: "rec", dir: "asc" });
  const shown = items.filter((i) => area === "all" || i.area === area).toSorted(compareBy((i) => i[sort.key], sort.dir));
  const count = (id: string) => (id === "all" ? items.length : items.filter((i) => i.area === id).length);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div role="group" aria-label="地區" className="flex flex-wrap gap-2">
          {[{ id: "all", label: "全部" }, ...areas].map((a) => (
            <button key={a.id} type="button" aria-pressed={area === a.id} onClick={() => setArea(a.id)} className={`${chip} ${area === a.id ? on : off}`}>
              {a.label}
              {/* 選中時底色是 --accent-light：深色模式下 --muted 對比不到 4.5:1（a11y-sitemap 抓到），改跟文字同色 */}
              <span className={`ml-1.5 font-mono text-[11px] ${area === a.id ? "" : "text-(--muted)"}`}>{count(a.id)}</span>
            </button>
          ))}
        </div>
        <SortControl options={OPTIONS} value={sort} onChange={setSort} className="" />
      </div>
      <p className="sr-only" aria-live="polite">
        顯示 {shown.length} 條路線
      </p>
      {/* 圖例緊貼清單上方：看長條時眼睛不用跳回頁首（Gemini 第二輪建議） */}
      <p className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-light text-(--muted)">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-full bg-(--accent)" />
          最快的班次
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2 w-4 rounded-full bg-(--accent) opacity-35" />
          同種車較慢的班次
        </span>
        <span>點一列看說明與官方出處</span>
      </p>
      {/* 時間軸刻度：跟每列的長條同寬，一格 1 小時（AXIS_MAX＝240 分） */}
      <div aria-hidden className="relative mt-3 h-4 font-mono text-[11px] text-(--muted)">
        {[0, 1, 2, 3, 4].map((h) => (
          <span key={h} className={`absolute top-0 whitespace-nowrap ${h === 0 ? "" : h === 4 ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ left: `${h * 25}%` }}>
            {h === 0 ? "0" : `${h} 小時`}
          </span>
        ))}
      </div>
      <ul data-testid="intercity-list" className="mt-1 divide-y divide-(--border) border-y border-(--border)">
        {shown.map((i) => (
          <li key={i.id} data-area={i.area}>
            {i.node}
          </li>
        ))}
      </ul>
    </>
  );
}
