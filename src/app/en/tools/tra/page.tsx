import type { Metadata } from "next";
import { withShare } from "@/lib/site/share-meta";
import TraView from "@/components/tra/TraView";
import { OWNER_NAME } from "@/lib/site/site";

// 英文版（2026-12-02）：頁面本體跟中文版共用 components/tra/TraView.tsx（locale="en"），這裡只剩 metadata。站名是中文資料，元件裡標 lang="zh-Hant"
export const metadata: Metadata = withShare({
  title: `Taiwan Railway Guide: Live Delays, Where Your Train Crosses Others, Train Numbers, Station Codes, Train Types — ${OWNER_NAME}`,
  description: "Taiwan Railway (TRA) tools in one: live delays for the whole network, one train or one station (MOTC TDX, refreshed every 3 minutes); enter a train number to see when and where it crosses or is overtaken by other trains (from the daily timetable), read a train number (Tze-Chiang, Chu-Kuang, Local, direction type), look up stations' Bopomofo telegraph codes, and tell Puyuma, Taroko, EMU3000, push-pull and Local trains apart. With sources.",
  alternates: { canonical: "/en/tools/tra" },
});

export default function EnglishTraPage() {
  return <TraView locale="en" />;
}
