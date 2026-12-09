// 日本城市間交通時間（2026-12-08，新工具挑題第 4 名「台灣旅客常走的城市對」）。頁面 /tools/japan-intercity。
//
// 資料規則（挑題報告原話「票價不確定就不寫」）：
// - 時間一律寫「約」，數字＝官方時刻・運賃檢索或官方時刻表上「10～12 點出發」那幾班的實際分鐘數（min～max），
//   沒有自己估、沒有抄比價網站。查詢日 2026-12-08，搭乘日 2026-12-11（週五、通常期）
// - 票價只寫官方系統或官網上看到的數字；新幹線、JR 特急寫「普通車指定席」（通常期），淡季少 200、旺季多 200～400 日圓
//   （同一個檢索 12/9、12/26、12/30 實測，見 SEASON_NOTE）。查不到官方數字的欄位不給，頁面寫「請看官方」
// - 班次寫「10～12 點有幾班」換算的白話（每小時幾班）；官方只寫一天幾往返的就照寫
// - 不做 JR Pass 值不值得、不寫高速巴士（巴士公司官網沒查到時間票價）
// 查證紀錄（每一筆怎麼查、查不到什麼）：side-session-notes 的 japan-intercity-research-2026-12-08.md
// 更新：重查一次後改 CHECKED 與各 option 的數字；JR 時刻表 2027 年 3 月改點後要重查。

export const CHECKED = "2026-12-08";

export interface Src {
  label: string;
  url: string;
}

/** 官方來源（全部是鐵路公司自己的網站或它們的官方檢索） */
export const SRC = {
  mydia: { label: "JR 西日本「マイ・ダイヤ」時刻・運賃檢索", url: "https://www.jr-odekake.net/railroad/mydia/" },
  jreast: { label: "JR 東日本 時刻表（東京站）", url: "https://timetables.jreast.co.jp/timetable/list1039.html" },
  jrhokkaido: { label: "JR 北海道 時刻・運賃檢索", url: "https://jrhokkaidonorikae.com/" },
  fujikaiyu: { label: "富士急行：特急「富士回遊」", url: "https://www.fujikyu-railway.jp/fujikaiyuu/" },
  kintetsu: { label: "近鐵：前往主要觀光地區的所需時間", url: "https://www.kintetsu.co.jp/foreign/chinese-han/access/major_sightseeing_spots.html" },
  odakyu: { label: "小田急：浪漫特快 時刻與特急費", url: "https://odakyu-global.com/passes/romancecar/" },
  odakyuFare: { label: "小田急：浪漫特快 料金表", url: "https://www.odakyu.jp/romancecar/charges/" },
  yufuin: { label: "JR 九州：特急ゆふいんの森", url: "https://www.jrkyushu.co.jp/english/train/yufuin_no_mori.html" },
  relayKamome: { label: "JR 九州：特急リレーかもめ", url: "https://www.jrkyushu.co.jp/english/train/relay_kamome.html" },
  baggage: { label: "JR 西日本：新幹線的特大行李", url: "https://www.jr-odekake.net/railroad/service/baggage/" },
} as const satisfies Record<string, Src>;

export type AreaId = "east" | "kansai" | "kyushu" | "hokkaido";
export const AREAS: { id: AreaId; label: string; hint: string }[] = [
  { id: "east", label: "東京・中部", hint: "東京出發的新幹線、富士山與箱根、名古屋到高山" },
  { id: "kansai", label: "關西", hint: "大阪、京都、神戶、奈良互相移動，延伸到廣島" },
  { id: "kyushu", label: "九州", hint: "博多出發：熊本、長崎、由布院、鹿兒島、廣島" },
  { id: "hokkaido", label: "北海道", hint: "札幌出發：小樽、旭川、函館" },
];

/** 交通種類（排序、篩選以後可能用到；畫面上不另外標，名稱裡已經寫了） */
export type Kind = "shinkansen" | "limited" | "rapid" | "private";

export interface Option {
  /** 搭什麼（例：東海道新幹線「のぞみ」） */
  name: string;
  kind: Kind;
  /** 起訖站跟城市名不同時寫（例：大阪難波 → 近鐵奈良） */
  stations?: string;
  /** 分鐘：官方查到的最短～最長（同一種車） */
  min: number;
  max: number;
  /** 班次白話（收起來那一列也會顯示，要短；基準是平日白天）；官方查不到就不給 */
  freq?: string;
  /** 班次的補充（只在點開後顯示），例如「另有停站多一些的ひかり」 */
  more?: string;
  /** 票價（日圓，大人單程）＋是哪一種票；官方查不到就不給 */
  fare?: { yen: number; what: string };
  src: Src[];
  checkedAt: string;
}

export interface Route {
  id: string;
  area: AreaId;
  from: string;
  to: string;
  /** 一句白話結論（卡片第一行） */
  answer: string;
  /** 第一個是主要走法，圖上的長條用它 */
  options: Option[];
  /** 容易搞錯的地方（一句，有官方根據的才寫） */
  tip?: string;
}

const opt = (o: Omit<Option, "checkedAt">): Option => ({ ...o, checkedAt: CHECKED });
const RESERVED = "普通車指定席";

export const ROUTES: Route[] = [
  // ── 東京・中部 ──
  {
    id: "tokyo-shin-osaka",
    area: "east",
    from: "東京",
    to: "新大阪",
    answer: "新幹線のぞみ約 2 小時 30 分，白天每小時約 8 班，不用特別配合班次。",
    options: [opt({ name: "東海道新幹線「のぞみ」", kind: "shinkansen", min: 147, max: 150, freq: "每小時約 8 班", fare: { yen: 14720, what: `${RESERVED}（自由席 13,870）` }, src: [SRC.mydia] })],
    tip: "新幹線停「新大阪」不是「大阪（梅田）」：新大阪到大阪再坐 JR 約 4 分鐘。",
  },
  {
    id: "tokyo-kyoto",
    area: "east",
    from: "東京",
    to: "京都",
    answer: "新幹線のぞみ約 2 小時 15 分，跟去大阪是同一班車、早 15 分鐘下車。",
    options: [opt({ name: "東海道新幹線「のぞみ」", kind: "shinkansen", min: 131, max: 135, freq: "每小時約 8 班", fare: { yen: 14170, what: RESERVED }, src: [SRC.mydia] })],
  },
  {
    id: "tokyo-nagoya",
    area: "east",
    from: "東京",
    to: "名古屋",
    answer: "新幹線のぞみ約 1 小時 40 分，白天每小時約 8 班。",
    options: [opt({ name: "東海道新幹線「のぞみ」", kind: "shinkansen", min: 95, max: 101, freq: "每小時約 8 班", more: "另有停站多一些的「ひかり」", fare: { yen: 11300, what: RESERVED }, src: [SRC.mydia] })],
  },
  {
    id: "tokyo-sendai",
    area: "east",
    from: "東京",
    to: "仙台",
    answer: "東北新幹線はやぶさ約 1 小時 30 分；やまびこ停站多，要 2 小時上下。",
    options: [opt({ name: "東北新幹線「はやぶさ」", kind: "shinkansen", min: 90, max: 96, freq: "每小時約 3～4 班", more: "另有停站多一些的「やまびこ」", fare: { yen: 11630, what: RESERVED }, src: [SRC.jreast, SRC.jrhokkaido] })],
    tip: "官方檢索的はやぶさ只列指定席票價、沒有自由席，上車前先劃位。",
  },
  {
    id: "tokyo-karuizawa",
    area: "east",
    from: "東京",
    to: "輕井澤",
    answer: "北陸新幹線約 1 小時 5 分～1 小時 15 分，當天來回很輕鬆。",
    options: [opt({ name: "北陸新幹線「あさま」「はくたか」", kind: "shinkansen", min: 63, max: 72, freq: "每小時約 2 班", fare: { yen: 6130, what: RESERVED }, src: [SRC.jreast, SRC.mydia] })],
  },
  {
    id: "tokyo-kanazawa",
    area: "east",
    from: "東京",
    to: "金澤",
    answer: "北陸新幹線かがやき約 2 小時 30 分；每站停的はくたか要 3 小時左右。",
    options: [opt({ name: "北陸新幹線「かがやき」", kind: "shinkansen", min: 147, max: 154, freq: "每小時約 1～2 班", more: "另有停站多一些的「はくたか」", fare: { yen: 14600, what: RESERVED }, src: [SRC.jreast, SRC.mydia] })],
    tip: "かがやき全車指定席，沒有自由席。",
  },
  {
    id: "shinjuku-kawaguchiko",
    area: "east",
    from: "新宿",
    to: "河口湖",
    answer: "特急富士回遊不用換車，約 2 小時；一天只有 4 往返，先查好時間。",
    options: [opt({ name: "JR・富士急 特急「富士回遊」", kind: "limited", min: 114, max: 118, freq: "每天 4 往返", more: "有些日子加開 1 往返", fare: { yen: 4200, what: "車票 2,580＋特急券 1,620" }, src: [SRC.fujikaiyu] })],
    tip: "新宿到大月這段是跟特急「かいじ」或「あずさ」連結在一起開（富士急官網）。",
  },
  {
    id: "shinjuku-hakone",
    area: "east",
    from: "新宿",
    to: "箱根湯本",
    answer: "小田急浪漫特快約 1 小時 25 分～1 小時 35 分，全車對號座。",
    options: [
      opt({
        name: "小田急「浪漫特快（ロマンスカー）」",
        kind: "private",
        min: 84,
        max: 97,
        freq: "每小時約 1～2 班",
        fare: { yen: 2470, what: "車票 1,270＋特急費 1,200" },
        src: [SRC.odakyu, SRC.odakyuFare],
      }),
    ],
    tip: "官網寫「約 80 分」，平日白天時刻表上多是 1 小時 25 分～1 小時 35 分。除了車票還要買特急費，全車對號座。",
  },
  {
    id: "nagoya-takayama",
    area: "east",
    from: "名古屋",
    to: "高山",
    answer: "特急ひだ約 2 小時 25 分，白天大約 1 小時 1 班。",
    options: [opt({ name: "JR 特急「ひだ」", kind: "limited", min: 144, max: 151, freq: "約每小時 1 班", fare: { yen: 6140, what: RESERVED }, src: [SRC.mydia] })],
  },
  // ── 關西 ──
  {
    id: "osaka-kyoto",
    area: "kansai",
    from: "大阪（梅田）",
    to: "京都",
    answer: "JR 新快速約 30 分、580 日圓，每 15 分鐘一班，刷 IC 卡直接上車。",
    options: [opt({ name: "JR「新快速」", kind: "rapid", min: 29, max: 29, freq: "約每 15 分鐘 1 班", fare: { yen: 580, what: "車票（不用另買特急券）" }, src: [SRC.mydia] })],
    tip: "從大阪站轉新幹線（新大阪→京都）全程也要 26～30 分，票價卻是 3,080 日圓，坐新快速就好。",
  },
  {
    id: "osaka-kobe",
    area: "kansai",
    from: "大阪（梅田）",
    to: "神戶（三宮）",
    answer: "JR 新快速約 20 分、420 日圓，每 15 分鐘一班。",
    options: [opt({ name: "JR「新快速」", kind: "rapid", stations: "大阪 → 三ノ宮", min: 21, max: 21, freq: "約每 15 分鐘 1 班", fare: { yen: 420, what: "車票" }, src: [SRC.mydia] })],
  },
  {
    id: "osaka-nara",
    area: "kansai",
    from: "大阪（難波）",
    to: "奈良",
    answer: "住難波坐近鐵約 35 分；住梅田坐 JR 大和路快速約 50 分。",
    options: [
      opt({ name: "近鐵 快速急行・急行", kind: "private", stations: "大阪難波 → 近鐵奈良", min: 35, max: 35, fare: { yen: 680, what: "車票" }, src: [SRC.kintetsu] }),
      opt({ name: "JR「大和路快速」", kind: "rapid", stations: "大阪 → 奈良", min: 50, max: 50, freq: "約每 15 分鐘 1 班", fare: { yen: 840, what: "車票（不坐加價座位）" }, src: [SRC.mydia] }),
    ],
    tip: "「近鐵奈良」跟「JR 奈良」是兩個不同的車站。",
  },
  {
    id: "kyoto-nara",
    area: "kansai",
    from: "京都",
    to: "奈良",
    answer: "近鐵特急約 35 分；JR みやこ路快速約 47 分、比較便宜。",
    options: [
      opt({ name: "近鐵 特急", kind: "private", stations: "京都 → 近鐵奈良", min: 35, max: 35, fare: { yen: 1270, what: "車票 760＋特急券 510" }, src: [SRC.kintetsu] }),
      opt({ name: "JR「みやこ路快速」", kind: "rapid", stations: "京都 → 奈良", min: 47, max: 47, freq: "約每 30 分鐘 1 班", fare: { yen: 720, what: "車票（不坐加價座位）" }, src: [SRC.mydia] }),
    ],
  },
  {
    id: "shin-osaka-hiroshima",
    area: "kansai",
    from: "新大阪",
    to: "廣島",
    answer: "山陽新幹線のぞみ約 1 小時 20 分～1 小時 30 分，白天每小時約 4～5 班。",
    options: [opt({ name: "山陽新幹線「のぞみ」", kind: "shinkansen", min: 81, max: 87, freq: "每小時約 4～5 班", more: "班數含「さくら」", fare: { yen: 10950, what: RESERVED }, src: [SRC.mydia] })],
  },
  // ── 九州 ──
  {
    id: "hakata-kumamoto",
    area: "kyushu",
    from: "博多",
    to: "熊本",
    answer: "九州新幹線約 35 分（みずほ 32 分、さくら 38 分）。",
    options: [opt({ name: "九州新幹線「みずほ」「さくら」", kind: "shinkansen", min: 32, max: 38, freq: "連つばめ每小時約 2～3 班", more: "「つばめ」每站都停、比較慢；長條上的時間是「みずほ」「さくら」", fare: { yen: 5840, what: `${RESERVED}（自由席 5,310）` }, src: [SRC.mydia] })],
  },
  {
    id: "hakata-nagasaki",
    area: "kyushu",
    from: "博多",
    to: "長崎",
    answer: "約 1 小時 25 分～1 小時 35 分，中間要在武雄溫泉換一次車。",
    options: [opt({ name: "特急「リレーかもめ」＋西九州新幹線「かもめ」", kind: "shinkansen", min: 85, max: 96, freq: "約每小時 1 班", fare: { yen: 6490, what: `${RESERVED}（自由席 5,960）` }, src: [SRC.mydia, SRC.relayKamome] })],
    tip: "沒有直達車：博多坐リレーかもめ到武雄溫泉，換西九州新幹線到長崎。",
  },
  {
    id: "hakata-yufuin",
    area: "kyushu",
    from: "博多",
    to: "由布院",
    answer: "特急ゆふいんの森約 2 小時 15 分，一天只有 3 班；JR 九州說最近很熱門。",
    options: [opt({ name: "JR 九州 特急「ゆふいんの森」", kind: "limited", min: 134, max: 136, freq: "每天 3 往返", more: "3 班都停由布院：2 往返到由布院為止、1 往返經由布院續開到別府", fare: { yen: 6130, what: RESERVED }, src: [SRC.mydia, SRC.yufuin] })],
  },
  {
    id: "hakata-hiroshima",
    area: "kyushu",
    from: "博多",
    to: "廣島",
    answer: "山陽新幹線約 1 小時 5 分，比很多人想的近。",
    options: [opt({ name: "山陽新幹線「のぞみ」「みずほ」「さくら」", kind: "shinkansen", min: 62, max: 69, freq: "每小時約 4 班", fare: { yen: 9630, what: `${RESERVED}（のぞみ）` }, src: [SRC.mydia] })],
  },
  {
    id: "hakata-kagoshima",
    area: "kyushu",
    from: "博多",
    to: "鹿兒島中央",
    answer: "九州新幹線みずほ約 1 小時 25 分，さくら約 1 小時 35 分～1 小時 40 分。",
    options: [opt({ name: "九州新幹線「みずほ」「さくら」", kind: "shinkansen", min: 83, max: 101, freq: "每小時約 1～2 班", fare: { yen: 11950, what: RESERVED }, src: [SRC.mydia] })],
  },
  // ── 北海道 ──
  {
    id: "sapporo-otaru",
    area: "hokkaido",
    from: "札幌",
    to: "小樽",
    answer: "快速エアポート約 35～40 分、800 日圓，每 30 分鐘一班；普通車約 46 分。",
    options: [opt({ name: "JR 快速「エアポート」", kind: "rapid", min: 35, max: 41, freq: "約每 30 分鐘 1 班", more: "另有普通車", fare: { yen: 800, what: "車票（自由席；坐指定席另加 1,000）" }, src: [SRC.jrhokkaido] })],
  },
  {
    id: "sapporo-asahikawa",
    area: "hokkaido",
    from: "札幌",
    to: "旭川",
    answer: "特急ライラック・カムイ約 1 小時 25 分，每小時 1 班。",
    options: [opt({ name: "JR 特急「ライラック」「カムイ」", kind: "limited", min: 85, max: 85, freq: "每小時 1 班", fare: { yen: 5440, what: RESERVED }, src: [SRC.jrhokkaido] })],
  },
  {
    id: "sapporo-hakodate",
    area: "hokkaido",
    from: "札幌",
    to: "函館",
    answer: "特急北斗約 3 小時 45 分～4 小時，比台北到高雄的高鐵久很多。",
    options: [opt({ name: "JR 特急「北斗」", kind: "limited", min: 224, max: 239, freq: "約每 1～1.5 小時 1 班", fare: { yen: 9770, what: RESERVED }, src: [SRC.jrhokkaido] })],
  },
];

/** 季節差（同一個官方檢索實測：東京→新大阪 のぞみ 普通車指定席） */
export const SEASON_NOTE = "新幹線、JR 特急的指定席票價看「搭乘日」是淡季還是旺季，每一級差 200 日圓，不是機票那種越晚買越貴：東京→新大阪 12/9 是 14,520、12/11 是 14,720、12/26 是 14,920、12/30 是 15,120 日圓（JR 西日本官方檢索）。這頁寫的是 12/11 的價格。";

/** 圖上時間軸的最大值（分鐘）：札幌→函館最長 239 分 */
export const AXIS_MAX = 240;

export const fastest = (r: Route): number => Math.min(...r.options.map((o) => o.min));

/** 分鐘 → 「約 2 小時 30 分」「約 35 分」；範圍 → 「約 1 小時 25 分～1 小時 35 分」 */
export function hm(m: number): string {
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h === 0) return `${r} 分`;
  return r === 0 ? `${h} 小時` : `${h} 小時 ${r} 分`;
}
export function timeText(o: Pick<Option, "min" | "max">): string {
  return o.min === o.max ? `約 ${hm(o.min)}` : `約 ${hm(o.min)}～${hm(o.max)}`;
}
/** 列表上的短寫：同一個小時內寫「約 2 小時 27～30 分」，跨小時才寫完整範圍 */
export function timeShort(o: Pick<Option, "min" | "max">): string {
  if (o.min === o.max) return `約 ${hm(o.min)}`;
  const [h1, h2] = [Math.floor(o.min / 60), Math.floor(o.max / 60)];
  if (h1 === h2 && o.min % 60 !== 0) return h1 === 0 ? `約 ${o.min}～${o.max} 分` : `約 ${h1} 小時 ${o.min % 60}～${o.max % 60} 分`;
  return timeText(o);
}
export const yen = (n: number) => `${n.toLocaleString("en-US")} 日圓`;
