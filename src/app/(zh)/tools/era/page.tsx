import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import EraView from "@/components/tools/pages/EraView";
import { OWNER_NAME } from "@/lib/site/site";

// 2026-11-29：元號・民國・西元換算，邏輯在 lib/tools/era.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `令和幾年是西元幾年？日本元號・民國・西元換算 · Era — ${OWNER_NAME}`,
  description: "令和、平成、昭和、大正、明治跟西元、民國互相換算，順便看干支跟生肖。日本證件、合約、發票上的「R8」「H31」一次看懂。",
  alternates: { canonical: "/tools/era" },
});

export default function Page() {
  return <EraView />;
}
