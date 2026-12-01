import { Suspense } from "react";
import ContrastChecker from "@/components/tools/ContrastChecker";
import PageShell from "@/components/layout/PageShell";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import type { Locale } from "@/lib/i18n/config";
import { toolPath, toolUiEn } from "@/lib/tools/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）。2026-11-30：WCAG 對比度檢查，公式與門檻在 lib/tools/contrast.ts
export default function ContrastView({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Contrast"
      title={en ? "Color Contrast Checker" : <>色彩對比度檢查</>}
      intro={en ? "Is your text clear enough against its background? Enter two colors to see whether they pass WCAG, with a suggested color if not." : "文字跟背景的顏色夠不夠清楚？輸入兩個顏色，看過不過 WCAG，沒過就給建議色。"}
    >
      <ToolJsonLd href="/tools/contrast" locale={locale} />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[480px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[836px] sm:min-h-[611px]" />}>
        <ContrastChecker locale={locale} />
      </Suspense>
      <ToolFaq href="/tools/contrast" locale={locale} />
      <ToolNote locale={locale}>
        {en ? (
          <>
            <p>
              Uses the WCAG 2.x formulas: relative luminance = 0.2126 R + 0.7152 G + 0.0722 B (RGB converted to linear first), contrast ratio = (lighter + 0.05) ÷ (darker + 0.05). Thresholds: normal text AA 4.5, AAA 7; large text (24px and up, or 18.66px and up when bold) AA 3, AAA 4.5; UI components, icons and borders AA 3.
            </p>
            <p>
              WCAG ratios must not be rounded: 4.499 does not pass 4.5, so the ratio here is always truncated to two decimals. You often see #777 on white quoted as 4.48; it is really 4.478 rounded, and truncated it reads 4.47. The suggested color changes only the lightness (HSL L) of the text color, keeping hue and saturation, so it stays in the same color family; whether it looks good or a brand color can change is still a human call. Contrast is only one part of accessibility and doesn&apos;t make a whole page compliant.
            </p>
          </>
        ) : (
          <>
            <p>
              用 WCAG 2.x 的公式：相對亮度＝0.2126 R＋0.7152 G＋0.0722 B（RGB 先轉成線性），對比度＝（較亮＋0.05）÷（較暗＋0.05）。門檻：一般文字 AA 4.5、AAA 7；大字（24px 以上，或 18.66px 以上且粗體）AA 3、AAA 4.5；介面元件、圖示、框線 AA 3。
            </p>
            <p>
              WCAG 的比值不能四捨五入：4.499 不算過 4.5，所以這裡一律捨去到小數兩位顯示。網路上常看到 #777 在白底是 4.48，其實是 4.478 四捨五入，捨去顯示是 4.47。建議色只調文字色的亮度（HSL 的 L），色相、飽和度不變，所以還是原本那個色系；看起來要不要好看、品牌色能不能動，仍要人決定。對比度只是無障礙的一部分，不代表整個頁面就合格。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
