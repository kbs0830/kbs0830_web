"use client";

import { useState, useSyncExternalStore } from "react";

// 排序狀態（2026-12-02，使用者：「你的小工具要是有排名你就要給他可以選由高到低之類的！或是大到小小到大」）。
// 一個 hook 管「用哪個欄位、遞增或遞減」，狀態可以帶在網址上分享：?<id>=<欄位>.<asc|desc>（例：?sort=time.desc）。
// 初始值：網址上有就用網址，沒有就用 def（伺服器端與水合前一律是 def，不會有 hydration 差異）。
// 換排序時用 history.replaceState 改網址（不觸發 Next 換頁、不進歷史紀錄）。
export type SortDir = "asc" | "desc";
export type SortState<K extends string> = { key: K; dir: SortDir };

const noopSubscribe = () => () => {};

export function parseSort<K extends string>(raw: string | null, keys: readonly K[]): SortState<K> | null {
  if (!raw) return null;
  const [k, d] = raw.split(".");
  if (!keys.includes(k as K) || (d !== "asc" && d !== "desc")) return null;
  return { key: k as K, dir: d };
}

/** @param id 同一頁有多份清單時各用不同 id（網址參數名） */
export function useSortState<K extends string>(id: string, keys: readonly K[], def: SortState<K>) {
  const urlRaw = useSyncExternalStore(
    noopSubscribe,
    () => new URLSearchParams(window.location.search).get(id),
    () => null,
  );
  const [choice, setChoice] = useState<SortState<K> | null>(null);
  const state = choice ?? parseSort(urlRaw, keys) ?? def;
  const set = (next: SortState<K>) => {
    setChoice(next);
    const q = new URLSearchParams(window.location.search);
    if (next.key === def.key && next.dir === def.dir) q.delete(id);
    else q.set(id, `${next.key}.${next.dir}`);
    const qs = q.toString();
    history.replaceState(history.state, "", `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`);
  };
  return [state, set] as const;
}

/** 比較函式：數字或字串，null／undefined／NaN 一律排最後（不管升降） */
export function compareBy<T>(get: (item: T) => number | string | null | undefined, dir: SortDir) {
  const sign = dir === "asc" ? 1 : -1;
  return (a: T, b: T) => {
    const x = get(a);
    const y = get(b);
    const xn = x == null || (typeof x === "number" && Number.isNaN(x));
    const yn = y == null || (typeof y === "number" && Number.isNaN(y));
    if (xn || yn) return xn === yn ? 0 : xn ? 1 : -1;
    if (typeof x === "number" && typeof y === "number") return (x - y) * sign;
    return String(x).localeCompare(String(y), "zh-Hant", { numeric: true }) * sign;
  };
}
