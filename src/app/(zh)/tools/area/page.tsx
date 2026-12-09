import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import AreaView from "@/features/area/components/AreaView";
import { OWNER_NAME } from "@/shared/site/site";

// 2026-11-29：坪・畳・㎡ 換算；2026-12-02 併入元號換算（#era），邏輯在 features/area/lib/area.ts（有單元測試）
export const metadata: Metadata = withShare({
  title: `日本換算：坪・畳・㎡、令和・民國・西元｜6 畳是幾坪？令和 8 年是西元幾年？ · Area & Era — ${OWNER_NAME}`,
  description: "日本租屋看到「6畳」、台灣看「坪」：坪、畳、平方公尺、平方呎互相換算，畳可以選京間、江戸間等不同大小，還能順便算每坪租金。另有元號・民國・西元換算：令和、平成、昭和、大正、明治跟西元、民國互相換算，順便看干支跟生肖，日本證件、合約、發票上的「R8」「H31」一次看懂。",
  alternates: { canonical: "/tools/area" },
});

export default function Page() {
  return <AreaView />;
}
