"use client";

import type { ReactNode } from "react";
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
}) {
  const [sort, setSort] = useSortState(id, options.map((o) => o.key), defaultSort);
  const rows = items.toSorted(compareBy((i) => i.values[sort.key], sort.dir));
  const List = ordered ? "ol" : "ul";
  return (
    <>
      <SortControl options={options} value={sort} onChange={setSort} locale={locale} className={controlClassName} />
      <List className={className}>{rows.map((i) => <li key={i.id} className={itemClassName}>{i.node}</li>)}</List>
    </>
  );
}
