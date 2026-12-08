// 行動電源帶上飛機檢查（2026-12-08，新工具挑題第 2 名）。
// 數字與規定全部出自下面 SRC 的官方頁，2026-12-08 逐頁讀過全文；**沒讀到的不要補**（例：台灣虎航官網的容量表是圖片、
// 長榮行動電源 100～160 Wh 官網沒單獨寫、台灣與日本的罰款金額——這些頁面都寫「請看官網」或不寫）。
// ⚠️ 日期：台灣 2026-04-08 起、日本 2026-04-24 起「每人 2 顆、機上禁止充電」（ICAO 2026-03-27 緊急改訂）。
//   在那之前是各航空公司自己先禁機上使用（國籍航空多數，見民航局 2026-04-02 新聞稿），不是政府規定。
// 規定改了：改這裡的數字＋CHECKED＋SRC 的發布日期，rules.test.ts 跟著改。查證紀錄：side-session-notes/POWER-BANK-RESEARCH-2026-12-08.md

export const CHECKED = "2026-12-08";

export interface Src {
  zh: string;
  ja: string;
  url: string;
  /** 官方頁上的發布日期；沒標日期的官網頁留空 */
  published?: string;
}

export const SRC = {
  mlit: { zh: "日本國土交通省：行動電源機內攜帶新規定（新聞稿）", ja: "国土交通省：モバイルバッテリーの機内持込みの新たなルールについて", url: "https://www.mlit.go.jp/report/press/kouku10_hh_000310.html", published: "2026-04-14" },
  mlitNotice: { zh: "日本國土交通省：旅客通知（別紙１，含備用電池數量表）", ja: "国土交通省：【旅客の皆様へ】モバイルバッテリーの持込みについて（別紙１）", url: "https://www.mlit.go.jp/report/press/content/001995959.pdf", published: "2026-04-14" },
  caa2026: { zh: "台灣民航局：4 月 8 日起，旅客搭機限帶 2 個行動電源（新聞稿）", ja: "台湾民用航空局：4月8日から、モバイルバッテリーは2個まで（プレスリリース）", url: "https://www.caa.gov.tw/NewsPublish-Content.aspx?a=381&nid=2547&lang=1", published: "2026-04-02" },
  caa2023: { zh: "台灣民航局：行動電源應攜帶上飛機並做好保護，切勿託運（新聞稿）", ja: "台湾民用航空局：モバイルバッテリーは機内持込みのみ（預け入れ不可）（プレスリリース）", url: "https://www.caa.gov.tw/NewsPublish-Content.aspx?lang=1&nid=2176&a=381&ssd=2022%2F02%2F01&sed=2023%2F02%2F01&ngid=1", published: "2023-01-11" },
  cal: { zh: "中華航空：危險品須知（攜帶鋰電池規定）", ja: "チャイナエアライン：危険品（リチウム電池の持込み規定）", url: "https://www.china-airlines.com/tw/zh/prepare-for-the-fly/information/baggage/dangerous-goods?tab=LithiumBatteries" },
  calCabin: { zh: "中華航空：搭機安全須知（機上電子用品）", ja: "チャイナエアライン：機内の安全（電子機器の使用）", url: "https://www.china-airlines.com/tw/zh/prepare-for-the-fly/information/inflight-safety-and-health-care/inflight-safety-care" },
  eva: { zh: "長榮航空：限制及禁止攜帶物品", ja: "エバー航空：持込み制限・禁止品", url: "https://www.evaair.com/zh-tw/fly-prepare/baggage/additional-baggage-information/restrictions/" },
  evaNews: { zh: "長榮航空：隨身行李行動電源攜帶新規範", ja: "エバー航空：モバイルバッテリー持込みの新規定", url: "https://www.evaair.com/zh-tw/about-eva-air/news/travel-news/2026-03-30-the-new-specifications-for-carrying-power-banks-in-carry-on-baggage.html", published: "2026-03-30" },
  starlux: { zh: "星宇航空：受管制及禁止攜帶物品（電子設備和鋰電池）", ja: "スターラックス航空：電子機器・リチウム電池の持込み規定", url: "https://www.starlux-airlines.com/zh-TW/check-in-fly/baggage-information/general/restrictions-and-prohibited-items/lithium-batteries" },
  tigerair: { zh: "台灣虎航：搭機須知（手提及託運行李）", ja: "タイガーエア台湾：手荷物のご案内", url: "https://www.tigerairtw.com/zh-tw/welcome-on-board/baggage" },
  peach: { zh: "樂桃航空：機內行動電源規則修訂（2026 年 4 月 24 日起）", ja: "ピーチ：機内におけるモバイルバッテリーの取り扱いルール改定", url: "https://www.flypeach.com/news/20260414", published: "2026-04-14" },
  jal: { zh: "日本航空：行動電源機內攜帶數量與充電規則變更", ja: "JAL：モバイルバッテリーの機内持ち込み個数および充電に関するルール変更", url: "https://www.jal.co.jp/jp/ja/info/2026/other/260330/", published: "2026-04-14" },
  ana: { zh: "全日空：行動電源取扱變更（2026 年 4 月 24 日起）", ja: "ANA：モバイルバッテリーの取り扱い変更について", url: "https://www.ana.co.jp/ja/jp/special-notice/001379.html", published: "2026-04-14" },
} satisfies Record<string, Src>;

/** 規定的數字（官方頁原文）。改規定只改這裡 */
export const LIMITS = {
  /** 100 Wh 以下：一般可隨身帶（含 100） */
  freeWh: 100,
  /** 160 Wh 以下才可能帶；超過一律不能帶 */
  maxWh: 160,
  /** 台灣民航局 2026-04-08 起、日本國交省 2026-04-24 起：每人行動電源 2 顆 */
  perPerson: 2,
  /** 沒寫電壓時的估算值（官方範例都用 3.7 V） */
  defaultV: 3.7,
} as const;

/** mAh × V ÷ 1000 ＝ Wh（日本國交省、長榮、星宇官網同一條公式） */
export const whFromMah = (mAh: number, volt: number) => (mAh * volt) / 1000;

/** 顯示用：最多 1 位小數，整數不帶 .0；進位到千分位前先收斂浮點誤差 */
export const fmtWh = (wh: number) => {
  const r = Math.round(wh * 10) / 10;
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
};

export type WhClass = "ok" | "ask" | "banned";
/** 100 Wh 以下 ok；100 超～160 以下 ask（要看航空公司）；160 超 banned。判斷前先收斂到 1/1000 避免浮點誤差（27000×3.7÷1000＝99.9 要算 ok、100.0 也 ok） */
export function classify(wh: number): WhClass {
  const w = Math.round(wh * 1000) / 1000;
  if (w <= LIMITS.freeWh) return "ok";
  if (w <= LIMITS.maxWh) return "ask";
  return "banned";
}

export type Level = "ok" | "ask" | "over" | "banned";
export interface Finding {
  id: string;
  level: Level;
  zh: string;
  ja: string;
}

export interface PbInput {
  wh: number;
  qty: number;
}

export function checkPowerBank(i: PbInput): Finding[] {
  if (!(i.wh > 0)) return [];
  const out: Finding[] = [];
  const c = classify(i.wh);
  const w = fmtWh(i.wh);
  if (c === "ok")
    out.push({
      id: "wh",
      level: "ok",
      zh: `${w} Wh，在 100 Wh 以下：可以隨身帶上飛機，不用事先申請。只能放手提行李，不能託運。`,
      ja: `${w} Wh は100Wh以下です。機内に持ち込めます。預け入れ（受託手荷物）はできません。`,
    });
  else if (c === "ask")
    out.push({
      id: "wh",
      level: "ask",
      zh: `${w} Wh，介於 100 與 160 Wh：日本國交省寫 160 Wh 以下可以帶，台灣民航局 2023 年的說明是須經航空公司同意；實際上中華航空、星宇官網直接寫「禁止攜帶上機」。出發前先問你搭的航空公司。`,
      ja: `${w} Wh は100Whを超え160Wh以下です。国土交通省は160Wh以下なら持込み可としていますが、台湾の民用航空局は2023年の発表で航空会社の同意が必要としており、チャイナエアラインとスターラックス航空は公式サイトで「持込み不可」としています。搭乗する航空会社に事前に確認してください。`,
    });
  else
    out.push({
      id: "wh",
      level: "banned",
      zh: `${w} Wh，超過 160 Wh：日本、台灣的規定與各航空公司都不能帶上飛機（手提、託運都不行）。`,
      ja: `${w} Wh は160Whを超えています。機内持込みも預け入れもできません。`,
    });
  if (i.qty > LIMITS.perPerson)
    out.push({
      id: "qty",
      level: "over",
      zh: `每人最多 ${LIMITS.perPerson} 顆（台灣民航局 2026-04-08 起、日本國交省 2026-04-24 起）。你要帶 ${i.qty} 顆，要少帶 ${i.qty - LIMITS.perPerson} 顆。`,
      ja: `1人${LIMITS.perPerson}個までです（台湾：2026年4月8日から、日本：2026年4月24日から）。${i.qty}個は上限を超えているため、${i.qty - LIMITS.perPerson}個減らしてください。`,
    });
  return out;
}

export const worstLevel = (fs: Finding[]): Level => {
  const order: Level[] = ["ok", "ask", "over", "banned"];
  return fs.reduce<Level>((w, f) => (order.indexOf(f.level) > order.indexOf(w) ? f.level : w), "ok");
};

// ── 各航空公司（官網原文，2026-12-08 讀）─────────────────────────────

export type Verdict = "ok" | "no" | "ask";
export interface Airline {
  id: string;
  zh: string;
  ja: string;
  /** 行動電源可帶的容量上限（Wh）：100＝官網寫超過 100 Wh 不能帶；160＝跟政府一樣 160 Wh 以下；null＝官網文字沒寫（長榮行動電源、台灣虎航容量表是圖片） */
  maxWh: 100 | 160 | null;
  /** 機上使用與充電（官網原文大意） */
  useZh: string;
  useJa: string;
  /** 數量／其他官網寫到的重點（沒有就留空） */
  noteZh?: string;
  noteJa?: string;
  src: keyof typeof SRC;
  /** 補充來源（機上規定在另一頁的航空公司） */
  src2?: keyof typeof SRC;
}

export const AIRLINES: Airline[] = [
  {
    id: "cal",
    zh: "中華航空",
    ja: "チャイナエアライン",
    maxWh: 100,
    useZh: "全程禁止使用與充電，座椅插座也不能拿來幫行動電源充電（座椅插座可以充手機）",
    useJa: "機内では使用も充電も全面禁止。座席のコンセントで充電できるのはスマホなどで、モバイルバッテリー本体の充電は不可",
    noteZh: "官方表格：行動電源 100 Wh 以下每人 2 個；101～160 Wh 與 160 Wh 以上都列為「禁止攜帶上機」。",
    noteJa: "公式の表：100Wh以下は1人2個まで。101〜160Whも160Wh超も「持込み不可」。",
    src: "cal",
    src2: "calCabin",
  },
  {
    id: "eva",
    zh: "長榮航空",
    ja: "エバー航空",
    maxWh: null,
    useZh: "進入航空器後禁止使用及充電（官網原文）",
    useJa: "搭乗後は使用・充電とも禁止（公式サイトより）",
    noteZh: "2026-03-31 起每人最多 2 個行動電源；超過 160 Wh 禁止；備用電池 100～160 Wh 須航空公司同意、最多 2 個。行動電源 100～160 Wh 官網沒單獨寫，請洽航空公司。沒標明規格的行動電源一律禁止。",
    noteJa: "2026年3月31日から1人2個まで。160Wh超は不可。予備電池の100〜160Whは航空会社の同意が必要で最大2個。モバイルバッテリーの100〜160Whについて公式サイトに個別の記載はなく、航空会社に確認が必要。仕様の表示がないものは持込み不可。",
    src: "eva",
    src2: "evaNews",
  },
  {
    id: "starlux",
    zh: "星宇航空",
    ja: "スターラックス航空",
    maxWh: 100,
    useZh: "航程中全程禁止使用及充電",
    useJa: "搭乗中は使用も充電も全面禁止",
    noteZh: "官方表格：行動電源 100 Wh 以下、每人 2 個；超過 100 Wh 禁止攜帶上機。",
    noteJa: "公式の表：100Wh以下で1人2個まで。100Whを超えるものは持込み不可。",
    src: "starlux",
  },
  {
    id: "tigerair",
    zh: "台灣虎航",
    ja: "タイガーエア台湾",
    maxWh: null,
    useZh: "所有台灣虎航（IT）航班都禁止使用行動電源",
    useJa: "全てのタイガーエア台湾（IT）便でモバイルバッテリーの使用は禁止",
    noteZh: "官網文字寫：不接受託運；沒標明規格或數值的行動電源禁止上機。容量與數量表在官網是圖片，這裡不引用數字，請看航空公司官網。",
    noteJa: "公式サイトの記載：預け入れ不可。仕様や数値の表示がないものは持込み不可。容量・個数の表は画像のため数字は引用していません。航空会社の公式サイトをご確認ください。",
    src: "tigerair",
  },
  {
    id: "peach",
    zh: "樂桃航空",
    ja: "ピーチ",
    maxWh: 160,
    useZh: "機內不能用行動電源幫手機等充電，也不能從座椅 USB 幫行動電源充電（2026-04-24 起）",
    useJa: "機内でモバイルバッテリーからスマホ等への充電、座席のUSBからモバイルバッテリーへの充電はできません（2026年4月24日搭乗分から）",
    noteZh: "160 Wh 以下最多 2 個。",
    noteJa: "160Wh以下のモバイルバッテリーを最大2個まで。",
    src: "peach",
  },
  {
    id: "jal",
    zh: "日本航空 JAL",
    ja: "日本航空（JAL）",
    maxWh: 160,
    useZh: "機內不能幫行動電源充電，也不能用行動電源幫其他電子機器充電（2026-04-24 起）",
    useJa: "機内でモバイルバッテリーへの充電も、モバイルバッテリーから他の機器への充電もしないこと（2026年4月24日から）",
    noteZh: "每人 2 個（160 Wh 以下）。JAL 公告註記：因 IATA 規定變更，2027 年 1 月以後可能限制為 100 Wh。",
    noteJa: "1人2個まで（160Wh以下）。JALの案内に「IATAの規定変更により、2027年1月以降は100Whに制限される可能性があります」との注記があります。",
    src: "jal",
  },
  {
    id: "ana",
    zh: "全日空 ANA",
    ja: "全日空（ANA）",
    maxWh: 160,
    useZh: "機內電源對行動電源充電禁止；用行動電源幫其他機器充電，官網寫「請避免」（お控えください）",
    useJa: "機内の電源からモバイルバッテリーへの充電は禁止。モバイルバッテリーから電子機器への充電は「お控えください」",
    noteZh: "每人 2 個、160 Wh 以下，不能託運。",
    noteJa: "1人2個まで・160Wh以下、預け入れ不可。",
    src: "ana",
  },
];

/** 這個 Wh 在這家航空公司：ok 可以、no 不行、ask 官網沒寫清楚要問 */
export function airlineVerdict(a: Airline, wh: number): Verdict {
  const c = classify(wh);
  if (c === "banned") return "no";
  if (c === "ok") return "ok";
  if (a.maxWh === 100) return "no";
  if (a.maxWh === 160) return "ok";
  return "ask";
}

// ── 常見情境速查（只寫查得到官方依據的）─────────────────────────────

export interface Quick {
  id: string;
  level: "ok" | "ask" | "banned";
  zh: string;
  ja: string;
  ansZh: string;
  ansJa: string;
  src: keyof typeof SRC;
}

export const QUICK: Quick[] = [
  {
    id: "mah20000",
    level: "ok",
    zh: "20000 mAh（3.7 V）",
    ja: "20000mAh（3.7V）",
    ansZh: "20000 ÷ 1000 × 3.7 ＝ 74 Wh，在 100 Wh 以下，可以隨身帶（長榮官網的範例就是這個算法）。",
    ansJa: "20000÷1000×3.7＝74Wh。100Wh以下なので機内に持ち込めます（エバー航空の公式サイトの計算例と同じ）。",
    src: "eva",
  },
  {
    id: "mah27000",
    level: "ok",
    zh: "27000 mAh（3.7 V）",
    ja: "27000mAh（3.7V）",
    ansZh: "27000 ÷ 1000 × 3.7 ＝ 99.9 Wh，剛好在 100 Wh 以下（日本國交省旅客通知的範例）。再大一點就過線。",
    ansJa: "27000÷1000×3.7＝99.9Wh。100Wh以下ぎりぎりです（国土交通省の旅客向け通知の例）。これより大きいと100Whを超えます。",
    src: "mlitNotice",
  },
  {
    id: "mah10000",
    level: "ok",
    zh: "10000 mAh（3.7 V）",
    ja: "10000mAh（3.7V）",
    ansZh: "10000 ÷ 1000 × 3.7 ＝ 37 Wh（星宇官網的範例）。每人最多 2 顆。",
    ansJa: "10000÷1000×3.7＝37Wh（スターラックス航空の公式サイトの例）。1人2個までです。",
    src: "starlux",
  },
  {
    id: "checked",
    level: "banned",
    zh: "放進託運行李",
    ja: "預け入れ荷物に入れる",
    ansZh: "不行。行動電源一律只能手提上機（台灣民航局、日本國交省都這樣寫）；日本國交省還提醒，被拒絕的行動電源有些情況連宅配貨運也不能寄。",
    ansJa: "不可です。モバイルバッテリーは機内持込みのみ（台湾の民用航空局、日本の国土交通省とも同じ）。国土交通省は、持込めなかったものは宅配便などの貨物でも航空輸送できない場合があるとも案内しています。",
    src: "mlitNotice",
  },
  {
    id: "overhead",
    level: "ask",
    zh: "放在座位上方的行李櫃",
    ja: "座席上の収納棚に入れる",
    ansZh: "日本國交省寫「不要放收納棚」，放座椅口袋等看得到的地方；華航、長榮、星宇官網也建議避免放行李櫃。",
    ansJa: "国土交通省は「収納棚に収納せず、座席ポケットなどお手元に保管」としています。チャイナエアライン・エバー航空・スターラックス航空も収納棚を避けるよう案内しています。",
    src: "mlitNotice",
  },
  {
    id: "spare",
    level: "ask",
    zh: "相機備用電池",
    ja: "カメラの予備バッテリー",
    ansZh: "日本國交省把它算「備用電池」，跟行動電源分開算：100 Wh 以下沒有個數限制；100～160 Wh 的備用電池跟行動電源合計——帶 2 顆 100 Wh 以下的行動電源可再帶 2 個、各帶 1 顆大小的可再帶 1 個、帶 2 顆 100～160 Wh 的行動電源就不能再帶。航空公司可能更嚴（例：華航、長榮官網寫 20 個）。",
    ansJa: "国土交通省は「予備の電池」としてモバイルバッテリーとは別に数えます。100Wh以下は個数制限なし。100Wh超〜160Wh以下はモバイルバッテリーとの組合せで決まります：100Wh以下を2個持つなら2個まで、100Wh以下と100Wh超を1個ずつなら1個まで、100Wh超を2個持つなら不可。航空会社によっては基準がより厳しい場合があります（例：チャイナエアライン、エバー航空は20個）。",
    src: "mlitNotice",
  },
  {
    id: "phone",
    level: "ok",
    zh: "手機、筆電本身的電池",
    ja: "スマホ・ノートPC内蔵の電池",
    ansZh: "不算行動電源：日本國交省定義的行動電源是「內建鋰電池、用來幫其他電子機器充電」的東西。裝在機器裡的電池，華航表格列 100 Wh 以下不用航空公司同意（每人 15 個）。",
    ansJa: "モバイルバッテリーには当たりません。国土交通省の定義は「リチウムイオン電池を内蔵し、他の電子機器を充電することを目的とするもの」です。機器に装着された電池は、チャイナエアラインの表では100Wh以下なら航空会社の同意は不要（1人15個まで）。",
    src: "mlitNotice",
  },
  {
    id: "earbuds",
    level: "ask",
    zh: "藍牙耳機的充電盒",
    ja: "ワイヤレスイヤホンの充電ケース",
    ansZh: "長榮官網寫它內含鋰電池、有行動電源功能，要手提隨身帶、不能託運；華航官網同樣列為不能託運。",
    ansJa: "エバー航空の公式サイトは、充電ケースにリチウム電池が入っておりモバイルバッテリーの機能があるため、手荷物として持ち込むよう案内しています。チャイナエアラインも預け入れ不可としています。",
    src: "eva",
  },
  {
    id: "nolabel",
    level: "banned",
    zh: "沒標 Wh、mAh、電壓的行動電源",
    ja: "Wh・mAh・電圧の表示がないモバイルバッテリー",
    ansZh: "長榮官網寫「行動電源若無明確標示規格或數值則一律禁止攜帶」，台灣虎航官網也寫禁止上機。",
    ansJa: "エバー航空は「仕様や数値の表示がないモバイルバッテリーは一律持込み不可」、タイガーエア台湾も持込み不可としています。",
    src: "eva",
  },
  {
    id: "seat",
    level: "ok",
    zh: "用座椅 USB 幫手機充電",
    ja: "座席のUSBでスマホを充電する",
    ansZh: "可以：日本國交省寫「電子機器的充電請用機內備好的電源」，華航也說座椅插座可用於個人電子用品。但不能拿座椅插座幫行動電源充電。",
    ansJa: "可能です。国土交通省は「電子機器の充電は機内備え付けの電源から」としています。ただしその電源でモバイルバッテリーを充電することは禁止です。",
    src: "mlitNotice",
  },
];
