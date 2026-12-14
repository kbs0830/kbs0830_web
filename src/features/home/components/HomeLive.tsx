"use client";

import { lazy, Suspense } from "react";
import { useMediaQuery } from "@/shared/client/hooks";
import type { Locale } from "@/shared/i18n/config";

// 首頁桌機「02 Live · 仕組み」（2026-12-14 八方討論共識 3），插在 01 製作物後面。**只有 lg（≥1024px）**：
//   - 手機、平板不 mount：伺服器 HTML 只有這一個空的 <section hidden lg:block>（＋保留高度），內容的程式碼 lazy() 分開打包，窄螢幕不下載
//   - 首頁維持純靜態（○）：資料全部是 mount 後打 /api/home-live（首頁不能加 connection()，整頁 RSC 會送兩份）
//   - 不跳版：section 先用固定高度把位置留好（下面 HomeLivePanel 每格固定高），內容進來不推動下面的區塊
// 高度跟著 rem 走（1920 以上首頁根字級放大，見 globals.css data-home-scale）
const HomeLivePanel = lazy(() => import("@/features/home/components/HomeLivePanel"));

// 62rem（第三批）＋今日市場氣氛那條 8.5rem（7rem＋間距 1.5rem，第四批）
export const LIVE_HEIGHT = "lg:h-[70.5rem]";

export default function HomeLive({ locale }: { locale: Locale }) {
  const lg = useMediaQuery("(width >= 64rem)");
  return (
    // aria-label 寫死（不用 aria-labelledby 指向標題）：標題在 lazy 載入的內容裡，掛上之前那個 id 不存在
    <section id="live" aria-label={locale === "en" ? "Live and how it works" : "即時與仕組み"} className={`hidden lg:block ${LIVE_HEIGHT} overflow-hidden`}>
      {lg && (
        <Suspense fallback={null}>
          <HomeLivePanel locale={locale} />
        </Suspense>
      )}
    </section>
  );
}
