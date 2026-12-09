"use client";

import { useOffline } from "next/offline";
import { useLocale } from "@/shared/client/use-locale";
import { ui } from "@/shared/i18n/ui";

// 離線提示（2026-11-30，Next 16.4 實驗功能 experimental.useOffline）：
// 站內換頁、預先載入連不上網路時，Next 不再丟錯，改成停在載入中、每 0.5～3 秒用 HEAD 探一次，連上了自動把剛才那一步做完。
// 這裡只負責告訴訪客「不是網站壞了，是你這邊沒網路」：在日本地鐵、機上用旅行工具最常遇到。
// 整頁重新整理那種離線由 public/sw.js 處理（讀過的文章給快取、沒讀過的給 /offline.html），兩邊不重疊。
// 版面照 DecisionTable 的存檔提示：畫面下方置中的小膠囊，用 --warn（這是「出事了」的狀態）。
// 外層一直都在（live region 要先存在，內容出現時讀螢幕軟體才會唸），但只寫 aria-live、不寫 role="status"：
// 每頁都掛著 role="status" 的話，頁面自己的狀態訊息用 getByRole("status") 找會變成兩個（E2E 實際擋下 4 個測試）
export default function OfflineNotice() {
  const offline = useOffline();
  const t = ui(useLocale());
  return (
    <div aria-live="polite" className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-6 pointer-events-none">
      {offline && (
        <p className="enter-up rounded-full border border-(--warn) bg-(--warn-lt) pill-4/8.5 py-2 text-xs text-(--warn) shadow-sm">
          {t.offline}
        </p>
      )}
    </div>
  );
}
