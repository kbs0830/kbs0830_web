"use client";

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";
import { onBfcacheRestore } from "@/shared/client/bfcache";

// 讀瀏覽器狀態（matchMedia、scrollY）一律走 useSyncExternalStore：
// server 用 getServerSnapshot 的值完成首次 render、hydration 後自動切到真實值，
// 不會 hydration mismatch，也不用再寫「useEffect 裡同步 setState」那種要壓
// eslint-disable 的 pattern（原本 Hero/HeroScene/Magnetic/NavBar 各寫了一份）。

/**
 * 抓一次 JSON（2026-11-25 從 5 個元件各自抄的 fetch().then() 合併）：async/await＋元件卸載就 abort，HTTP 不是 2xx 也算失敗。
 * guard：選用的型別守門，不過就當 "error"。
 * 回傳 null＝載入中、"error"＝失敗、其他＝資料。資料「合不合用」（例如 banks 是空的）由呼叫的元件自己判斷。
 */
export function useJson<T>(url: string, initial?: T, guard?: (x: unknown) => x is T): T | null | "error" {
  const [data, setData] = useState<{ url: string; value: T | "error" } | null>(() => (initial === undefined ? null : { url, value: initial }));
  // 伺服器先給了這個網址的資料（2026-12-04，/tools/jpy 第一屏）：第一次不重抓，之後 bfcache 回來、換網址照舊抓
  const skipFirst = useRef(initial === undefined ? null : url);
  // 從上一頁快取（bfcache）回來就重抓一次（2026-12-01）：整頁是從記憶體拿回來的，effect 不會自己再跑，畫面會停在離開那一刻的資料。
  // 重抓期間照舊顯示原本的值（url 沒變），抓到新的再換
  const [restored, setRestored] = useState(0);
  useEffect(() => onBfcacheRestore(() => setRestored((n) => n + 1)), []);
  const accepts = useEffectEvent((x: unknown) => !guard || guard(x));
  useEffect(() => {
    const skip = skipFirst.current === url && restored === 0;
    skipFirst.current = null;
    if (skip) return;
    const ctrl = new AbortController();
    void (async () => {
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) {
          // 錯誤回應也要把 body 處理掉：沒讀的話這個請求在瀏覽器裡一直算「進行中」（2026-12-03，高鐵剩餘座位 503 時頁面永遠等不到 networkidle）
          await res.body?.cancel().catch(() => {});
          throw new Error(`HTTP ${res.status}`);
        }
        const json: unknown = await res.json();
        // 200 但形狀不對（例如 {}）也算失敗，不讓元件拿到缺欄位的資料（2026-12-06 邊界狀態掃描）
        if (!accepts(json)) throw new Error("unexpected shape");
        setData({ url, value: json as T });
      } catch (e) {
        if ((e as Error).name !== "AbortError") setData({ url, value: "error" });
      }
    })();
    return () => ctrl.abort();
  }, [url, restored]);
  // 換網址時舊的資料不算數（還沒抓到新的就是載入中）
  return data && data.url === url ? data.value : null;
}

/** CSS media query 是否成立；server 端回傳 `null`（還不知道）。 */
export function useMediaQuery(query: string): boolean | null {
  return useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(query);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => null,
  );
}

// localStorage 寫入時通知同一頁的其他元件（別的分頁靠瀏覽器的 storage 事件）
const storageListeners = new Set<() => void>();
const subscribeStorage = (cb: () => void) => {
  storageListeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    storageListeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};

/**
 * localStorage 的一個字串值（2026-11-30 從 KanjiN5、ToolsExplorer 各抄一份的 store 合併）。
 * server 端、無痕模式讀不到時是 ""；寫入失敗（容量滿、被擋）就只是沒存，畫面照樣更新不了也不丟錯。
 */
export function useLocalStorage(key: string): [string, (value: string) => void] {
  const value = useSyncExternalStore(
    subscribeStorage,
    () => {
      try {
        return localStorage.getItem(key) ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );
  const set = (next: string) => {
    try {
      localStorage.setItem(key, next);
    } catch {}
    storageListeners.forEach((l) => l());
  };
  return [value, set];
}

export function usePrefersReducedMotion(): boolean {
  return useMediaQuery("(prefers-reduced-motion: reduce)") ?? false;
}

/** 目前主題的強調色（globals.css 的 --accent），切換深淺色時跟著變；server 端回傳 fallback。 */
export function useAccentColor(fallback = "#2d5a8e"): string {
  return useSyncExternalStore(
    (onChange) => {
      const mo = new MutationObserver(onChange);
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
      return () => mo.disconnect();
    },
    () => getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || fallback,
    () => fallback,
  );
}

/** 頁面是否已經捲過某個高度（px，或每次重新計算的函式，例如「一個視窗高」）。 */
export function useScrolledPast(threshold: number | (() => number)): boolean {
  const limit = () => (typeof threshold === "function" ? threshold() : threshold);
  return useSyncExternalStore(
    (onChange) => {
      window.addEventListener("scroll", onChange, { passive: true });
      window.addEventListener("resize", onChange);
      return () => {
        window.removeEventListener("scroll", onChange);
        window.removeEventListener("resize", onChange);
      };
    },
    () => window.scrollY > limit(),
    () => false,
  );
}

/**
 * 元素第一次進入視窗時加上 `data-shown` 屬性（只觸發一次），動畫本身交給 CSS
 * （globals.css 的 `[data-reveal]`）。直接改 DOM 屬性、不經過 React state，
 * 捲動時不會造成任何 re-render。
 */
export function useRevealOnce<T extends Element>(margin = 80) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.setAttribute("data-shown", "");
        io.disconnect();
      },
      { rootMargin: `0px 0px -${margin}px 0px` },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [margin]);
  return ref;
}
