import { Suspense } from "react";
import EraConverter from "@/components/tools/EraConverter";
import Phrase from "@/components/ui/Phrase";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）
export default function EraView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Era"
      title={en ? "Japanese Era Converter" : <Phrase>日本元號・民國・西元換算</Phrase>}
      intro={en ? "Japanese documents say Reiwa 8 or Heisei 31, Taiwanese ones use the Minguo calendar. Convert any of them to a Gregorian year." : "日本文件寫「令和 8 年」「平成 31 年」、台灣寫民國，一次換成西元。"}
    >
      <ToolJsonLd href="/tools/era" locale={locale} />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[320px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[726px] sm:min-h-[496px]" />}>
        <EraConverter locale={locale} />
      </Suspense>
      <ToolFaq href="/tools/era" locale={locale} />
      <ToolNote locale={locale}>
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
      </ToolNote>
    </PageShell>
  );
}
