"use client";

import { useEffect, useState } from "react";
import { useJson, useLocalStorage } from "@/shared/client/hooks";

// 首頁桌機即時資料的共用抓法（2026-12-14，02 Live 第三批抽出來，第四批日文首頁的市場氣氛卡也用）：
//   - 每 refreshMs 換一次網址（&n=第幾輪）讓 useJson 重抓；背景分頁不數（不輪詢）
//   - 成功的那份存 localStorage；抓不到（或這一輪還在抓）就回上一次成功的，畫面照樣有數字＋「更新於」
export function useLastGood<T extends { at: number }>(url: string, storageKey: string, guard: (x: unknown) => x is T, refreshMs = 180_000): T | null {
  const [round, setRound] = useState(0);
  useEffect(() => {
    const id = setInterval(() => {
      if (!document.hidden) setRound((n) => n + 1);
    }, refreshMs);
    return () => clearInterval(id);
  }, [refreshMs]);
  const fresh = useJson<T>(`${url}${url.includes("?") ? "&" : "?"}n=${round}`, undefined, guard);

  const [stored, setStored] = useLocalStorage(storageKey);
  useEffect(() => {
    if (fresh && fresh !== "error") setStored(JSON.stringify(fresh));
  }, [fresh, setStored]);
  if (fresh && fresh !== "error") return fresh;
  if (!stored) return null;
  try {
    const v: unknown = JSON.parse(stored);
    return guard(v) ? v : null;
  } catch {
    return null;
  }
}
