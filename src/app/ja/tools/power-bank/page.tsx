import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import PowerBankCheck from "@/features/power-bank/components/PowerBankCheck";
import PowerBankGov from "@/features/power-bank/components/PowerBankGov";
import PowerBankAirlines from "@/features/power-bank/components/PowerBankAirlines";
import PowerBankQuick from "@/features/power-bank/components/PowerBankQuick";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";
import { CHECKED, SRC } from "@/features/power-bank/lib/rules";

// 日本語版（2026-12-08）：台湾の航空会社（チャイナエアライン・エバー航空・スターラックス・タイガーエア台湾）に乗る日本人向け。
// ルールは中文版と同じ features/power-bank/lib/rules.ts
export const metadata: Metadata = withShare({
  title: `モバイルバッテリー機内持込みチェック：mAhからWh換算・100Wh／160Wh・2個まで — ${OWNER_NAME}`,
  description: "モバイルバッテリーのmAhと電圧を入力すると、何Whか、機内に持ち込めるかがすぐわかります。100Wh以下は持込み可、100〜160Whは航空会社に確認、160Wh超は不可。預け入れ不可で、台湾は2026年4月8日、日本は4月24日から1人2個まで・機内での充電は禁止。チャイナエアライン・エバー航空・スターラックス・タイガーエア台湾・ピーチ・JAL・ANAの公式ページの規定を出典と確認日つきで整理しました。",
  alternates: { canonical: "/ja/tools/power-bank" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";

export default function JapanesePowerBankPage() {
  return (
    <PageShell
      locale="ja"
      narrow
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow="Tools · モバイルバッテリー"
      title={<>モバイルバッテリー 機内持込みチェック</>}
      intro="100Wh以下は機内に持込み可、100〜160Whは航空会社に確認、160Whを超えるものは不可。預け入れはできず、1人2個まで、機内での充電もできません。mAhと電圧を入力すると、何Whで、どの区分かがわかります。"
    >
      <ToolJsonLd href="/tools/power-bank" locale="ja" />
      <p className="text-xs text-(--muted) font-light">公式ページで確認した日：{CHECKED}</p>
      <Suspense fallback={<div className="min-h-[900px] sm:min-h-[760px]" />}>
        <PowerBankCheck locale="ja" />
      </Suspense>
      <div className="mt-12">
        <PowerBankGov locale="ja" />
      </div>
      <div className="mt-12">
        <PowerBankAirlines locale="ja" />
      </div>
      <div className="mt-12">
        <PowerBankQuick locale="ja" />
      </div>
      <ToolFaq href="/tools/power-bank" locale="ja" />
      <ToolNote locale="ja">
        <p>
          公式ページで確認できた内容だけを載せています：
          <a href={SRC.mlit.url} target="_blank" rel="noopener noreferrer" className={link}>国土交通省の報道発表</a>、
          <a href={SRC.mlitNotice.url} target="_blank" rel="noopener noreferrer" className={link}>旅客向け通知（PDF）</a>、
          <a href={SRC.caa2026.url} target="_blank" rel="noopener noreferrer" className={link}>台湾 民用航空局の2026年発表</a>、
          <a href={SRC.caa2023.url} target="_blank" rel="noopener noreferrer" className={link}>2023年の発表</a>、
          そして各航空会社の公式ページ（リンクは各社の下、確認日 {CHECKED}）。
          公式ページで明確でない点（エバー航空のモバイルバッテリー100〜160Wh、タイガーエア台湾の容量・個数の表、両国の罰金額）は判定していません。航空会社の公式サイトをご確認ください。規定は変わることがあります（JALの案内には、2027年1月以降IATAの規定変更で上限が100Whになる可能性があるとの記載があります）。出発前にもう一度確認してください。
        </p>
        <p>
          台湾に入国する際のお酒・たばこ・薬の免税範囲は <Link href="/ja/tools/taiwan-customs" className={link}>台湾入国 免税範囲チェック</Link> へ。
        </p>
      </ToolNote>
    </PageShell>
  );
}
