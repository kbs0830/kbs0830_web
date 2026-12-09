import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import TraView from "@/features/tra/components/TraView";
import { OWNER_NAME } from "@/shared/site/site";

// 英文版（2026-12-02）：頁面本體跟中文版共用 features/tra/components/TraView.tsx（locale="en"），這裡只剩 metadata。站名是中文資料，元件裡標 lang="zh-Hant"
export const metadata: Metadata = withShare({
  // 2026-12-08 Search Console（12/04–05，英文頁剛有曝光）：查詢字是「train times」「delayed trains today」，排 8 名卻 0 點擊——舊標題開頭是 Guide、一長串功能，看不出「今天哪些車誤點」。
  // 標題開頭換成搜尋者要的答案；描述第一句講能查什麼（全線、單班、單站接下來的車與預計時間），不假裝有 A 到 B 的訂票查詢（Gemini 校對：不寫 train times、crossings 會被當成平交道改 where trains meet）
  title: `Taiwan Train Delays Today & Live Station Board (TRA) — ${OWNER_NAME}`,
  description: "Check live Taiwan Railway (TRA) delays for the whole network, track any train, or see the next trains at a station with expected times (updated every 3 minutes). Plus where trains meet, train numbers and station codes.",
  alternates: { canonical: "/en/tools/tra" },
});

export default function EnglishTraPage() {
  return <TraView locale="en" />;
}
