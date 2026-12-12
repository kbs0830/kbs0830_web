import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import JpyExchangeFirst from "@/features/jpy/components/JpyExchangeFirst";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import { OWNER_NAME } from "@/shared/site/site";
import WidgetBoundary from "@/shared/ui/WidgetBoundary";

// 日本語版（2026-12-02 日文版第一階段）：ツール本体は中文・英文版と共通（locale="ja"）。hreflang は withShare が canonical から自動で出す
export const metadata: Metadata = withShare({
  title: `台湾で日本円に両替するなら？銀行5行のレート比較・90日推移 — ${OWNER_NAME}`,
  description: "1000円は台湾ドルでいくら？よく使う金額の早見表（100円〜10万円、台湾ドル→円にも切り替え可）。台湾ドル（NT$）で日本円を買うとき、どの銀行がお得？台湾銀行・玉山・兆豊・永豊・華南の今日の日本円レート（現金・即期）を比べ、受け取れる円の金額と90日間の推移を表示します。",
  alternates: { canonical: "/ja/tools/jpy" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function JapaneseJpyPage() {
  return (
    <PageShell
      locale="ja"
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow="Tools · 日本円レート"
      title={<>台湾の銀行 日本円レート比較</>}
      intro={<span className="block max-w-3xl">まずは早見表で1000円・1万円などが台湾ドルでいくらか確認し、両替したい台湾ドルを入力すると、台湾銀行・玉山・兆豊・永豊・華南の今日の日本円レートを比べて、いちばん多く円を受け取れる銀行が一番上に並びます。入力した金額は URL に残るので、そのまま共有できます。</span>}
    >
      <ToolJsonLd href="/tools/jpy" locale="ja" />
      <Suspense fallback={<div className="min-h-[1717px] sm:min-h-[1561px] lg:min-h-[1116px]" />}>
        <WidgetBoundary><JpyExchangeFirst locale="ja" /></WidgetBoundary>
      </Suspense>
      <div className="max-w-3xl">
        <ToolFaq href="/tools/jpy" locale="ja" />
      </div>
      <div className="max-w-3xl"><ToolNote locale="ja">
        <p>
          表示しているのは各銀行が公表している「売りレート」（銀行から円を買うときのレート）で、10分ごとに更新されます。推移グラフは Yahoo Finance の市場の仲値で、いまが円安か円高かを見る目安です（銀行のレートではありません）。
          実際に受け取れる金額は、その時点の窓口やネットバンキングのレートで決まります。兆豊・永豊・華南のデータは、各行のレート表示ページが使っている取得先（利用規約の公開なし）から10分ごとに取得していて、取得できなかった銀行は表示から外しています。
        </p>
        <p>
          このツールは「台湾ドルで円を買う」方向です。日本から台湾へ来て円を台湾ドルに替える場合は、銀行が円を買い取るレート（買いレート）が適用されるため、ここの数字とは異なります。
        </p>
        <p>
          授業プロジェクト「円相場分析システム」（
          <Link href="/en/projects/yen-rate-analyzer" className={link} lang="en" hrefLang="en">
            Yen Rate Analyzer（英語）
          </Link>
          ）のWeb版です。元のシステムは6行をスクレイピングしていましたが、Web版は最大5行です（その時点で取得できた銀行が対象で、一時的に取得できない銀行は最後に並べて「一時的に取得できません」と表示します）：台湾銀行（公式CSV）、玉山、兆豊、永豊、華南。国泰・中信・台新・富邦はレートを JavaScript で計算していたり、スクレイピングを遮断していたりして、安定した取得先が見つからなかったため含めていません。
        </p>
      </ToolNote></div>
    </PageShell>
  );
}
