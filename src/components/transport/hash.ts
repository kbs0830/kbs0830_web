"use client";

import { useState, useSyncExternalStore } from "react";

// 交通工具的「選取狀態寫進網址」（2026-12-03，parts/18.md §10.1-2）：#<分頁>/<參數1>/<參數2>，例如 #crossing/803/2。
// Tabs 只看第一段決定開哪個分頁（ui/Tabs.tsx），後面的參數由各工具自己解讀；重新整理、分享連結都還原。
//   - writeHash：工具自己改了選擇 → replaceState（不觸發 hashchange、不進瀏覽紀錄）
//   - goToHash：「改查這班」跨分頁跳 → 設 location.hash（觸發 hashchange：Tabs 換頁、目標工具讀參數），再把分頁列捲進畫面
const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const read = () => decodeURIComponent(location.hash.slice(1));

/** 網址 hash 第一段是 tab 時回傳後面的參數（字串陣列），否則 null；伺服器端一律 null */
export function useHashParams(tab: string): string[] | null {
  const h = useSyncExternalStore(subscribe, read, () => "");
  const [head, ...rest] = h.split("/");
  return head === tab ? rest : null;
}

/** 網址參數變了（載入、上一頁、別的分頁跳過來）就呼叫 apply 一次。用「render 時比對上一次的值」的寫法，不用 effect 裡 setState。 */
export function useHashSync(tab: string, apply: (params: string[]) => void) {
  const params = useHashParams(tab);
  const key = params ? params.join("/") : null;
  const [seen, setSeen] = useState<string | null>(null);
  if (key !== seen) {
    setSeen(key);
    if (params) apply(params);
  }
}

export function writeHash(tab: string, parts: (string | number)[]) {
  history.replaceState(history.state, "", `${location.pathname}${location.search}#${[tab, ...parts].join("/")}`);
}

export function goToHash(tab: string, parts: (string | number)[] = []) {
  location.hash = [tab, ...parts].join("/");
  // 分頁列在上方：捲到分頁列，讓使用者看到換頁了（reduced-motion 時直接跳）
  const list = document.querySelector<HTMLElement>("[role=tablist]");
  if (list) list.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}
