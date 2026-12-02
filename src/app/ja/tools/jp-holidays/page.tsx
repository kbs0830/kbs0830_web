import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import JpHolidays from "@/components/tools/JpHolidays";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import ToolFaq from "@/components/tools/ToolFaq";
import { OWNER_NAME } from "@/lib/site/site";

// 日本語版（2026-12-02 日文版第一階段）：ツール本体は中文・英文版と共通（locale="ja"）；計算の根拠は lib/tools/jp-holidays.ts
export const metadata: Metadata = withShare({
  title: `祝日・連休カレンダー｜ゴールデンウィーク・シルバーウィーク・年末年始（2022〜2099年）— ${OWNER_NAME}`,
  description: "国民の祝日・振替休日・国民の休日を、2022年から2099年まで年ごとに一覧。3日以上続く連休（ゴールデンウィーク、シルバーウィーク、年末年始）が何日間か、いつからいつまでかがすぐわかります。祝日法の規則から計算しているので、新しい年も自動で対応。",
  alternates: { canonical: "/ja/tools/jp-holidays" },
});

export default function JapaneseJpHolidaysPage() {
  return (
    <PageShell
      locale="ja"
      narrow
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow="Tools · 祝日"
      title={<>祝日・連休カレンダー</>}
      intro="年を選ぶと、その年の祝日と、連休が何日続くかが一覧で見られます。旅行や帰省の計画、混雑や休業日の確認にどうぞ。"
    >
      <ToolJsonLd href="/tools/jp-holidays" locale="ja" />
      <Suspense fallback={<div className="min-h-[900px]" />}>
        <JpHolidays locale="ja" />
      </Suspense>
      <ToolFaq href="/tools/jp-holidays" locale="ja" />
      <ToolNote locale="ja">
        <p>
          「国民の祝日に関する法律」（祝日法）の規則から計算しています：日付が決まっている祝日、「第N月曜日」の祝日（成人の日・海の日・敬老の日・スポーツの日）、振替休日（祝日が日曜にあたるとき、その後の最初の祝日でない日が休み）、国民の休日（前日と翌日がどちらも祝日の平日）。
          春分の日と秋分の日は、法律には「春分日」「秋分日」としか書かれておらず毎年日付が変わるため、1980〜2099年で使える近似式で求めています。2026年と2027年は内閣府が公表している日付と照合しました。正式な日付は、内閣府と国立天文台が毎年発表するものが優先されます。
        </p>
        <p>
          対応しているのは2022〜2099年です。2019年（改元）には特例があり、2020・2021年は東京オリンピックのために海の日・スポーツの日・山の日が移動したため、対象外にしています。年末年始（12/29〜1/3）、お盆（8/13〜16ごろ）、祝日にはさまれた「橋渡し」の休みは、法律上の祝日ではなく官公庁や会社の慣習で、連休に数えているのは年末年始だけです。店舗・観光施設・飲食店の休業日はそれぞれ違うので、各公式サイトでご確認ください。
        </p>
      </ToolNote>
    </PageShell>
  );
}
