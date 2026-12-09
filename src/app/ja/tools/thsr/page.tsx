import type { Metadata } from "next";
import Link from "next/link";
import { withShare } from "@/shared/site/share-meta";
import PageShell from "@/shared/layout/PageShell";
import BulletList from "@/shared/ui/BulletList";
import FareCalcJa from "@/features/thsr/components/FareCalcJa";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import { OWNER_NAME } from "@/shared/site/site";
import { FARE_SOURCE, FARE_STATIONS_JA, FARE_UPDATED, PASS, earlyBird, fare } from "@/features/thsr/lib/fares";
import { THSR_JA_CHECKED, THSR_SRC } from "@/features/thsr/lib/sources-ja";
import { TRAINS } from "@/features/thsr/lib/timetable";

// 日本語版（2026-12-09）：日本から台湾に来る人向けに書き直した「台湾新幹線の料金・乗り方」。
// 中文版・英語版（/tools/thsr）は待避・交会・空席のツールで、日本人が調べる「料金・きっぷの買い方・自由席・早割」とは違うため、訳さず別の内容にした。
// 運賃は features/thsr/data/fares.json（TDX から一度だけ取得、実行時に TDX を呼ばない）。ルールは台湾高速鉄道の公式ページ（出典は features/thsr/lib/sources-ja.ts）
const nt = (n: number) => n.toLocaleString("en-US");
const std = (a: number, b: number) => fare("standard", a, b)!;
/** 時刻表（features/thsr/data/timetable.json）から、南下列車で a→b にかかる最短・最長の分数 */
function rideRange(a: number, b: number): [number, number] {
  const d = TRAINS.flatMap((t) => {
    const s = t.stops.find((x) => x[0] === a);
    const e = t.stops.find((x) => x[0] === b);
    return t.dir === "S" && s && e ? [e[1] - s[1]] : [];
  });
  return [Math.min(...d), Math.max(...d)];
}
const hm = (m: number) => (m < 60 ? `${m}分` : `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ""}`);
const span = ([lo, hi]: [number, number]) => `${hm(lo)}〜${hm(hi)}`;

export const metadata: Metadata = withShare({
  title: `台湾新幹線の料金・運賃表と乗り方：予約・自由席・早割 — ${OWNER_NAME}`,
  description: `駅を選ぶだけで台湾新幹線（台湾高速鉄道）の料金と円換算を計算。台北→台中${nt(std(1, 6))}元、台北→高雄（左営）${nt(std(1, 11))}元。指定席の予約・買い方、自由席や悠遊カードのルール、最大35%引きの早割、外国人向け3日券まで公式情報をもとに解説します。`,
  alternates: { canonical: "/ja/tools/thsr" },
});

const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const h2 = "font-serif text-xl font-light text-(--text)";
const Src = ({ s }: { s: { label: string; url: string } }) => (
  <a href={s.url} target="_blank" rel="noopener noreferrer" className={`${link} text-xs`}>
    {s.label}
  </a>
);

export default function JapaneseThsrPage() {
  const roundTrip = std(1, 11) * 2;
  return (
    <PageShell
      locale="ja"
      narrow
      backHref="/ja/tools"
      backLabel="旅行ツール一覧"
      eyebrow="Tools · 台湾新幹線"
      title={<>台湾新幹線の料金・乗り方</>}
      intro={`台湾新幹線（台湾高速鉄道、現地では「高鉄」）で台北から台中まで${span(rideRange(1, 6))}、高雄（左営駅）まで${span(rideRange(1, 11))}（停車駅の数で変わります）。大人片道の指定席は台北→台中${nt(std(1, 6))}元、台北→左営${nt(std(1, 11))}元です。駅を選ぶと、指定席・自由席・ビジネス車両の運賃と早割の目安、円での金額がわかります。`}
    >
      <ToolJsonLd href="/tools/thsr" locale="ja" />
      <p className="text-xs text-(--muted) font-light">
        運賃データ：{FARE_UPDATED}取得（
        <a href={FARE_SOURCE.url} target="_blank" rel="noopener noreferrer" className={link}>
          台湾 交通部 TDX
        </a>
        ）・ルールは公式ページで{THSR_JA_CHECKED}に確認
      </p>

      <FareCalcJa />

      <section aria-labelledby="thsr-table" className="mt-12">
        <h2 id="thsr-table" className={h2}>台北駅からの運賃表</h2>
        <p className="mt-2 text-xs font-light text-(--muted)">大人・片道（台湾ドル）。南港駅から乗る場合は台北駅より少し高くなります。</p>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[20rem] text-sm font-light">
            <thead>
              <tr className="border-b border-(--border) text-left text-xs text-(--muted)">
                <th scope="col" className="py-2 pr-2 font-normal">降りる駅</th>
                <th scope="col" className="py-2 px-2 text-right font-normal">指定席</th>
                <th scope="col" className="py-2 px-2 text-right font-normal">自由席</th>
                <th scope="col" className="py-2 pl-2 text-right font-normal">ビジネス</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-(--border)">
              {FARE_STATIONS_JA.map((name, i) =>
                i === 1 ? null : (
                  <tr key={name}>
                    <th scope="row" className="py-2 pr-2 text-left font-light text-(--text)">
                      {name}
                      {i === 11 && <span className="text-xs text-(--muted)">（高雄）</span>}
                    </th>
                    <td className="py-2 px-2 text-right font-mono">{nt(std(1, i))}</td>
                    <td className="py-2 px-2 text-right font-mono">{nt(fare("nonReserved", 1, i)!)}</td>
                    <td className="py-2 pl-2 text-right font-mono">{nt(fare("business", 1, i)!)}</td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section aria-labelledby="thsr-buy" className="mt-12">
        <h2 id="thsr-buy" className={h2}>きっぷの買い方</h2>
        <BulletList
          className="mt-4 space-y-2.5"
          items={[
            <>
              <b className="font-medium">日本から予約：</b>公式サイト（
              <a href={THSR_SRC.booking.url} target="_blank" rel="noopener noreferrer" className={link}>英語のオンライン予約</a>
              ）か公式アプリ「T Express」。早割は公式サイト・アプリか台湾のコンビニでしか買えません。
            </>,
            <>
              <b className="font-medium">台湾の駅：</b>券売機か窓口。自由席は乗る当日に駅かアプリで買います。
            </>,
            <>
              <b className="font-medium">コンビニ：</b>台湾のコンビニでも指定席を予約・購入できます。
            </>,
          ]}
        />
      </section>

      <section aria-labelledby="thsr-free" className="mt-12">
        <h2 id="thsr-free" className={h2}>自由席のルール</h2>
        <BulletList
          className="mt-4 space-y-2.5"
          items={[
            "予約はできず、乗車当日のみ買えます。きっぷに記載された当日限り有効です。",
            "列車も座席も決まっていません。自由席の車両なら空いている席に座るか、立って乗れます。指定席の車両に立って乗ることはできません。",
            `自由席車両の数は列車によって違います。料金は指定席より少しだけ安い程度（台北→左営で${std(1, 11) - fare("nonReserved", 1, 11)!}元の差）です。`,
            "大人のほか、子供料金（半額）の自由席もあります。団体きっぷでは自由席を利用できません。",
          ]}
        />
        <p className="mt-3">
          <Src s={THSR_SRC.nonReserved} />
        </p>
      </section>

      <section aria-labelledby="thsr-discount" className="mt-12">
        <h2 id="thsr-discount" className={h2}>早割と外国人向けパス</h2>
        <BulletList
          className="mt-4 space-y-2.5"
          items={[
            <>
              <b className="font-medium">早割：</b>指定席の片道が10%・20%・35%引き（列車と席数が限られます）。乗車日の5日前まで、公式サイト・アプリ・台湾のコンビニで販売。パスポート名義の本人のみ乗車できます。台北→左営の35%引きは{nt(earlyBird(std(1, 11), 0.65))}元。
            </>,
            <>
              <b className="font-medium">外国人向けパス：</b>3日乗り放題券 {nt(PASS.threeDay)}元、7日以内の好きな2日間乗れるフレックス2日券 {nt(PASS.flexTwoDay)}元（大人）。短期滞在の外国人のみ購入でき、ビジネス車両は利用できません。台北⇔左営の往復は指定席で{nt(roundTrip)}元なので、3日以内に往復するなら3日券のほうが{nt(roundTrip - PASS.threeDay)}元安くなります。
            </>,
            <>
              <b className="font-medium">子供：</b>12歳未満は半額。6歳未満（または身長115cm未満）で席を使わなければ無料です。
            </>,
            <>
              <b className="font-medium">シニア割引（半額）は台湾籍の方のみ</b>が対象で、日本からの旅行者は利用できません。
            </>,
          ]}
        />
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Src s={THSR_SRC.earlyBird} />
          <Src s={THSR_SRC.pass} />
          <Src s={THSR_SRC.tickets} />
        </p>
      </section>

      <section aria-labelledby="thsr-card" className="mt-12">
        <h2 id="thsr-card" className={h2}>悠遊カード（EasyCard）で乗れる？</h2>
        <p className="mt-4 text-[15px] sm:text-sm font-light leading-[1.8] text-(--text)">
          公式に案内されているのは、自動チャージ機能付きの<b className="font-medium">悠遊カード・一卡通提携クレジットカード（台湾発行）</b>で自由席に乗る方法だけです。旅行者が台湾で買う普通の悠遊カードは対象として記載されていないため、新幹線はきっぷを買って乗ってください（台北のMRTや台鉄には普通の悠遊カードで乗れます）。
        </p>
        <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          <Src s={THSR_SRC.easyCard} />
          <Src s={THSR_SRC.ipass} />
        </p>
      </section>

      <ToolFaq href="/tools/thsr" locale="ja" />
      <ToolNote locale="ja">
        <p>
          運賃は台湾の交通部「TDX」の高速鉄道運賃データ（{FARE_UPDATED}取得）です。早割の金額は指定席の運賃に割引率をかけて5元未満を切り捨てた計算値で、台北発の各駅と南港・台北→左営は公式の早割運賃表と一致することを確認しています。円の金額は市場レートでの目安です。
        </p>
        <p>
          ルールは台湾高速鉄道の公式ページで{THSR_JA_CHECKED}に確認しました。運賃や割引は変わることがあるので、乗る前に
          <a href={THSR_SRC.official.url} target="_blank" rel="noopener noreferrer" className={link}>日本語の公式サイト</a>
          でもご確認ください。
        </p>
        <p>
          空席状況や列車の通過待ち・すれ違いは <Link href="/en/tools/thsr" className={link}>英語版のツール</Link>
          で見られます。台鉄の乗り方は <Link href="/ja/tools/tra" className={link}>台鉄（台湾鉄道）の乗り方・悠遊カード</Link> へ。
        </p>
      </ToolNote>
    </PageShell>
  );
}
