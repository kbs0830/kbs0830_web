import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import Phrase from "@/components/ui/Phrase";
import PageShell from "@/components/layout/PageShell";
import EraConverter from "@/components/tools/EraConverter";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-29：元號・民國・西元換算，邏輯在 lib/tools/era.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `令和幾年是西元幾年？日本元號・民國・西元換算 · Era — ${OWNER_NAME}`,
  description: "令和、平成、昭和、大正、明治跟西元、民國互相換算，順便看干支跟生肖。日本證件、合約、發票上的「R8」「H31」一次看懂。",
  alternates: { canonical: "/tools/era" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Era" title={<Phrase>日本元號・民國・西元換算</Phrase>} intro="日本文件寫「令和 8 年」「平成 31 年」、台灣寫民國，一次換成西元。">
      <ToolJsonLd href="/tools/era" />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[320px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[726px] sm:min-h-[496px]" />}>
        <EraConverter />
      </Suspense>
      <ToolNote>
        <p>起算日：明治 1868-01-25、大正 1912-07-30、昭和 1926-12-25、平成 1989-01-08、令和 2019-05-01。這裡只換「年」，所以換元號的那一年（例如 2019＝平成 31＝令和元）會同時列出兩種寫法；要精確到月日請看起算日。</p>
        <p>日本文件常見縮寫：R＝令和、H＝平成、S＝昭和、T＝大正、M＝明治（例如 R8＝令和 8 年）。民國 1912 年以前叫「民前」。</p>
      </ToolNote>
    </PageShell>
  );
}
