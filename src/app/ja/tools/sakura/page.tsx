import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import SakuraList, { ForecastLinks, SakuraLead } from "@/features/sakura/components/SakuraList";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";

// 日本語版（2026-12-02）：データと計算は中文・英文版と共通（features/sakura/lib/sakura.ts）
export const metadata: Metadata = withShare({
  title: `2027年 桜の開花はいつ？主要13都市の開花・満開の平年日とお花見のおすすめ時期 — ${OWNER_NAME}`,
  description: "福岡・大阪・東京・京都・名古屋・広島・仙台・熊本・鹿児島・函館・金沢・札幌・沖縄の桜の開花日と満開日（気象庁の平年値、1991〜2020年）を一覧。お花見におすすめの日程の目安と、2027年の開花予想を確認できるサイトもまとめました。沖縄はヒカンザクラで1月、札幌は東京より約5週間遅れです。",
  alternates: { canonical: "/ja/tools/sakura" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function JapaneseSakuraPage() {
  return (
    <PageShell locale="ja" narrow backHref="/ja/tools" backLabel="旅行ツール一覧" eyebrow="Tools · 桜" title={<>桜の開花・満開 平年日</>} intro="2027年の桜はいつ咲く？まずは気象庁の平年日から。13都市を1都市ずつ、開花日・満開日・おすすめの日程を、早い順に並べました。">
      <ToolJsonLd href="/tools/sakura" locale="ja" />
      <SakuraLead locale="ja" />
      <section className="mb-10 rounded-sm border border-(--border) p-4" aria-labelledby="sakura-forecast">
        <h2 id="sakura-forecast" className="text-sm font-normal text-(--text)">2027年の開花予想は、まだ発表されていません</h2>
        <p className="mt-2 text-sm font-light text-(--muted) leading-relaxed text-pretty">
          下の日付は平年日（過去30年の平均）で、今年の予想ではありません。気象庁が発表するのは観測結果と平年日だけで、開花予想は民間の気象会社が発表します。例年、年明けごろから発表が始まり、開花まで週ごとに更新されます（時期は会社・年によって違うので、各サイトでご確認ください）。
        </p>
        <ForecastLinks locale="ja" />
      </section>
      <SakuraList locale="ja" />
      <section className="mt-12 space-y-3 text-sm font-light text-(--text) leading-relaxed text-pretty" aria-labelledby="sakura-howto">
        <h2 id="sakura-howto" className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase">
          表の見方
        </h2>
        <p>「おすすめの時期」は、満開の3日前から4日後です。咲いてから1週間ほどが最も美しく、満開から1週間ほどで散り始めます。平年日からこのサイトが出した大まかな目安で、公式の見解ではありません。実際には年によって1週間以上前後します（2026年は、東京が平年より5日早く、福岡が2日遅く、札幌が13日早く開花しました）。出発の1か月ほど前に、もう一度予想を確認してください。</p>
        <p>沖縄はヒカンザクラで、1月中旬に開花し2月上旬に満開になります。3月に行くともう終わっています。北海道はずっと遅く、札幌の平年の開花は5月1日で、東京より約5週間遅れです。道東・道北の気象庁の観測地点ではエゾヤマザクラを観測していて、さらに遅くなります。</p>
      </section>
      <ToolFaq href="/tools/sakura" locale="ja" />
      <ToolNote locale="ja" href="/tools/sakura">
        <p>
          開花日・満開日は、気象庁「生物季節観測」の平年日（1991〜2020年の平均、2026年12月2日に確認）です：
          <a href="https://www.data.jma.go.jp/sakura/data/sakura_kaika.html" target="_blank" rel="noopener noreferrer" className={link}>開花</a>、
          <a href="https://www.data.jma.go.jp/sakura/data/sakura_mankai.html" target="_blank" rel="noopener noreferrer" className={link}>満開</a>。
          各地の気象台の標本木を観測していて、沖縄は那覇（ヒカンザクラ）です。開花は標本木で5〜6輪以上の花が開いた状態、満開は約8割以上のつぼみが開いた状態をいいます。
        </p>
        <p>このサイトは独自の開花予想は行わず、どの年の日付も保証しません。2026年の日付は、気象庁の2027年開花ページの「昨年」の欄によるものです。予想は上の公式・信頼できる機関のリンクをご覧ください。お花見スポットの開園時間やライトアップは、各施設の公式サイトでご確認ください。</p>
      </ToolNote>
    </PageShell>
  );
}
