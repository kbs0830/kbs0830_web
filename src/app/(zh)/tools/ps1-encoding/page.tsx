import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import Ps1EncodingView from "@/components/tools/pages/Ps1EncodingView";
import { OWNER_NAME } from "@/lib/site/site";

// PowerShell 中文亂碼檢查（TODO J15，2026-11-25）
export const metadata: Metadata = withShare({
  title: `PowerShell 中文亂碼檢查：.ps1 有沒有 BOM（Windows PowerShell 5.1） · PS1 Encoding — ${OWNER_NAME}`,
  description: "Windows PowerShell 5.1 執行有中文的 .ps1 出現亂碼或「字串沒有結束字元」？多半是檔案少了 UTF-8 BOM。拖進 .ps1 檢查編碼，一鍵下載補好 BOM 的版本。檔案不上傳。",
  alternates: { canonical: "/tools/ps1-encoding" },
});

export default function Page() {
  return <Ps1EncodingView />;
}
