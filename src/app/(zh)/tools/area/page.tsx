import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import AreaView from "@/components/tools/pages/AreaView";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-29：坪・畳・㎡ 換算，邏輯在 lib/tools/area.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `坪、畳、平方公尺換算：日本租屋 6 畳是幾坪？ · Area — ${OWNER_NAME}`,
  description: "日本租屋看到「6畳」、台灣看「坪」：坪、畳、平方公尺、平方呎互相換算，畳可以選京間、江戸間等不同大小，還能順便算每坪租金。",
  alternates: { canonical: "/tools/area" },
});

export default function Page() {
  return <AreaView />;
}
