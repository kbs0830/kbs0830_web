"use client";

import { useEffect } from "react";

// 舊錨點轉到新位置（2026-12-03 台鐵 5 個分頁併成 4 個）：#trains（車種辨識）現在是「車次與車種」分頁裡的「認車種」段落。
// 外面存著的連結（書籤、別頁的連結）不會壞：載入時與網址 hash 改變時把 #trains 換成 #numbers/type，再通知 Tabs 重新讀 hash。
// #numbers、#codes、#crossing、#live 沒變，不用轉。
const MOVED: Record<string, string> = { trains: "numbers/type" };

export default function LegacyHash() {
  useEffect(() => {
    const fix = () => {
      const to = MOVED[decodeURIComponent(location.hash.slice(1)).split("/")[0]];
      if (!to) return;
      history.replaceState(history.state, "", `${location.pathname}${location.search}#${to}`);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    };
    fix();
    window.addEventListener("hashchange", fix);
    return () => window.removeEventListener("hashchange", fix);
  }, []);
  return null;
}
