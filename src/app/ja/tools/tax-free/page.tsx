import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/lib/site/share-meta";
import PageShell from "@/components/layout/PageShell";
import TaxFreeCalc from "@/components/tools/TaxFreeCalc";
import TaxFreeRules from "@/components/tools/TaxFreeRules";
import ToolNote from "@/components/tools/ToolNote";
import ToolJsonLd from "@/components/tools/ToolJsonLd";
import ToolFaq from "@/components/tools/ToolFaq";
import { OWNER_NAME } from "@/lib/site/site";

// 日本語版（2026-12-02 日文版第一階段）：ツール本体は中文・英文版と共通（locale="ja"）。規則の根拠は lib/tools/japan-tax.ts
export const metadata: Metadata = withShare({
  title: `免税（リファンド方式）計算｜2026年11月の新制度・税抜5,000円の基準・90日の期限 — ${OWNER_NAME}`,
  description: "2026年11月から、免税店での買い物は「先に税込で支払い、出国時に税関で確認してから消費税が戻る」リファンド方式になります。購入金額を入れると、税抜5,000円の基準を満たすか、還付額の目安、税関確認の期限がわかります。",
  alternates: { canonical: "/ja/tools/tax-free" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function JapaneseTaxFreePage() {
  return (
    <PageShell
      locale="ja"
      narrow
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow="Tools · 免税"
      title={<>免税（リファンド方式）計算</>}
      intro="2026年11月から、免税店では先に税込の金額を支払い、出国するときに税関で確認を受けると消費税が戻る仕組みになります。同じ店・同じ日に買った金額を1件ずつ入れると、基準を満たすか、いくら戻るか、いつまでに手続きが必要かがわかります。"
    >
      <ToolJsonLd href="/tools/tax-free" locale="ja" />
      <Suspense fallback={<div className="min-h-[832px] sm:min-h-[584px]" />}>
        <TaxFreeCalc locale="ja" />
      </Suspense>
      <TaxFreeRules locale="ja" />
      <ToolFaq href="/tools/tax-free" locale="ja" />
      <ToolNote locale="ja">
        <p>
          ルールの根拠は、国税庁の「輸出物品販売場制度のリファンド方式への見直し」とそのQ&amp;A（令和8年11月1日施行）です：同じ旅行者が同じ店で同じ日に買った商品の税抜合計が5,000円以上であること、購入日の翌日から90日以内に出国する空港・港で税関の確認を受けること、別送した商品は対象外であること。
          旧制度の「一般物品・消耗品」の区分と消耗品の50万円の上限は、新制度で廃止されます（国税庁Q&A概要編 問4）。返金の方法や手数料は法令に定めがなく、店舗や返金事業者によります。データ更新日は2026年12月2日です。制度はまた変わる可能性があります。必ず国税庁の最新の案内と、各店舗の説明に従ってください。
        </p>
        <p>
          このページが計算するのは消費税そのものです。店舗や還付を扱う事業者が手数料を取る場合があり、実際に戻る金額はこれより少なくなることがあります。税込の金額から逆算するときは、端数の処理が店と1円ずれることがあるので、基準ぎりぎりのときはレシートを優先してください。台湾ドルの金額は、本日のもっとも低い日本円の現金売りレートを使った目安です（比較は
          <Link href="/ja/tools/jpy" className={link}>
            日本円レート比較
          </Link>
          へ）。
        </p>
        <p>
          通常の税込・税抜の計算は
          <Link href="/ja/tools/japan-tax" className={link}>
            消費税計算
          </Link>
          をご覧ください。
        </p>
      </ToolNote>
    </PageShell>
  );
}
