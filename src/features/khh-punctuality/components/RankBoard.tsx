"use client";

import { useState } from "react";
import SortableList, { type SortableItem } from "@/shared/ui/SortableList";
import type { SortOption } from "@/shared/ui/SortControl";
import type { Group } from "@/features/khh-punctuality/lib/punctuality";

// 準點率排名（航點、航空公司共用）：一列一個項目，主角是準點率那個大數字＋一條長條，下面一行小字放班數、平均晚幾分、延誤與取消。
// 排序可以換欄位、切高→低／低→高（預設準點率高→低，網址 ?<id>=<欄位>.<方向> 可分享）。樣本不足（< minSample 班）的只列班數、不進排名。
// 範圍切換（日本線／全部）是這裡的狀態；沒開 JS 時顯示 server 先畫好的第一個範圍＋預設排序。

type Key = "ontime" | "delay" | "cancel" | "n";
const OPTIONS: readonly SortOption<Key>[] = [
  { key: "ontime", label: "準點率" },
  { key: "delay", label: "平均延誤", asc: "短 → 長", desc: "長 → 短" },
  { key: "cancel", label: "取消率" },
  { key: "n", label: "班次數", asc: "少 → 多", desc: "多 → 少" },
];

export interface Scope {
  key: string;
  label: string;
  groups: Group[];
}

const chip = "inline-flex min-h-11 items-center rounded-sm border px-4 text-sm font-light outline-hidden transition-colors focus-visible:border-(--accent)";
const chipOn = "border-(--accent) bg-(--surface) text-(--text)";
const chipOff = "border-(--border) text-(--muted) hover:border-(--field-border) hover:text-(--text)";

function Row({ g, showKey }: { g: Group; showKey: boolean }) {
  return (
    <div className="min-w-0 py-3" data-testid="pu-row">
      <div className="flex items-baseline justify-between gap-3">
        <span className="min-w-0 text-[15px] font-light text-(--text)">
          {g.label}
          {showKey && <span className="ml-2 font-mono text-xs text-(--muted)">{g.key}</span>}
        </span>
        <span className="shrink-0 font-mono text-lg tabular-nums text-(--text)">{g.onTimePct}%</span>
      </div>
      <div aria-hidden className="mt-1.5 h-2 rounded-xs bg-(--surface)">
        <div className="h-full rounded-xs bg-(--accent)" style={{ width: `${Math.max(0.5, g.onTimePct ?? 0)}%` }} />
      </div>
      <p className="mt-1.5 text-xs leading-relaxed text-(--muted)">
        <span className="font-mono tabular-nums">{g.n}</span> 班 · 平均晚 <span className="font-mono tabular-nums">{g.avgDelay ?? 0}</span> 分 · 延誤 <span className="font-mono tabular-nums">{g.late}</span> 班 · 取消{" "}
        <span className="font-mono tabular-nums">{g.cancelled}</span> 班（<span className="font-mono tabular-nums">{g.cancelPct ?? 0}%</span>）
      </p>
    </div>
  );
}

export default function RankBoard({ id, label, scopes, showKey = false, minSample, limit = 10 }: { id: string; label: string; scopes: Scope[]; showKey?: boolean; minSample: number; limit?: number }) {
  const [scopeKey, setScopeKey] = useState(scopes[0].key);
  const scope = scopes.find((s) => s.key === scopeKey) ?? scopes[0];
  const ranked = scope.groups.filter((g) => g.enough);
  const few = scope.groups.filter((g) => !g.enough);
  const items: SortableItem<Key>[] = ranked.map((g) => ({
    id: g.key,
    values: { ontime: g.onTimePct, delay: g.avgDelay, cancel: g.cancelPct, n: g.n },
    node: <Row g={g} showKey={showKey} />,
  }));
  return (
    <div data-testid={`pu-board-${id}`}>
      {scopes.length > 1 && (
        <div role="group" aria-label={`${label}：範圍`} className="mb-3 flex flex-wrap gap-2">
          {scopes.map((s) => (
            <button key={s.key} type="button" aria-pressed={s.key === scope.key} onClick={() => setScopeKey(s.key)} className={`${chip} ${s.key === scope.key ? chipOn : chipOff}`}>
              {s.label}
            </button>
          ))}
        </div>
      )}
      {items.length > 0 ? (
        <SortableList
          id={id}
          options={OPTIONS}
          defaultSort={{ key: "ontime", dir: "desc" }}
          items={items}
          limit={limit}
          moreLabel="再看其餘 {n} 個"
          lessLabel="收起"
          className="divide-y divide-(--border) border-y border-(--border)"
        />
      ) : (
        <p className="border-y border-(--border) py-4 text-sm font-light text-(--muted)">這個範圍裡還沒有任何一個項目的班次夠多（至少 {minSample} 班），暫時不排名。</p>
      )}
      {few.length > 0 && (
        <div className="mt-3" data-testid="pu-few">
          <p className="text-xs leading-relaxed text-(--muted)">樣本不足（已結束的班次不到 {minSample} 班），不排名：</p>
          <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs font-light text-(--muted)">
            {few.map((g) => (
              <li key={g.key}>
                {g.label} <span className="font-mono tabular-nums">{g.n}</span> 班
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
