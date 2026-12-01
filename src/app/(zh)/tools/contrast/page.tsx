import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import ContrastView from "@/components/tools/pages/ContrastView";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：WCAG 對比度檢查，公式與門檻在 lib/tools/contrast.ts
export const metadata: Metadata = withShare({
  title: `WCAG 色彩對比度檢查：文字顏色 AA、AAA 過不過？附建議色 · Contrast — ${OWNER_NAME}`,
  description: "輸入文字色跟背景色，算出 WCAG 對比度，判斷一般文字、大字、介面元件是否通過 AA（4.5、3）與 AAA（7、4.5），沒過的話建議只調亮度的前景色。比值用捨去顯示，不會把 4.499 寫成 4.50。",
  alternates: { canonical: "/tools/contrast" },
});

export default function Page() {
  return <ContrastView />;
}
