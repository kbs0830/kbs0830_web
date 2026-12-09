import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import CustomsCheck from "@/features/taiwan-customs/components/CustomsCheck";
import CustomsQuickList from "@/features/taiwan-customs/components/CustomsQuickList";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";
import { CHECKED, SRC } from "@/features/taiwan-customs/lib/rules";

// 日本語版（2026-12-08）：台湾に入国する日本人向け。ルールは中文版と同じ features/taiwan-customs/lib/rules.ts
export const metadata: Metadata = withShare({
  title: `台湾入国の免税範囲チェック：お酒1.5L・たばこ1カートン・3万5千元 — ${OWNER_NAME}`,
  description: "台湾に入国するときの免税範囲：お酒1.5リットル（18歳以上）、紙巻たばこ200本（20歳以上）、その他の品物は合計3万5千台湾ドルまで。お酒・たばこ・薬・サプリ・お茶・現金を入力すると、緑と赤どちらの検査台か、どれだけ超えているかがわかります。肉製品・生の果物・電子たばこは持ち込めません。台湾の関務署・動植物防疫検疫署の公式ページの情報に基づいています。",
  alternates: { canonical: "/ja/tools/taiwan-customs" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function JapaneseTaiwanCustomsPage() {
  return (
    <PageShell
      locale="ja"
      narrow
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow="Tools · 台湾の免税範囲"
      title={<>台湾入国 免税範囲チェック</>}
      intro="台湾に入国するときの免税範囲は1人あたり、お酒1.5リットル（18歳以上）、紙巻たばこ200本＝1カートン（20歳以上）、その他の品物は合計3万5千台湾ドルまで。肉製品・生の果物・電子たばこは持ち込めません。持っていく物を追加すると、緑と赤どちらの検査台を通るかがわかります。"
    >
      <ToolJsonLd href="/tools/taiwan-customs" locale="ja" />
      <p className="text-xs text-(--muted) font-light">台湾の公式ページで確認した日：{CHECKED}</p>
      <Suspense fallback={<div className="min-h-[1600px] sm:min-h-[1400px]" />}>
        <CustomsCheck locale="ja" />
      </Suspense>
      <div className="mt-12">
        <CustomsQuickList locale="ja" />
      </div>
      <ToolFaq href="/tools/taiwan-customs" locale="ja" />
      <ToolNote locale="ja">
        <p>
          台湾の公式ページで確認できた内容だけを載せています：
          <a href={SRC.tobaccoAlcohol.url} target="_blank" rel="noopener noreferrer" className={link}>たばこ・酒類</a>、
          <a href={SRC.dutyFree.url} target="_blank" rel="noopener noreferrer" className={link}>免税・課税範囲</a>、
          <a href={SRC.drugs.url} target="_blank" rel="noopener noreferrer" className={link}>医薬品</a>、
          <a href={SRC.food.url} target="_blank" rel="noopener noreferrer" className={link}>食品・農産品</a>、
          <a href={SRC.cash.url} target="_blank" rel="noopener noreferrer" className={link}>現金</a>（台湾 財政部関務署）、
          <a href={SRC.aphiaMeat.url} target="_blank" rel="noopener noreferrer" className={link}>畜産物の検疫</a>、
          <a href={SRC.aphia.url} target="_blank" rel="noopener noreferrer" className={link}>持ち込み禁止品</a>（農業部動植物防疫検疫署）。
          公式ページで明確でない点（たばこを2種類持ち込む場合の計算、未成年のその他の品物の範囲、乳製品・卵、インスタント麺のスープ）は判定していません。赤の検査台で確認してください。規定は変わることがあるので、出発前に公式ページをご確認ください。
        </p>
        <p>
          日本の消費税・免税の計算は <Link href="/ja/tools/japan-tax" className={link}>消費税・免税計算</Link> へ。
        </p>
      </ToolNote>
    </PageShell>
  );
}
