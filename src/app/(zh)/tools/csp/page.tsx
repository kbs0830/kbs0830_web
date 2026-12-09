import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import ServerChecksView from "@/features/csp/components/ServerChecksView";
import { OWNER_NAME } from "@/shared/site/site";

// CSP 標頭解讀（TODO J16，2026-11-26）。
// 2026-12-02 小工具整併：Tunnel config、排程工作 XML、PowerShell 亂碼、Tailwind v4 變數併進來當分頁（#tunnel-config、#task-xml、#ps1-encoding、#tailwind-v4-vars），舊網址在 next.config.ts 轉過來
export const metadata: Metadata = withShare({
  title: `自架網站檢查：CSP 標頭、Cloudflare Tunnel、排程工作 XML、PowerShell 亂碼、Tailwind v4 · Self-hosting Checks — ${OWNER_NAME}`,
  description: "貼上 Content-Security-Policy 逐條解釋並標出 unsafe-inline 風險；檢查 Cloudflare Tunnel config.yml、Windows 工作排程器 XML（72 小時上限）、.ps1 有沒有 BOM、Tailwind v4 方括號變數寫法。全部在瀏覽器裡跑，不上傳。",
  alternates: { canonical: "/tools/csp" },
});

export default function Page() {
  return <ServerChecksView />;
}
