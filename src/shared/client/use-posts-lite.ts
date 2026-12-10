"use client";

import { useSyncExternalStore } from "react";
import { isPostsLite, POSTS_LITE_URL, type PostsLite } from "@/shared/site/posts-lite";

// 文章即時層的清單（/posts-lite.json，shared/site/posts-lite.ts）：整頁只下載一次，/blog 的搜尋框跟 Ctrl+K 共用同一份
// （同一頁兩個元件各抓一次，HTTP 快取也擋不住「同時在路上」的兩個請求）。
// 不在載入頁面時抓：等使用者點搜尋框（focus）／打開 Ctrl+K 才呼叫 loadPostsLite()，沒有要搜尋的人一個位元組都不多下載。
// 失敗：狀態回到「沒載入」，下次 focus 再試；這段期間只是沒有即時層，伺服器的全文搜尋照常。

let data: PostsLite | null = null;
let pending: Promise<void> | null = null;
const listeners = new Set<() => void>();

export function loadPostsLite(): void {
  if (data || pending) return;
  pending = (async () => {
    try {
      const res = await fetch(POSTS_LITE_URL, { signal: AbortSignal.timeout(15_000) });
      if (!res.ok) {
        await res.body?.cancel().catch(() => {});
        throw new Error(`HTTP ${res.status}`);
      }
      const json: unknown = await res.json();
      if (!isPostsLite(json)) throw new Error("unexpected shape");
      data = json;
      for (const l of listeners) l();
    } catch {
      // 沒有即時層只是慢一點（等伺服器結果），不顯示錯誤
    } finally {
      pending = null;
    }
  })();
}

const subscribe = (onChange: () => void) => {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
};

/** 載好之前（或還沒呼叫 loadPostsLite）是 null */
export function usePostsLite(): PostsLite | null {
  return useSyncExternalStore(
    subscribe,
    () => data,
    () => null,
  );
}
