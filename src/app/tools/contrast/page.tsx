import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import ContrastChecker from "@/components/tools/ContrastChecker";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：WCAG 對比度檢查，公式與門檻在 lib/tools/contrast.ts
export const metadata: Metadata = withShare({
  title: `WCAG 色彩對比度檢查：文字顏色 AA、AAA 過不過？附建議色 · Contrast — ${OWNER_NAME}`,
  description: "輸入文字色跟背景色，算出 WCAG 對比度，判斷一般文字、大字、介面元件是否通過 AA（4.5、3）與 AAA（7、4.5），沒過的話建議只調亮度的前景色。比值用捨去顯示，不會把 4.499 寫成 4.50。",
  alternates: { canonical: "/tools/contrast" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Contrast" title={<>色彩對比度檢查</>} intro="文字跟背景的顏色夠不夠清楚？輸入兩個顏色，看過不過 WCAG，沒過就給建議色。">
      <ToolJsonLd href="/tools/contrast" />
      <Suspense fallback={<div className="min-h-[480px]" />}>
        <ContrastChecker />
      </Suspense>
      <ToolNote>
        <p>
          用 WCAG 2.x 的公式：相對亮度＝0.2126 R＋0.7152 G＋0.0722 B（RGB 先轉成線性），對比度＝（較亮＋0.05）÷（較暗＋0.05）。門檻：一般文字 AA 4.5、AAA 7；大字（24px 以上，或 18.66px 以上且粗體）AA 3、AAA 4.5；介面元件、圖示、框線 AA 3。
        </p>
        <p>
          WCAG 的比值不能四捨五入：4.499 不算過 4.5，所以這裡一律捨去到小數兩位顯示。網路上常看到 #777 在白底是 4.48，其實是 4.478 四捨五入，捨去顯示是 4.47。建議色只調文字色的亮度（HSL 的 L），色相、飽和度不變，所以還是原本那個色系；看起來要不要好看、品牌色能不能動，仍要人決定。對比度只是無障礙的一部分，不代表整個頁面就合格。
        </p>
      </ToolNote>
    </PageShell>
  );
}
