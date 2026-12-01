import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import EncodeView from "@/components/tools/pages/EncodeView";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-30：Base64／URL 編解碼＋JWT 解碼，邏輯在 lib/tools/encode.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `Base64、URL 編碼解碼與 JWT 解碼工具：中文不亂碼、在瀏覽器本機運算 · Encode — ${OWNER_NAME}`,
  description: "Base64 編碼解碼（支援中文 UTF-8 與 URL-safe）、URL 百分比編碼解碼、JWT 解碼（顯示 header、payload，exp 轉成台北時間、判斷過期）。全部在瀏覽器裡算，貼進來的 token 不會上傳。",
  alternates: { canonical: "/tools/encode" },
});

export default function Page() {
  return <EncodeView />;
}
