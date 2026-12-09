import { Suspense } from "react";
import EraConverter from "@/features/area/components/EraConverter";
import type { Locale } from "@/shared/i18n/config";

// 「元號・民國・西元」分頁（2026-12-02 小工具整併：原 /tools/era 併進 /tools/area 的 #era 分頁）。中英文共用
export default function EraPanel({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <>
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[320px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[726px] sm:min-h-[496px]" />}>
        <EraConverter locale={locale} />
      </Suspense>
      <div className="mt-10 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>Era start dates: Meiji 1868-01-25, Taisho 1912-07-30, Showa 1926-12-25, Heisei 1989-01-08, Reiwa 2019-05-01. This converts years only, so a year in which the era changed (2019 = Heisei 31 = Reiwa 1, for example) lists both names; check the start dates if you need the exact month and day.</p>
            <p>Common abbreviations on Japanese documents: R = Reiwa, H = Heisei, S = Showa, T = Taisho, M = Meiji (R8 = Reiwa 8). Years before 1912 are counted as years before the Minguo era. The stem-branch and zodiac names are shown in pinyin and English.</p>
          </>
        ) : (
          <>
            <p>起算日：明治 1868-01-25、大正 1912-07-30、昭和 1926-12-25、平成 1989-01-08、令和 2019-05-01。這裡只換「年」，所以換元號的那一年（例如 2019＝平成 31＝令和元）會同時列出兩種寫法；要精確到月日請看起算日。</p>
            <p>日本文件常見縮寫：R＝令和、H＝平成、S＝昭和、T＝大正、M＝明治（例如 R8＝令和 8 年）。民國 1912 年以前叫「民前」。</p>
          </>
        )}
      </div>
    </>
  );
}
