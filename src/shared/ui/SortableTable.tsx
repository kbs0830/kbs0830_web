"use client";

import type { ReactNode } from "react";
import type { Locale } from "@/shared/i18n/config";
import { compareBy, useSortState, type SortState } from "@/shared/client/use-sort";
import SortControl, { type SortOption } from "@/shared/ui/SortControl";

// 可排序的表格（2026-12-02）：跟 SortableList 同一套，只是輸出 <table>。
// 手機上不靠點欄位標題排序（太小），改用上方「排序：XX ▼」＋方向鈕；表頭 <thead>、每列的 <td> 都由 server 畫好傳進來。
// foot 是不參與排序的列（例如「其他 N 座機場」）。
export type SortableRow<K extends string> = {
  id: string;
  values: Partial<Record<K, number | string | null>>;
  /** 這一列的 <td>…（不含 <tr>） */
  cells: ReactNode;
  rowClassName?: string;
};

export default function SortableTable<K extends string>({
  id = "sort",
  options,
  defaultSort,
  rows,
  head,
  foot,
  locale = "zh-Hant",
  regionLabel,
  tableClassName = "w-full text-sm font-light",
  bodyClassName = "divide-y divide-(--border) font-mono",
}: {
  id?: string;
  options: readonly SortOption<K>[];
  defaultSort: SortState<K>;
  rows: readonly SortableRow<K>[];
  /** <thead> 裡面的內容（<tr>…） */
  head: ReactNode;
  foot?: ReactNode;
  locale?: Locale;
  /** 表格可左右捲動的區域說明（給讀屏） */
  regionLabel: string;
  tableClassName?: string;
  bodyClassName?: string;
}) {
  const [sort, setSort] = useSortState(id, options.map((o) => o.key), defaultSort);
  const sorted = rows.toSorted(compareBy((r) => r.values[sort.key], sort.dir));
  return (
    <>
      <SortControl options={options} value={sort} onChange={setSort} locale={locale} className="mb-2" />
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={regionLabel}>
        <table className={tableClassName}>
          <thead>{head}</thead>
          <tbody className={bodyClassName}>
            {sorted.map((r) => (
              <tr key={r.id} className={r.rowClassName}>
                {r.cells}
              </tr>
            ))}
            {foot}
          </tbody>
        </table>
      </div>
    </>
  );
}
