import type { Metadata } from "next";
import Link from "next/link";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import BulletList from "@/shared/ui/BulletList";
import CardCheckJa from "@/features/tra/components/CardCheckJa";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";
import { TRA_JA_CHECKED, TRA_SRC } from "@/features/tra/lib/sources-ja";

// 日本語版（2026-12-09）：日本から台湾に来る人向けに書き直した「台鉄の乗り方」。
// 中文版・英語版（/tools/tra）はリアルタイム遅延・交会・車次・注音略号のツールで、日本人が調べる「悠遊カードで乗れるか・列車の種類・予約」とは違うため、訳さず別の内容にした。
// TDX は使わない（静的なページ）。ルールは国営台湾鉄路株式会社の公式ページ（出典は features/tra/lib/sources-ja.ts）
export const metadata: Metadata = withShare({
  title: `台鉄（台湾の電車）の乗り方と悠遊カード：乗れる列車・予約 — ${OWNER_NAME}`,
  description: "台湾の在来線電車「台鉄」に悠遊カード（EasyCard）で乗れるか列車別に判定。太魯閣（タロコ）号・普悠瑪（プユマ）号・自強3000型は利用不可、自強号は50kmまで区間車運賃。自強号・莒光号・区間車の違いや指定席の予約、立ち席（無座）のルールも解説します。",
  alternates: { canonical: "/ja/tools/tra" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const h2 = "font-serif text-xl font-light text-(--text)";
const Src = ({ s }: { s: { label: string; url: string } }) => (
  <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${link} text-xs`}>
    {s.label}
  </a>
);

const KINDS: { name: string; desc: string; card: string }[] = [
  { name: "自強号", desc: "停車駅の少ない特急。指定席を予約して乗るのが基本", card: "○（50km超は自強号の運賃）" },
  { name: "太魯閣（タロコ）号・普悠瑪（プユマ）号・自強3000型（EMU3000）", desc: "自強号の一種。カードでは乗れない", card: "×" },
  { name: "莒光（きょこう）号", desc: "自強号の次に速い急行。指定席あり", card: "○（区間車の運賃）" },
  { name: "区間快車", desc: "停車駅を減らした普通列車。予約不要", card: "○" },
  { name: "区間車", desc: "各駅に止まる普通列車。予約不要", card: "○（区間車の運賃）" },
];

export default function JapaneseTraPage() {
  return (
    <PageShell
      locale="ja"
      narrow
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow="Tools · 台鉄"
      title={<>台鉄（台湾鉄道）の乗り方</>}
      intro="台湾の在来線「台鉄」は、ほとんどの列車に悠遊カード（EasyCard）で乗れます。ただし太魯閣（タロコ）号・普悠瑪（プユマ）号・自強3000型（EMU3000）は乗れず、カードで乗ると運賃の50%が加算されます。列車の種類を選ぶと、カードで乗れるかと運賃の決まり方がわかります。"
    >
      <ToolJsonLd href="/tools/tra" locale="ja" />
      <p className="text-xs text-(--muted) font-light">公式ページ確認日：{TRA_JA_CHECKED}（運営は国営台湾鉄路株式会社）</p>

      <CardCheckJa />

      <section aria-labelledby="tra-kinds" className="mt-12">
        <h2 id="tra-kinds" className={h2}>列車の種類</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[20rem] text-sm font-light">
            <thead>
              <tr className="border-b border-(--border) text-left text-xs text-(--muted)">
                <th scope="col" className="py-2 pr-2 font-normal">種類</th>
                <th scope="col" className="py-2 px-2 font-normal">特徴</th>
                <th scope="col" className="py-2 pl-2 font-normal">悠遊カード</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--border)">
              {KINDS.map((k) => (
                <tr key={k.name}>
                  <th scope="row" className="py-2 pr-2 text-left align-top font-normal text-(--text)">{k.name}</th>
                  <td className="py-2 px-2 align-top text-(--muted)">{k.desc}</td>
                  <td className="py-2 pl-2 align-top text-(--text)">{k.card}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Src s={TRA_SRC.card} />
          <Src s={TRA_SRC.cardBanned} />
        </p>
      </section>

      <section aria-labelledby="tra-buy" className="mt-12">
        <h2 id="tra-buy" className={h2}>指定席のきっぷの買い方</h2>
        <BulletList
          className="mt-4 space-y-2.5"
          items={[
            <>
              <b className="font-medium">アプリ・公式サイト：</b>公式アプリ「<span lang="zh-Hant">台鐵e訂通</span>」か
              <a href={TRA_SRC.booking.url} target="_blank" rel="noopener noreferrer" className={link}>公式サイトの予約ページ</a>
              。予約したきっぷは駅の窓口・券売機か台湾のコンビニで受け取ります。
            </>,
            <>
              <b className="font-medium">駅：</b>窓口か券売機で買えます。
            </>,
            <>
              <b className="font-medium">立ち席（無座）：</b>太魯閣号・普悠瑪号・団体列車などは無座のきっぷは販売していません。満席なら別の列車を探してください。
            </>,
            <>
              <b className="font-medium">運賃：</b>区間と列車の種類で決まります。正確な金額は
              <a href={TRA_SRC.fare.url} target="_blank" rel="noopener noreferrer" className={link}>公式の運賃計算</a>
              で調べられます。
            </>,
          ]}
        />
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Src s={TRA_SRC.tickets} />
          <Src s={TRA_SRC.noSeat} />
        </p>
      </section>

      <section aria-labelledby="tra-pass" className="mt-12">
        <h2 id="tra-pass" className={h2}>外国人向けのパス</h2>
        <p className="mt-4 text-[15px] sm:text-sm font-light leading-[1.8] text-(--text)">
          台鉄には乗り放題の「TR-PASS」があり、一般向けの3日券・5日券のほか、外国人学生向けの5日券・7日券・10日券があります。料金と使える列車は公式ページでご確認ください。
        </p>
        <p className="mt-3">
          <Src s={TRA_SRC.pass} />
        </p>
      </section>

      <ToolFaq href="/tools/tra" locale="ja" />
      <ToolNote locale="ja">
        <p>
          カードの規定は国営台湾鉄路株式会社の「<span lang="zh-Hant">多卡通電子票證乘車營運規定</span>」（交通系ICカード乗車規定）（2025年6月23日施行）を{TRA_JA_CHECKED}に確認しました。区間快車は乗車できますが、運賃の計算方法は規定に明記されていないため、運賃ルールは記載していません。規定は変わることがあるので、乗る前に
          <a href={TRA_SRC.official.url} target="_blank" rel="noopener noreferrer" className={link}>台鉄の日本語ページ</a>
          でもご確認ください。
        </p>
        <p>
          いま遅れている列車・駅の発車予定は <Link href="/en/tools/tra" className={link}>英語版のリアルタイム遅延ツール</Link>
          で見られます。台北〜台中・高雄を急ぐなら <Link href="/ja/tools/thsr" className={link}>台湾新幹線の料金・乗り方</Link> へ。
        </p>
      </ToolNote>
    </PageShell>
  );
}
