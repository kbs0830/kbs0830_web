"use client";

import { useState, type ReactNode } from "react";
import Collapse from "@/shared/ui/Collapse";
import type { Locale } from "@/shared/i18n/config";
import { compareBy, useSortState, type SortState } from "@/shared/client/use-sort";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";

// 可排序的清單（2026-12-02）：每一列是 server 先畫好的 ReactNode（<li> 內容），這裡只負責排序＋排序列，
// 資料檔不會進 client bundle。每一列帶 values（各排序欄位的數字或字串，沒有值的排最後）。
// 沒開 JS 時照 server 給的順序（也就是預設排序）。
export type SortableItem<K extends string> = {
  id: string;
  values: Partial<Record<K, number | string | null>>;
  node: ReactNode;
};

export default function SortableList<K extends string>({
  id = "sort",
  options,
  defaultSort,
  items,
  locale = "zh-Hant",
  className = "divide-y divide-(--border) border-y border-(--border)",
  itemClassName,
  ordered = false,
  controlClassName = "mb-3",
  limit,
  moreLabel,
  lessLabel,
  colHead,
}: {
  id?: string;
  options: readonly SortOption<K>[];
  defaultSort: SortState<K>;
  items: readonly SortableItem<K>[];
  locale?: Locale;
  className?: string;
  /** 每個 <li> 的 class */
  itemClassName?: string;
  /** 用 <ol>（名次清單） */
  ordered?: boolean;
  controlClassName?: string;
  /** 預設只顯示前幾筆（排序之後的前幾筆），其餘用 <Collapse> 展開；筆數不超過就不出現按鈕 */
  limit?: number;
  /** 展開鈕文字，{n} 會換成被收起來的筆數（要給 Server Component 傳，所以不能是函式） */
  moreLabel?: string;
  lessLabel?: string;
  /** 欄名列：放在排序鈕跟清單之間 */
  colHead?: ReactNode;
}) {
  const [expanded, setExpanded] = useState(false);
  const [sort, setSort] = useSortState(id, options.map((o) => o.key), defaultSort);
  const rows = items.toSorted(compareBy((i) => i.values[sort.key], sort.dir));
  const List = ordered ? "ol" : "ul";
  const split = limit != null && rows.length > limit + 1 ? limit : rows.length; // 只多 1 筆就不收，收起來省不到什麼
  const head = rows.slice(0, split);
  const rest = rows.slice(split);
  return (
    <>
      <SortControl options={options} value={sort} onChange={setSort} locale={locale} className={controlClassName} />
      {colHead}
      <List className={className}>{head.map((i) => <li key={i.id} className={itemClassName}>{i.node}</li>)}</List>
      {rest.length > 0 && (
        <>
          <Collapse open={expanded}>
            <List start={ordered ? split + 1 : undefined} className={className.replace("border-y", "border-b")}>{rest.map((i) => <li key={i.id} className={itemClassName}>{i.node}</li>)}</List>
          </Collapse>
          <button type="button" aria-expanded={expanded} onClick={() => setExpanded((v) => !v)} className="mt-1 min-h-11 text-xs font-mono tracking-wide text-(--accent) underline underline-offset-4">
            {expanded ? (lessLabel ?? "收起") : (moreLabel ?? "展開其餘 {n} 筆").replace("{n}", String(rest.length))}
          </button>
        </>
      )}
    </>
  );
}
