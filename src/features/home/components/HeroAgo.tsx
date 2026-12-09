"use client";

import { useSyncExternalStore } from "react";
import { agoText } from "@/shared/format";
import type { Locale } from "@/shared/i18n/config";

// 證據列「上次部署 N 分鐘前」的 N（2026-12-08）。證據列的資料是 "use cache"（最多快取幾分鐘、網站閒置時更久），
// 伺服器算的「12 分鐘前」可能已經過時——hydration 後改用瀏覽器的現在時間重算，之後每 30 秒看一次（分鐘變了才重畫；背景分頁不跑）。
// server snapshot＝null → 先顯示伺服器給的字，跟 HTML 一樣、不會 hydration mismatch。字變長變短不會跳版：整列一行、不換行。

const subscribe = (onChange: () => void) => {
  const id = setInterval(() => {
    if (!document.hidden) onChange();
  }, 30_000);
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(id);
    document.removeEventListener("visibilitychange", onChange);
  };
};
// 數字（不是 Date）：snapshot 要穩定，同一分鐘內不重畫
const minuteNow = () => Math.floor(Date.now() / 60_000);

export default function HeroAgo({ at, locale, initial }: { at: number; locale: Locale; initial: string }) {
  const minute = useSyncExternalStore(subscribe, minuteNow, () => null);
  return <>{minute === null ? initial : agoText(minute * 60_000 - at, locale)}</>;
}
