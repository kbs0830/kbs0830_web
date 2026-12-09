import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import PageShell from "@/components/layout/PageShell";
import JrPassCalc from "@/components/jr-pass/JrPassCalc";
import JrPassRules from "@/components/jr-pass/JrPassRules";
import ToolNote from "@/components/tools/ToolNote";
import ToolFaq from "@/components/tools/ToolFaq";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { withShare } from "@/lib/site/share-meta";
import { OWNER_NAME } from "@/lib/site/site";
import { JRP, PASS_CHECKED } from "@/lib/jr-pass/passes";
import { AREA_LABEL, SEGMENTS } from "@/lib/jr-pass/segments";

// 2026-12-09 使用者選的新工具：JR Pass 划算計算機。區段與單程票價沿用 /tools/japan-intercity 的官方查詢（lib/jr-pass/segments.ts），
// 券價與のぞみ利用券在 lib/jr-pass/passes.ts（官網＋JR 集團新聞稿），計算在 lib/jr-pass/calc.ts（有單元測試）。只有中文版。
export const metadata: Metadata = withShare({
  title: `JR Pass 划算嗎？計算機：單買 vs 全國 JR Pass vs 地區周遊券（2026 新價格、のぞみ加購）— ${OWNER_NAME}`,
  description: `選要搭的新幹線、特急區段，算出每段單買、全國 JR Pass（7 日 ${JRP.ordinary[0].yen.toLocaleString("en-US")} 日圓）、JR 九州／JR 西日本／JR 北海道地區周遊券哪個便宜、差多少。含 2023 漲價與 2026 海外代理店新價格、のぞみ・みずほ利用券，每個價格附官方出處與查證日。`,
  alternates: { canonical: "/tools/jr-pass" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function Page() {
  return (
    <PageShell
      narrow
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · JR Pass"
      title={<>JR Pass 划算計算機</>}
      intro={`2023 年漲價後，全國 JR Pass 7 日要 ${JRP.ordinary[0].yen.toLocaleString("en-US")} 日圓，連東京⇄博多來回都比它便宜。選你要搭的區段，看單買、全國 JR Pass、地區周遊券哪個划算。`}
    >
      <ToolJsonLd href="/tools/jr-pass" />
      <p className="text-xs font-light text-(--muted)">官方價格查證日：{PASS_CHECKED}</p>
      {/* 佔位高度≈計算器載入後的高度（useSearchParams 要包 Suspense） */}
      <Suspense fallback={<div className="min-h-[2200px] sm:min-h-[1800px]" />}>
        <JrPassCalc segments={SEGMENTS} areaLabel={AREA_LABEL} />
      </Suspense>
      <JrPassRules />
      <ToolFaq href="/tools/jr-pass" />
      <ToolNote>
        <p>
          券價只寫官方網站讀到的數字（JAPAN RAIL PASS 官網、JR 九州、JR 西日本、JR 北海道、JR 集團新聞稿），單程票價跟{" "}
          <Link href="/tools/japan-intercity" className={link}>
            日本城市間交通時間
          </Link>{" "}
          同一批官方檢索。JR 東日本的地區券沒讀到官方價格，不列入比較。價格會調整（JR 每年 3 月改點、JR Pass 官網價格維持期間未定），買之前請再看一次官網。
        </p>
      </ToolNote>
    </PageShell>
  );
}
