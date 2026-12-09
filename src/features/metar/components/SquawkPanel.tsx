import { Suspense } from "react";
import SquawkDecoder from "@/features/metar/components/SquawkDecoder";
import type { Locale } from "@/shared/i18n/config";

// 轉頻碼（Squawk）解讀（原 /tools/squawk，2026-12-02 併進 /tools/metar 的 #squawk 分頁）：中英文共用。
// 2026-11-30：資料與出處在 features/metar/lib/squawk.ts。常見問答併進 metar 那頁的 FAQ
export default function SquawkPanel({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <>
      <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">
        {en ? "What is that 4-digit number on a flight tracker? 7700 means an emergency. What about the others?" : "飛機雷達上那串 4 位數是什麼？7700 代表緊急狀況，其他呢？"}
      </p>
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[420px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[742px] sm:min-h-[653px]" />}>
        <SquawkDecoder locale={locale} />
      </Suspense>
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>
              A squawk code is the 4-digit number an aircraft&rsquo;s transponder reports to secondary radar, which lets controllers tell aircraft apart on the screen. Each digit is 0–7 (octal), so there are 4,096 codes. Most of the time a controller assigns one for that flight only and it means nothing by itself; only a few codes have a fixed meaning.
            </p>
            <p>
              This tab only lists codes I could source and that agree across sources: 7500, 7600 and 7700 are ICAO standards used worldwide; 1200 (visual flight in the US and Canada) and 7400 (a drone that has lost its control link, US) are American usage; 7000 is the usual visual-flight code in most European countries, but I could not find the original regulation, so it is marked &ldquo;common&rdquo;. Military and nationally defined codes are assigned by each country and have almost nothing in common, so anything I have not verified is left out. For the actual rules in a country, see its aeronautical information publication (AIP).
            </p>
          </>
        ) : (
          <>
            <p>
              轉頻碼是飛機的應答機（transponder）回報給二次雷達的 4 位數，管制員靠它在畫面上分辨每一架飛機。每一位只會是 0～7（8 進位），所以一共 4,096 個。大多數時候是管制員臨時指派的，每一趟不同，本身沒有意義；只有少數代碼有固定用途。
            </p>
            <p>
              這裡只收錄有查到出處、各來源一致的：7500、7600、7700 是 ICAO 標準，全世界通用；1200（美國、加拿大的目視飛行）、7400（美國，失去控制連結的無人機）是美國的用法；7000 是多數歐洲國家目視飛行的常用代碼，但我沒找到原始規範，所以標「常見」。軍用與各國自訂的代碼各國自己分配，彼此幾乎沒有共通性，沒有查證過的不寫。各國實際規定請看當地航空資料（AIP）。
            </p>
          </>
        )}
      </div>
    </>
  );
}
