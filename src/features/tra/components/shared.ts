"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import type { PickStation } from "@/shared/transport/StationPicker";
import { STATION_NAMES } from "@/features/tra/lib/network-data";
import { TRA_STATIONS } from "@/features/tra/lib/station-codes";
import type { Name } from "@/features/tra/lib/crossing-answer";

// 台鐵四個分頁共用的小東西（2026-12-03）：選站清單、站名↔站號、元件有沒有在畫面上、輪詢抓資料。

/** 注音略號（站名 → 略號）：站名搜尋時也能用注音找 */
const ZHUYIN = new Map(TRA_STATIONS.filter((s) => s.code).map((s) => [s.name, s.code as string]));

const codeOf = (v: number) => String(v).padStart(4, "0");
/** StationPicker 的 value 是數字，台鐵站號有前導 0（0900 基隆），所以用數字存、用的時候補回 4 位 */
export const stationCode = codeOf;

/** 全部有站名的站，給 StationPicker：中文／英文／站號／注音略號都搜得到 */
export const PICK_STATIONS: PickStation[] = Object.entries(STATION_NAMES).map(([code, [zh, en]]) => ({
  value: Number(code),
  name: zh,
  sub: en.replace(/_.+$/, ""),
  keys: [zh, en.replace(/_.+$/, ""), code, ZHUYIN.get(zh) ?? ""].filter(Boolean),
}));
export const PICK_STATIONS_EN: PickStation[] = PICK_STATIONS.map((s) => ({ ...s, name: s.sub ?? s.name, sub: s.name }));

const BY_ZH = new Map(Object.entries(STATION_NAMES).map(([code, [zh]]) => [zh, code]));
/** 站名 → 站號（找不到回 null） */
export const codeOfName = (n: Name) => BY_ZH.get(n.zh) ?? null;
export const validStation = (v: number) => codeOf(v) in STATION_NAMES;

/** 英文頁看得到站名的地方：站名是中文資料時要標 lang（e2e/i18n 不把它當漏翻）；這裡的英文站名沒有漢字，不必標 */
export const nm = (n: Name, en: boolean) => (en ? n.en : n.zh);

/**
 * 這個元件所在的分頁目前有沒有被選中（Tabs 把沒選中的面板標 hidden）：沒選中的分頁不抓資料、不輪詢、不載程式碼。
 * 不用 IntersectionObserver：頁面捲到很下面（例如 #numbers/type）再用網址切到上面的分頁時，分頁內容還是空的、高度 0，
 * 在視窗外，永遠不會「進到畫面」。不在分頁裡（沒有 tabpanel 祖先）就一直算顯示。
 */
export function useVisible(ref: RefObject<HTMLElement | null>): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const panel = ref.current?.closest<HTMLElement>("[role=tabpanel]") ?? null;
    const update = () => setVisible(panel === null || !panel.hasAttribute("hidden"));
    const raf = requestAnimationFrame(update);
    if (!panel) return () => cancelAnimationFrame(raf);
    const mo = new MutationObserver(update);
    mo.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    return () => {
      cancelAnimationFrame(raf);
      mo.disconnect();
    };
  }, [ref]);
  return visible;
}

/** 輸入停下來 ms 毫秒後才採用（打字時不要每個字都打一次 API） */
export function useDebounced<T>(value: T, ms = 450): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export const LIVE_POLL_MS = 180_000; // 跟伺服器快取一樣 3 分鐘：再快也只會拿到同一份

export interface Fetched<T> {
  data: T | null;
  /** 最後一次失敗的原因（有 data 時是「更新失敗，顯示的是舊資料」） */
  err: string | null;
  loading: boolean;
  /** 最後一次成功的時間（ms） */
  at: number;
  reload: () => void;
}

/**
 * 抓 JSON 並每 3 分鐘更新（背景分頁不更新）。active 為 false 或 url 為 null 時什麼都不做。
 * 失敗時保留同一個網址上次成功的資料，讓畫面可以寫「這是 18:20 的資料」而不是整塊空白。
 */
export function useFetched<T>(url: string | null, active: boolean, pollMs: number | null = LIVE_POLL_MS, initial?: { url: string; data: T; at: number }): Fetched<T> {
  const [state, setState] = useState<{ url: string; data: T | null; err: string | null; at: number } | null>(() => (initial ? { ...initial, err: null } : null));
  const [tries, setTries] = useState(0);
  // 伺服器先給的資料（2026-12-04，/tools/tra 第一屏）：第一次就不重抓同一個網址，等下一輪輪詢再更新
  const skipFirst = useRef(initial?.url ?? null);
  useEffect(() => {
    if (!url || !active) return;
    const skip = skipFirst.current === url;
    skipFirst.current = null;
    const ctl = new AbortController();
    const run = async () => {
      try {
        const r = await fetch(url, { signal: ctl.signal });
        const body = (await r.json()) as T & { error?: string };
        if (!r.ok || (body && typeof body === "object" && "error" in body && body.error)) throw new Error(body?.error ?? "network");
        setState({ url, data: body, err: null, at: Date.now() });
      } catch (e) {
        if (ctl.signal.aborted) return;
        const code = e instanceof Error && /^[a-z-]+$/.test(e.message) ? e.message : "network";
        setState((prev) => ({ url, data: prev?.url === url ? prev.data : null, err: code, at: prev?.url === url ? prev.at : 0 }));
      }
    };
    if (!skip) void run();
    const id = pollMs ? setInterval(() => !document.hidden && void run(), pollMs) : undefined;
    return () => {
      ctl.abort();
      clearInterval(id);
    };
  }, [url, active, pollMs, tries]);
  const cur = state && state.url === url ? state : null;
  return { data: cur?.data ?? null, err: cur?.err ?? null, loading: !!url && active && cur === null, at: cur?.at ?? 0, reload: () => setTries((n) => n + 1) };
}
