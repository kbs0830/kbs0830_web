import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JpHolidays from "@/features/jp-holidays/components/JpHolidays";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-11-30：日本祝日・連假，邏輯與依據在 features/jp-holidays/lib/jp-holidays.ts（對照內閣府公布的 2026、2027 年）
export const metadata: Metadata = withShare({
  title: `幾月去日本人比較少？2027 日本連假 × 台灣連假對照（黃金週、盂蘭盆、年末年始） · JP Holidays — ${OWNER_NAME}`,
  description: "用假日資料看哪幾個月去日本人比較少：日本黃金週、盂蘭盆（お盆）、年末年始跟台灣連假重疊的時候標出來，含 2027 年台日連假對照。也能查日本任何一年（2022–2099）的國定假日、振替休日、國民の休日，以及連續 3 天以上的連假（黃金週、銀色週、年末年始），規劃旅行避開人潮與店休。依祝日法規則計算，不是手打清單。",
  alternates: { canonical: "/tools/jp-holidays" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · JP Holidays" title={<>日本祝日・連假</>} intro="幾月去日本人比較少？選年份，看每個月的連假天數、台灣跟日本同時放假的日子，還有國定假日跟連假幾天。">
      <ToolJsonLd href="/tools/jp-holidays" />
      {/* 佔位高度＝工具載入後的實際高度（手機 411px／桌機 1280px 量的，上限 900px）：原本 min-h-[480px] 太矮，A21s 上工具出現時把下面的說明往下推（2026-11-30，CLS 最高 0.081） */}
      <Suspense fallback={<div className="min-h-[900px]" />}>
        <JpHolidays />
      </Suspense>
      <ToolFaq href="/tools/jp-holidays" />
      <ToolNote>
        <p>
          依「國民の祝日に関する法律」計算：固定日、第 N 個星期一（成人の日、海の日、敬老の日、スポーツの日）、振替休日（祝日在星期日，往後最近一個不是祝日的日子放假）、國民の休日（前後都是祝日的平日）。春分、秋分的日期法律只寫「春分日」「秋分日」，這裡用 1980–2099 年有效的近似公式；2026、2027 年已對照內閣府公布的日期。實際以內閣府與國立天文台每年公布的為準。
        </p>
        <p>
          「幾月去人比較少」是用假日資料推的：每個月落在日本連休（3 天以上）、年末年始、お盆（8/13～16）、台灣連假（3 天以上）裡的天數，天數越多越擠。台灣的假日依行政院人事行政總處公布的辦公日曆，目前收錄 2027 年（2026-05-21 公布，2026-12-10 已對過官方辦公日曆原文；逐日清單與「請幾天假連休幾天」在請假攻略）；沒收錄的年份只算日本。賞櫻、紅葉、學校長假跟活動沒算進去。
        </p>
        <p>
          只支援 2022–2099 年：2019 年改元有特例，2020～2021 年因東京奧運移動過海の日、スポーツの日、山の日。年末年始（12/29～1/3）、盂蘭盆（約 8/13～16）、黃金週的「平日夾在中間」不是法定假日，是官廳或各公司的慣例，只有年末年始算進連假。商店、景點、餐廳的休息日各家不同，請看官網。
        </p>
      </ToolNote>
    </PageShell>
  );
}
