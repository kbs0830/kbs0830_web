import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import CronExplainer from "@/components/tools/CronExplainer";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：Cron 表達式解讀，邏輯在 lib/tools/cron.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `Cron 表達式在線解讀：翻成白話、列出下 5 次執行時間 · Cron — ${OWNER_NAME}`,
  description: "貼上 cron 表達式（例如 */5 * * * * 或 0 9 * * 1-5），翻成中文白話，列出接下來 5 次執行的日期時間，可切換台北、東京、UTC。支援 @daily 等巨集、月份星期英文縮寫。",
  alternates: { canonical: "/tools/cron" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Cron" title={<>Cron 表達式解讀</>} intro="貼上 */5 * * * *，看它到底是每幾分鐘、下一次什麼時候跑。">
      <ToolJsonLd href="/tools/cron" />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[420px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[592px] sm:min-h-[558px]" />}>
        <CronExplainer />
      </Suspense>
      <ToolNote>
        <p>
          支援標準 5 欄（分 時 日 月 週）：<code className="font-mono">*</code>、<code className="font-mono">*/n</code>、範圍 <code className="font-mono">a-b</code>、清單 <code className="font-mono">a,b</code>、月份與星期的英文縮寫，週日可寫 0 或 7，以及 @yearly、@monthly、@weekly、@daily、@hourly。不支援 6 欄（含秒）或 Quartz 的 L、W、#。
        </p>
        <p>
          「日」跟「週」都有限制時，採 Vixie cron 的慣例：任一個符合就執行。時區只放沒有夏令時間的台北、東京、UTC，所以換算是固定偏移；排程實際跑在哪個時區，要看那台機器或服務的設定。這個工具不連線到任何排程，只是翻譯跟算時間。
        </p>
      </ToolNote>
    </PageShell>
  );
}
