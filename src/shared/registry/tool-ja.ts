import type { Route } from "next";
import { type JumpItem } from "@/shared/registry/site-map";
import { TOOL_GROUPS, type ToolGroupId } from "@/shared/registry/tool-registry";

// 日文版（/ja）の小工具一覧（2026-12-02，待辦「日文版（先做旅行工具）」）。key は「中文網址」。
// 用途：/ja/tools の一覧、日文頁の選單（SiteIndex）・Ctrl+K・「ほかのツール」（MoreTools）・JSON-LD・sitemap。
// 日本人が検索する言葉で書く（逐語訳ではなく、日本の公式な言い方：消費税、免税、輸出物品販売場、祝日 など）。
// ここに載せた工具だけが /ja 側にページを持つ（shared/i18n/config.ts の HAS_JAPANESE と一致、tool-ja.test.ts が確認）。
export interface ToolJa {
  name: string;
  desc: string;
  /** 一覧のグループ（2026-12-03 包 B：中文・英語と同じ TOOL_GROUPS。tool-ja.test が TOOL_PAGES と一致するか確認） */
  group: ToolGroupId;
  /** 中文網址（HAS_JAPANESE の正規表現に合うもの） */
  href: string;
}

export const TOOL_JA: ToolJa[] = [
  { href: "/tools/jpy", group: "jp-money", name: "台湾の銀行 日本円レート比較", desc: "台湾の5行（台湾銀行・玉山・兆豊・永豊・華南）の日本円レート（現金・即期）を台湾ドル（NT$）で比較。90日間の推移つき。" },
  { href: "/tools/japan-tax", group: "jp-money", name: "消費税・免税（リファンド方式）計算", desc: "標準税率10%と軽減税率8%（持ち帰りの飲食料品）で税込・税抜・消費税額を計算。2026年11月からの免税（リファンド方式）の目安、税抜5,000円の基準と税関確認の期限もこのページで。" },
  { href: "/tools/taiwan-customs", group: "jp-money", name: "台湾入国 免税範囲チェック", desc: "台湾に入国するときのお酒（1.5リットル）・たばこ（200本）・その他の品物（3万5千台湾ドル）の免税範囲、薬やサプリの数量制限、持ち込めない肉製品・果物・電子たばこ。緑と赤どちらの検査台かを判定。" },
  { href: "/tools/rent-cost", group: "jp-life", name: "賃貸の初期費用シミュレーション", desc: "敷金・礼金・仲介手数料（法定上限をチェック）・保証会社費用・火災保険料・鍵交換費用・日割り家賃を合計して、入居前に用意する金額を計算。" },
  { href: "/tools/power-bank", group: "jp-money", name: "モバイルバッテリー機内持込みチェック", desc: "mAhと電圧からWhを計算して、機内に持ち込めるかを判定。100Wh以下・100〜160Wh・160Wh超の区分、預け入れ不可、1人2個まで、機内での充電禁止（台湾2026年4月8日・日本4月24日から）。チャイナエアライン・エバー航空・スターラックス・JAL・ANAなどの規定を出典つきで。" },
  { href: "/tools/japan-weather", group: "jp-trip", name: "日本の天気・服装ガイド（20都市）", desc: "福岡・大阪・東京・札幌・沖縄・京都・名古屋・広島・仙台・熊本・鹿児島・函館・金沢・岡山・米子・宮崎・佐賀・高松・松山・新潟の現在の気温・体感温度、数日分の予報と服装、月別の気温と何月に行くか。都市を切り替えて見られます。" },
  { href: "/tools/japan-compare", group: "jp-trip", name: "春節・228連休 日本のどの都市に行く？都市比較", desc: "出発日と2〜3都市（福岡・札幌・大阪・東京・沖縄など）を選んで、その月の平年の気温・雨の日数・服装、台湾の各空港からの直行便の週あたり便数、日本の連休の混雑、円レートを並べて比較。ダウンロードできる比較カードつき。気候は平年値で予報ではありません。" },
  { href: "/tools/japan-stays", group: "data", name: "台湾人旅行者の宿泊マップ（47都道府県）", desc: "台湾からの旅行者は日本のどこに泊まっている？観光庁「宿泊旅行統計調査」から、47都道府県の台湾の延べ宿泊者数、外国人宿泊者に占める割合、前年同月・2019年との比較、ランキング、韓国・香港との比較。" },
  { href: "/tools/jp-holidays", group: "jp-trip", name: "祝日・連休カレンダー", desc: "国民の祝日・振替休日・ゴールデンウィーク・シルバーウィーク・年末年始の連休を、祝日法のルールで2022〜2099年まで計算。" },
  { href: "/tools/sakura", group: "jp-trip", name: "桜の開花・満開 平年日", desc: "福岡・大阪・東京・京都・札幌・沖縄など13都市の桜の開花日・満開日（気象庁の平年日）と、お花見におすすめの時期、開花予想を確認できるサイト。" },
  { href: "/tools/plug-check", group: "jp-money", name: "海外旅行 家電の電圧・プラグ確認", desc: "日本の家電は台湾で使える？電圧・周波数・プラグの形から、そのまま使えるか、変圧器や変換プラグが要るかを判定。" },
  // 台湾の交通（2026-12-09）：日本から来る人向けの運賃・乗り方。中文版・英語版の待避・交会ツールとは内容が違う（日本人が調べるのは料金と買い方）
  { href: "/tools/thsr", group: "transport", name: "台湾新幹線の料金・乗り方", desc: "駅を選んで台湾新幹線の運賃を計算（指定席・自由席・ビジネス、円換算つき）。台北〜台中・高雄（左営）の料金、早割、外国人向けパス、自由席と悠遊カードのルール、きっぷの買い方。" },
  { href: "/tools/tra", group: "transport", name: "台鉄（台湾鉄道）の乗り方・悠遊カード", desc: "台鉄に悠遊カードで乗れる列車・乗れない列車（太魯閣号・普悠瑪号・自強3000型）、50kmまでの運賃ルール、自強号・莒光号・区間車の違い、指定席の予約方法と立ち席（無座）のルール。" },
  { href: "/tools/taiwan-fukuoka", group: "air", name: "台湾⇄福岡 直行便", desc: "台湾の各空港と福岡空港を結ぶ今日の直行便。時刻・航空会社・遅延状況を福岡空港の運航情報から表示。" },
];

// 9 都市それぞれのページ（2026-12-02 一覧は上の「日本の天気・服装ガイド」1件にまとめた。URL は従来どおり残る：
// 検索流入が多いため）。一覧には出さず、JSON-LD・Ctrl+K・llms.txt・toolJa() の検索だけに使う。
export const TOOL_JA_CITIES: ToolJa[] = [
  { href: "/tools/fukuoka-weather", group: "jp-trip", name: "福岡の天気・服装ガイド", desc: "福岡の現在の気温と、高雄との気温差。数日分の最高・最低気温と、おすすめの服装。" },
  { href: "/tools/osaka-weather", group: "jp-trip", name: "大阪の天気・服装ガイド", desc: "大阪の現在の気温・体感温度と、高雄との差。数日分の最高・最低気温と服装の目安。" },
  { href: "/tools/tokyo-weather", group: "jp-trip", name: "東京の天気・服装ガイド", desc: "東京の現在の気温・体感温度と、高雄との差。数日分の最高・最低気温と服装の目安。" },
  { href: "/tools/sapporo-weather", group: "jp-trip", name: "札幌の天気・服装ガイド", desc: "札幌のいまの気温・体感温度、月別の気温、何月に行くのがいいか、服装の目安。" },
  { href: "/tools/okinawa-weather", group: "jp-trip", name: "沖縄の天気・服装ガイド", desc: "沖縄のいまの気温・体感温度、月別の気温、梅雨・台風、何を着るかの目安。" },
  { href: "/tools/kyoto-weather", group: "jp-trip", name: "京都の天気・服装ガイド", desc: "京都のいまの気温・体感温度、月別の気温、桜・紅葉の時期の服装の目安。" },
  { href: "/tools/nagoya-weather", group: "jp-trip", name: "名古屋の天気・服装ガイド", desc: "名古屋のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/hiroshima-weather", group: "jp-trip", name: "広島の天気・服装ガイド", desc: "広島のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/sendai-weather", group: "jp-trip", name: "仙台の天気・服装ガイド", desc: "仙台のいまの気温・体感温度、月別の気温、冬の寒さ、服装の目安。" },
  { href: "/tools/kumamoto-weather", group: "jp-trip", name: "熊本の天気・服装ガイド", desc: "熊本のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/kagoshima-weather", group: "jp-trip", name: "鹿児島の天気・服装ガイド", desc: "鹿児島のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/hakodate-weather", group: "jp-trip", name: "函館の天気・服装ガイド", desc: "函館のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/kanazawa-weather", group: "jp-trip", name: "金沢の天気・服装ガイド", desc: "金沢のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/okayama-weather", group: "jp-trip", name: "岡山の天気・服装ガイド", desc: "岡山のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/yonago-weather", group: "jp-trip", name: "米子の天気・服装ガイド", desc: "米子のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/miyazaki-weather", group: "jp-trip", name: "宮崎の天気・服装ガイド", desc: "宮崎のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/saga-weather", group: "jp-trip", name: "佐賀の天気・服装ガイド", desc: "佐賀のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/takamatsu-weather", group: "jp-trip", name: "高松の天気・服装ガイド", desc: "高松のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/matsuyama-weather", group: "jp-trip", name: "松山の天気・服装ガイド", desc: "松山のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  { href: "/tools/niigata-weather", group: "jp-trip", name: "新潟の天気・服装ガイド", desc: "新潟のいまの気温・体感温度、月別の気温、何月に行くか、服装の目安。" },
  // 台湾の3都市（2026-12-08）：台湾へ来る日本の方向け。気温は台湾の中央気象署の平年値、東京との差つき。
  { href: "/tools/taipei-weather", group: "jp-trip", name: "台北の天気・服装ガイド", desc: "台北のいまの気温・体感温度と東京との差、月別の気温と雨量、何月に行くか、服装の目安。" },
  { href: "/tools/taichung-weather", group: "jp-trip", name: "台中の天気・服装ガイド", desc: "台中のいまの気温・体感温度と東京との差、月別の気温と雨量、何月に行くか、服装の目安。" },
  { href: "/tools/kaohsiung-weather", group: "jp-trip", name: "高雄の天気・服装ガイド", desc: "高雄のいまの気温・体感温度と東京との差、月別の気温と雨量、何月に行くか、服装の目安。" },
];

/** 日本語のツールがあるグループだけ（名前は TOOL_GROUPS の ja） */
export const TOOL_JA_GROUPS: { id: ToolGroupId; label: string }[] = TOOL_GROUPS.filter((g) => TOOL_JA.some((t) => t.group === g.id)).map((g) => ({ id: g.id, label: g.ja }));

/** 日本語ページのある工具を中文網址から引く */
export const toolJa = (zhHref: string) => TOOL_JA.find((t) => t.href === zhHref) ?? TOOL_JA_CITIES.find((t) => t.href === zhHref);

/** 日文網址（/ja/tools/xxx） */
export const jaToolPath = (zhHref: string) => `/ja${zhHref}` as Route;

/** 日文頁の下に並べる「ほかのツール」：同じグループから最大4件 */
export function moreToolsJa(hereZh: string): ToolJa[] {
  const here = toolJa(hereZh);
  if (!here) return [];
  return TOOL_JA.filter((t) => t.group === here.group && t.href !== here.href).slice(0, 4);
}

/** 日文頁の Ctrl+K（クイック移動）に出す項目：日本語のページ＋他言語版への入口 */
export const JA_JUMP_ITEMS: JumpItem[] = [
  { href: "/ja", title: "ホーム", sub: "Home", keywords: "自己紹介 製作物 連絡先 トップ" },
  { href: "/ja/tools", title: "旅行ツール一覧", sub: "Tools", keywords: "ツール 旅行 台湾 福岡" },
  ...[...TOOL_JA, ...TOOL_JA_CITIES].map((t) => ({ href: jaToolPath(t.href), title: t.name, sub: "", keywords: `${t.desc} ${t.href}` })),
  { href: "/en", title: "English", sub: "英語版", keywords: "english" },
  { href: "/", title: "中文（繁體）", sub: "中国語版", keywords: "中文 繁體 chinese" },
];

/** 銀行名稱（/api/jpy-rate は中国語で返す）→ 日本語表記。「（只有即期）」は note に分ける */
const BANKS_JA: Record<string, string> = { 台灣銀行: "台湾銀行", 玉山銀行: "玉山銀行", 兆豐銀行: "兆豊銀行", 永豐銀行: "永豊銀行", 華南銀行: "華南銀行" };
export function bankJa(name: string): { name: string; note: string | null } {
  const base = name.split("（")[0];
  return { name: BANKS_JA[base] ?? base, note: name.includes("（只有即期）") ? "即期のみ" : null };
}
