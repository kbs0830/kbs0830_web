import { jaOnlyFaq, type FaqItem } from "@/shared/registry/faq-sources";
import { PASS, earlyBird, fare } from "@/features/thsr/lib/fares";
import { THSR_SRC } from "@/features/thsr/lib/sources-ja";

// 日文版 /ja/tools/thsr の FAQ（2026-12-09）：日本から台湾に来る人が調べること（運賃・自由席・悠遊カード・早割・外国人向けパス）。
// 中文版の FAQ（待避・交会）とは別物なので jaOnly。運賃の数字は fares.json から計算（運賃改定で自動的に変わる）
const nt = (n: number) => n.toLocaleString("en-US");
const f = (cls: "standard" | "nonReserved" | "business", a: number, b: number) => nt(fare(cls, a, b)!);
const roundTrip = fare("standard", 1, 11)! * 2;

export const THSR_JA_FAQ: FaqItem[] = [
  jaOnlyFaq(
    "台湾新幹線で台北から台中・高雄まではいくらですか？",
    `大人片道で、台北→台中は指定席${f("standard", 1, 6)}元・自由席${f("nonReserved", 1, 6)}元・ビジネス${f("business", 1, 6)}元、台北→左営（高雄）は指定席${f("standard", 1, 11)}元・自由席${f("nonReserved", 1, 11)}元・ビジネス${f("business", 1, 11)}元です（2026年12月時点）。子供（6〜11歳）は半額です。`,
    THSR_SRC.tickets,
  ),
  jaOnlyFaq(
    "自由席のきっぷはどこで買えますか？予約はできますか？",
    "自由席は予約できません。乗る当日に駅の券売機・窓口か公式アプリ「T Express」で買えます。きっぷは記載された当日のみ有効です。列車と座席は決まっておらず、自由席車両なら空いている席に座るか立って乗れます（指定席の車両に立って乗ることはできません）。",
    THSR_SRC.nonReserved,
  ),
  jaOnlyFaq(
    "悠遊カード（EasyCard）で台湾新幹線に乗れますか？",
    "公式に案内されているのは、自動チャージ機能付きの悠遊カード・一卡通提携クレジットカード（台湾発行）で自由席に乗る方法だけです。旅行者が台湾で買う普通の悠遊カードは対象として記載されていないため、きっぷを買って乗ってください。",
    THSR_SRC.easyCard,
  ),
  jaOnlyFaq(
    "早割は日本人（外国人）も使えますか？",
    `使えます。乗車日の5日前まで公式サイト・公式アプリ・台湾のコンビニで購入できます（駅の窓口・券売機では販売していません）。指定席の片道・本人のみ対象で、席数限定です。台北→左営なら35%引きで${nt(earlyBird(fare("standard", 1, 11)!, 0.65))}元になります。`,
    THSR_SRC.earlyBird,
  ),
  jaOnlyFaq(
    "外国人向けのパスはお得ですか？",
    `短期滞在の外国人だけが買える3日乗り放題券が${nt(PASS.threeDay)}元、7日以内の好きな2日間乗れるフレックス2日券が${nt(PASS.flexTwoDay)}元です（ビジネス車両は不可）。台北⇔左営の往復は指定席で${nt(roundTrip)}元なので、3日以内に往復するなら3日券のほうが安くなります。`,
    THSR_SRC.pass,
  ),
];
