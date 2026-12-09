import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import TaiwanFukuokaView from "@/features/taiwan-fukuoka/components/TaiwanFukuokaView";
import { OWNER_NAME } from "@/shared/site/site";

// 日本語版（2026-12-02 日文版第一階段）：ページ本体は中文・英文版と共通の TaiwanFukuokaView（locale="ja"）
export const metadata: Metadata = withShare({
  title: `福岡〜台湾 直行便（今日の運航状況）｜台北・高雄・台中の発着時刻と遅延情報 — ${OWNER_NAME}`,
  description: "福岡空港と台湾の各空港（桃園・松山・高雄・台中・台南）を結ぶ、今日の直行便をすべて表示。出発・到着の時刻、航空会社、遅延や欠航の状況がわかります。福岡空港の運航情報を使い、3分ごとに更新。",
  alternates: { canonical: "/ja/tools/taiwan-fukuoka" },
});

export default function JapaneseTaiwanFukuokaPage() {
  return <TaiwanFukuokaView locale="ja" />;
}
