import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import EncodeTool from "@/components/tools/EncodeTool";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：Base64／URL 編解碼＋JWT 解碼，邏輯在 lib/tools/encode.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `Base64、URL 編碼解碼與 JWT 解碼工具：中文不亂碼、在瀏覽器本機運算 · Encode — ${OWNER_NAME}`,
  description: "Base64 編碼解碼（支援中文 UTF-8 與 URL-safe）、URL 百分比編碼解碼、JWT 解碼（顯示 header、payload，exp 轉成台北時間、判斷過期）。全部在瀏覽器裡算，貼進來的 token 不會上傳。",
  alternates: { canonical: "/tools/encode" },
});

export default function Page() {
  return (
    <PageShell narrow backHref="/tools" backLabel="返回小工具" eyebrow="Tools · Encode" title={<>Base64・URL・JWT</>} intro="編碼解碼、看 JWT 裡面寫什麼、過期了沒。貼上的東西只在你的瀏覽器裡處理。">
      <ToolJsonLd href="/tools/encode" />
      {/* fallback＝載入後還沒輸入時的高度（2026-12-01 實測）：400px 以下「URL-safe」那行會折成兩行 289px，以上 253px */}
      <Suspense fallback={<div className="min-h-[289px] min-[400px]:min-h-[253px]" />}>
        <EncodeTool />
      </Suspense>
      <ToolNote>
        <p>Base64 一律當 UTF-8 文字處理，中文不會變亂碼；解出來不是有效 UTF-8（例如圖片的 Base64）會直接告訴你，不會顯示一堆亂碼。URL 解碼會把 + 當成空白（表單送出的格式）。</p>
        <p>
          JWT 這裡只做「解開來看」：header 跟 payload 只是 Base64，任何人都讀得到，所以不要把秘密放在裡面。<strong className="font-normal">不會驗證簽章</strong>，所以看到「還沒過期」不代表這個 token 是真的、沒被改過。全部在瀏覽器本機運算，不會送出；但正式環境的 token 還是用完就換比較保險。
        </p>
      </ToolNote>
    </PageShell>
  );
}
