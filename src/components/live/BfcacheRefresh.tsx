"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { onBfcacheRestore } from "@/lib/client/bfcache";
import { isBfcachePage } from "../../../scripts/lib/bfcache-pages.js";

// 公開即時頁從上一頁快取（bfcache）回來時，跟伺服器重新要一次頁面資料（2026-12-01，新技術第五輪 A1）。
// 前門把這些頁的 no-store 換成 no-cache 之後，按上一頁會直接從記憶體拿回整頁——畫面上的雷達架數、可用率、倒數是離開那一刻的。
// router.refresh() 只重抓 Server Component 的內容（Suspense 裡的即時資料），不整頁重載、捲動位置不動；跟 AutoRefresh 同一招。
// 其他頁是靜態的，不用刷；client 元件自己抓的資料由 useJson（lib/client/hooks.ts）各自重抓。掛在 SiteDocument，全站一份
export default function BfcacheRefresh() {
  const router = useRouter();
  useEffect(
    () =>
      onBfcacheRestore(() => {
        if (isBfcachePage(location.pathname)) router.refresh();
      }),
    [router],
  );
  return null;
}
