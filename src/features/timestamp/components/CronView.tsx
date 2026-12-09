import { Suspense } from "react";
import CronExplainer from "@/features/timestamp/components/CronExplainer";
import PageShell from "@/shared/layout/PageShell";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import type { Locale } from "@/shared/i18n/config";
import { toolPath, toolUiEn } from "@/shared/registry/tool-en";

// 中英文頁共用的畫面（2026-12-02 英文版）。2026-11-30：Cron 表達式解讀，邏輯在 features/timestamp/lib/cron.ts（有單元測試）
export default function CronView({ locale = "zh-Hant", embedded = false }: { locale?: Locale; embedded?: boolean }) {
  const en = locale === "en";
  if (embedded) {
    return (
      <>
        <p className="mb-8 text-sm font-light text-(--muted) leading-relaxed">{en ? "Paste */5 * * * * and see how often it runs and when it runs next." : "貼上 */5 * * * *，看它到底是每幾分鐘、下一次什麼時候跑。"}</p>
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[420px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[592px] sm:min-h-[558px]" />}>
        <CronExplainer locale={locale} />
      </Suspense>
      <div className="mt-16 pt-6 border-t border-(--border) text-xs text-(--muted) font-light leading-relaxed space-y-2">
        {en ? (
          <>
            <p>
              Supports the standard 5 fields (minute hour day-of-month month weekday): <code className="font-mono">*</code>, <code className="font-mono">*/n</code>, ranges <code className="font-mono">a-b</code>, lists <code className="font-mono">a,b</code>, three-letter month and weekday names, Sunday as 0 or 7, and @yearly, @monthly, @weekly, @daily, @hourly. 6-field expressions (with seconds) and Quartz&apos;s L, W and # are not supported.
            </p>
            <p>
              When both day-of-month and weekday are restricted, it follows the Vixie cron convention: the job runs if either one matches. Only time zones without daylight saving (Taipei, Tokyo, UTC) are offered, so the conversion is a fixed offset; which zone your schedule really runs in depends on that machine or service. This tool doesn&apos;t connect to any scheduler; it only translates the expression and computes times.
            </p>
          </>
        ) : (
          <>
            <p>
              支援標準 5 欄（分 時 日 月 週）：<code className="font-mono">*</code>、<code className="font-mono">*/n</code>、範圍 <code className="font-mono">a-b</code>、清單 <code className="font-mono">a,b</code>、月份與星期的英文縮寫，週日可寫 0 或 7，以及 @yearly、@monthly、@weekly、@daily、@hourly。不支援 6 欄（含秒）或 Quartz 的 L、W、#。
            </p>
            <p>
              「日」跟「週」都有限制時，採 Vixie cron 的慣例：任一個符合就執行。時區只放沒有夏令時間的台北、東京、UTC，所以換算是固定偏移；排程實際跑在哪個時區，要看那台機器或服務的設定。這個工具不連線到任何排程，只是翻譯跟算時間。
            </p>
          </>
        )}
      </div>
      </>
    );
  }
  return (
    <PageShell
      narrow
      locale={locale}
      backHref={toolPath(locale, "/tools")}
      backLabel={en ? toolUiEn.backToTools : "返回小工具"}
      eyebrow="Tools · Cron"
      title={en ? "Cron Expression Explainer" : <>Cron 表達式解讀</>}
      intro={en ? "Paste */5 * * * * and see how often it runs and when it runs next." : "貼上 */5 * * * *，看它到底是每幾分鐘、下一次什麼時候跑。"}
    >
      <ToolJsonLd href="/tools/cron" locale={locale} />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[420px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[592px] sm:min-h-[558px]" />}>
        <CronExplainer locale={locale} />
      </Suspense>
      <ToolFaq href="/tools/cron" locale={locale} />
      <ToolNote locale={locale}>
        {en ? (
          <>
            <p>
              Supports the standard 5 fields (minute hour day-of-month month weekday): <code className="font-mono">*</code>, <code className="font-mono">*/n</code>, ranges <code className="font-mono">a-b</code>, lists <code className="font-mono">a,b</code>, three-letter month and weekday names, Sunday as 0 or 7, and @yearly, @monthly, @weekly, @daily, @hourly. 6-field expressions (with seconds) and Quartz&apos;s L, W and # are not supported.
            </p>
            <p>
              When both day-of-month and weekday are restricted, it follows the Vixie cron convention: the job runs if either one matches. Only time zones without daylight saving (Taipei, Tokyo, UTC) are offered, so the conversion is a fixed offset; which zone your schedule really runs in depends on that machine or service. This tool doesn&apos;t connect to any scheduler; it only translates the expression and computes times.
            </p>
          </>
        ) : (
          <>
            <p>
              支援標準 5 欄（分 時 日 月 週）：<code className="font-mono">*</code>、<code className="font-mono">*/n</code>、範圍 <code className="font-mono">a-b</code>、清單 <code className="font-mono">a,b</code>、月份與星期的英文縮寫，週日可寫 0 或 7，以及 @yearly、@monthly、@weekly、@daily、@hourly。不支援 6 欄（含秒）或 Quartz 的 L、W、#。
            </p>
            <p>
              「日」跟「週」都有限制時，採 Vixie cron 的慣例：任一個符合就執行。時區只放沒有夏令時間的台北、東京、UTC，所以換算是固定偏移；排程實際跑在哪個時區，要看那台機器或服務的設定。這個工具不連線到任何排程，只是翻譯跟算時間。
            </p>
          </>
        )}
      </ToolNote>
    </PageShell>
  );
}
