import type { Metadata } from "next";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import PlugCheck from "@/features/plug-check/components/PlugCheck";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import { OWNER_NAME } from "@/shared/site/site";

// 日本語版（2026-12-02 日文版第一階段）：ツール本体は中文・英文版と共通（locale="ja"）。判定ロジックは features/plug-check/lib/plug-check.ts
// 初期値は「日本の家電（100V）を台湾へ持っていく」場合。行き先を日本にすれば、海外の家電を日本で使う場合も確認できる
export const metadata: Metadata = withShare({
  title: `海外旅行の家電チェック｜日本の家電は台湾で使える？電圧・周波数・プラグ — ${OWNER_NAME}`,
  description: "ドライヤーやノートPCの充電器は海外でそのまま使える？行き先を選び、機器に表示された電圧・周波数・プラグの形を入力すると、使えるか、変圧器や変換プラグが必要かを判定します。台湾・日本・韓国・アメリカ・ヨーロッパなどに対応。",
  alternates: { canonical: "/ja/tools/plug-check" },
});

export default function JapanesePlugCheckPage() {
  return (
    <PageShell
      locale="ja"
      narrow
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow="Tools · 家電チェック"
      title={<>海外旅行の家電チェック</>}
      intro="まず家電を選んで、台湾で使えるかを確認。続けて、電圧・周波数・プラグの3つに分けて詳しく判定できます。台湾では電圧が110V・周波数が60Hz、プラグは日本と同じ形（A型・B型）です。"
    >
      <ToolJsonLd href="/tools/plug-check" locale="ja" />
      <p className="text-xs font-light text-(--muted)">データの性質：各地の標準電圧・周波数（公的な規格値で、確認日はありません）と経験則による判定です。安全規格の認証ではありません。</p>
      <Suspense fallback={<div className="min-h-[420px]" />}>
        <PlugCheck locale="ja" />
      </Suspense>
      <ToolFaq href="/tools/plug-check" locale="ja" />
      <ToolNote locale="ja">
        <p>
          各地の数字は標準的な値です：台湾 110V／60Hz、日本 100V（東日本は50Hz、西日本は60Hz）、韓国 220V／60Hz、アメリカ 120V／60Hz、タイ 220V／50Hz、ヨーロッパ大陸 230V／50Hz、イギリス 230V／50Hz、香港 220V／50Hz、シンガポール 230V／50Hz。
          判定は目安としての経験則です（電圧の差が±5%以内なら問題なし、±10%以内なら使えるが電熱機器は出力が変わる、それを超えるとそのままでは使わない）。安全規格の認証ではないので、消費電力の大きい電熱機器は、出発前に取扱説明書やメーカーで確認してください。
        </p>
        <p>
          日本の100V専用の機器を台湾（110V）で使うと、電圧が約10%高くなります。スマホやノートPCの充電器は100〜240V対応のものがほとんどで、そのまま使えます。ドライヤーなどの電熱機器は出力が約2割増しになるため、「海外対応」の表示を確認してください。
        </p>
      </ToolNote>
    </PageShell>
  );
}
