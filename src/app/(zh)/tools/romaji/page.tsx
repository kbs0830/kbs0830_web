import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import RomajiView from "@/components/tools/pages/RomajiView";
import { OWNER_NAME } from "@/lib/site/site";

// 羅馬字轉換（2026-12-02）
export const metadata: Metadata = withShare({
  title: `羅馬字轉換｜護照英文名、日文假名 — ${OWNER_NAME}`,
  description: "日文假名轉羅馬字：護照式（外務省ヘボン式，全大寫）、標準ヘボン式、訓令式三種一次看，辦護照、訂機票、填簽證表的日本人名字英文拼法。輸入不會上傳。",
  alternates: { canonical: "/tools/romaji" },
});

export default function Page() {
  return <RomajiView />;
}
