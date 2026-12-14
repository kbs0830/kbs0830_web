"use client";

import { lazy, Suspense } from "react";
import { useMediaQuery } from "@/shared/client/hooks";
import { HOME_WIDTH } from "@/shared/layout/home-width";

// 日文首頁的「今日のマーケット」（2026-12-14 第四批）：日文首頁沒有 02 Live，所以只放這一條，在製作物と自己紹介の間。
// 跟 HomeLive.tsx 同一套：伺服器只出空的 hidden lg:block section（固定高、不跳版），lg 以上才 lazy 載入內容、打 /api/home-live?part=market。
// 不是編號區塊（日文首頁的 01～04 不變）
const Panel = lazy(() => import("@/features/home/components/HomeMarketJaPanel"));

export default function HomeMarketJa() {
  const lg = useMediaQuery("(width >= 64rem)");
  return (
    <section id="market" aria-label="今日のマーケット" className="hidden lg:block lg:h-[9rem]">
      <div className={`${HOME_WIDTH} mx-auto px-6 h-28`}>
        {lg && (
          <Suspense fallback={null}>
            <Panel />
          </Suspense>
        )}
      </div>
    </section>
  );
}
