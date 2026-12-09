import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import ServerChecksView from "@/features/csp/components/ServerChecksView";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-12-02 小工具整併：Tunnel config、排程工作 XML、PowerShell 亂碼、Tailwind v4 變數併進來當分頁
export const metadata: Metadata = withShare({
  title: `Self-hosting Checks: CSP Headers, Cloudflare Tunnel, Task Scheduler XML, PowerShell Encoding, Tailwind v4 · Self-hosting Checks — ${OWNER_NAME}`,
  description:
    "Paste a Content-Security-Policy to get every directive explained and unsafe-inline risks flagged; check a Cloudflare Tunnel config.yml, Windows Task Scheduler XML (the 72-hour limit), whether a .ps1 file has a BOM, and Tailwind v4 bracket variables. Runs entirely in your browser.",
  alternates: { canonical: "/en/tools/csp" },
});

export default function Page() {
  return <ServerChecksView locale="en" />;
}
