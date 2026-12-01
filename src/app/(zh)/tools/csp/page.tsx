import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import CspView from "@/components/tools/pages/CspView";
import { OWNER_NAME } from "@/lib/site/site";

// CSP 標頭解讀（TODO J16，2026-11-26）
export const metadata: Metadata = withShare({
  title: `CSP 標頭解讀：逐條解釋、標出 unsafe-inline 風險 · CSP Analyzer — ${OWNER_NAME}`,
  description: "貼上 Content-Security-Policy，逐條用中文解釋每個指令，標出 unsafe-inline、unsafe-eval、萬用字元、缺少 base-uri 這類常見風險，並給修改建議。全部在瀏覽器裡跑。",
  alternates: { canonical: "/tools/csp" },
});

export default function Page() {
  return <CspView />;
}
