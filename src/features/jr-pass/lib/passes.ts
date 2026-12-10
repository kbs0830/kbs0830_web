// JR Pass 划算計算機（2026-12-09）：全國 JR Pass、地區周遊券的官方價格與涵蓋範圍，以及「のぞみ・みずほ利用券」價格。
//
// 資料規則（跟 /tools/japan-intercity 同一套）：
// - 每個數字都是在官方網站（JR 集團專用網站、JR 各社官網、JR 集團新聞稿 PDF）讀到的，附網址＋查證日；查不到的不寫
// - 價格一律「大人、普通車」：全國 JR Pass 用官網購買價（海外代理店 2026-10-01 起較貴，規則說明裡寫）；
//   JR 北海道用「事先購買」價（在北海道車站買多 1,000）；JR 九州官網只列一種價格（另有線上預約價，官網沒寫數字 → 不用）
// - JR 西日本各券頁尾寫「Displayed information (including prices) is current as of August 1, 2024」，2026-12-09 實際打開頁面價格仍是這些
// - 涵蓋範圍：只標「官方頁面或路線圖上看得到」的區段。JR 西日本地區券官方路線圖寫「Including NOZOMI and MIZUHO」；
//   JR 九州券寫「MIZUHO, SAKURA, TSUBAME」都可坐，但博多～小倉（山陽新幹線）不行
// - JR 東日本的三張外國旅客券（2026-12-10 用瀏覽器讀官網頁，官網對自動查詢回 403）：價格讀頁面文字、涵蓋範圍讀頁面的「使用區域」路線圖。
//   只算官方明確寫涵蓋的區段：東京廣域券北陸新幹線只到輕井澤・佐久平、東北新幹線只到那須鹽原（仙台、金澤不算）；
//   東日本券北陸新幹線只到上越妙高（金澤不算）；東日本・南北海道券路線圖寫「輕井澤・熱海・大月、旭川・富良野・美瑛在可利用區域外」
// 查證紀錄：side-session-notes 的 jr-pass-research-2026-12-09.md、jr-east-passes-research-2026-12-10.md

export const PASS_CHECKED = "2026-12-09";
/** JR 東日本三張券的查證日 */
export const EAST_CHECKED = "2026-12-10";

export interface PassSrc {
  label: string;
  url: string;
}

export const PASS_SRC = {
  jrpPrice: { label: "JAPAN RAIL PASS 官網：種類與價格", url: "https://japanrailpass.net/en/purchase/price/" },
  jrpNozomi: { label: "JAPAN RAIL PASS 官網：のぞみ・みずほ利用券", url: "https://japanrailpass.net/en/use/special-ticket/" },
  jrpNozomiTable: { label: "のぞみ・みずほ利用券 全區段價格表（PDF）", url: "https://japanrailpass.net/assets/pdf/special-ticket/en/price_for_all_sections_new.pdf" },
  jrpRoute: { label: "JAPAN RAIL PASS 官網：可搭乘的路線", url: "https://japanrailpass.net/en/about_jrp/route/" },
  press2023: { label: "JR 集團新聞稿 2023-07-26：JR Pass 價格改定日（PDF）", url: "https://jr-central.co.jp/news/release/_pdf/000042848.pdf" },
  press2026: { label: "JR 集團新聞稿 2026-04-09：JR Pass 價格改定（PDF）", url: "https://jr-central.co.jp/news/release/_pdf/000045499.pdf" },
  kyushu: { label: "JR 九州：JR KYUSHU RAIL PASS", url: "https://www.jrkyushu.co.jp/english/railpass/railpass.html" },
  kansaiWide: { label: "JR 西日本：Kansai WIDE Area Pass", url: "https://www.westjr.co.jp/travel-information/en/tickets-passes/jrwest-rail-pass/kansai_wide/" },
  kansaiHiroshima: { label: "JR 西日本：Kansai-Hiroshima Area Pass", url: "https://www.westjr.co.jp/travel-information/en/tickets-passes/jrwest-rail-pass/kansai_hiroshima/" },
  sanyoSanin: { label: "JR 西日本：Sanyo-San'in Area Pass", url: "https://www.westjr.co.jp/travel-information/en/tickets-passes/jrwest-rail-pass/sanyo_sanin/" },
  eastWide: { label: "JR 東日本：JR TOKYO Wide Pass（JR東京廣域周遊券）", url: "https://www.jreast.co.jp/zh-CHT/multi/pass/tokyowidepass.html" },
  eastPass: { label: "JR 東日本：JR EAST PASS（Tohoku area）（JR東日本鐵路周遊券）", url: "https://www.jreast.co.jp/zh-CHT/multi/pass/eastpass.html" },
  eastHokkaido: { label: "JR 東日本：JR EAST-SOUTH HOKKAIDO Rail Pass（JR東日本・南北海道鐵路周遊券）", url: "https://www.jreast.co.jp/zh-CHT/multi/pass/easthokkaido.html" },
  hokkaido: { label: "JR 北海道：Hokkaido Rail Pass 等", url: "https://www.jrhokkaido.co.jp/global/english/ticket/railpass/index.html" },
} as const satisfies Record<string, PassSrc>;

/** 計算機裡的區段 id（＝ /tools/japan-intercity 的路線 id，另加東京⇄博多） */
export type SegId =
  | "tokyo-shin-osaka"
  | "tokyo-kyoto"
  | "tokyo-nagoya"
  | "tokyo-hakata"
  | "tokyo-sendai"
  | "tokyo-karuizawa"
  | "tokyo-kanazawa"
  | "nagoya-takayama"
  | "osaka-kyoto"
  | "osaka-kobe"
  | "osaka-nara"
  | "kyoto-nara"
  | "shin-osaka-hiroshima"
  | "hakata-hiroshima"
  | "hakata-kumamoto"
  | "hakata-nagasaki"
  | "hakata-yufuin"
  | "hakata-kagoshima"
  | "sapporo-otaru"
  | "sapporo-asahikawa"
  | "sapporo-hakodate";

/** 全國 JR Pass（大人）：官網購買價。海外代理店價格另列（2026-10-01 起較貴） */
export const JRP = {
  ordinary: [
    { days: 7, yen: 50000 },
    { days: 14, yen: 80000 },
    { days: 21, yen: 100000 },
  ],
  green: [
    { days: 7, yen: 70000 },
    { days: 14, yen: 110000 },
    { days: 21, yen: 140000 },
  ],
  /** 海外 JR 指定代理店（2026-10-01 購買分起，2026-04-09 新聞稿） */
  agencyOrdinary: [
    { days: 7, yen: 53000 },
    { days: 14, yen: 84000 },
    { days: 21, yen: 105000 },
  ],
  agencyGreen: [
    { days: 7, yen: 74000 },
    { days: 14, yen: 116000 },
    { days: 21, yen: 147000 },
  ],
  /** 2023-10-01 漲價前（JR 指定販售店・代理店價格；2023-07-26 新聞稿「現行価格」欄） */
  before2023: [
    { days: 7, yen: 29650 },
    { days: 14, yen: 47250 },
    { days: 21, yen: 60450 },
  ],
} as const;

/**
 * 「【ジャパン・レール・パス専用】のぞみ・みずほ利用券」大人價格（日圓）：持全國 JR Pass 坐のぞみ、みずほ，每坐一次買一張。
 * 綠色車、指定席、自由席同價。出處：官網全區段價格表 PDF（2026-12-09 讀）。
 * 2023 年新聞稿的價格跟現在不同的：博多～熊本 2,530→2,890、博多～鹿兒島中央 4,500→5,150（現在以 PDF 為準）
 */
export const NOZOMI_TICKET: Partial<Record<SegId, number>> = {
  "tokyo-shin-osaka": 4960,
  "tokyo-kyoto": 4960,
  "tokyo-nagoya": 4180,
  "tokyo-hakata": 8140,
  "shin-osaka-hiroshima": 4170,
  "hakata-hiroshima": 3400,
  "hakata-kumamoto": 2890,
  "hakata-kagoshima": 5150,
};

export interface RegionalPass {
  id: string;
  /** 畫面上的名稱（中文說明＋官方英文名） */
  name: string;
  /** 長條圖下面用的短名 */
  short: string;
  company: string;
  /** 連續天數與大人價格 */
  prices: { days: number; yen: number }[];
  covers: SegId[];
  /** 涵蓋範圍的白話（規則說明用） */
  coverNote: string;
  src: PassSrc;
}

const KANSAI: SegId[] = ["osaka-kyoto", "osaka-kobe", "osaka-nara", "kyoto-nara"];

export const REGIONAL_PASSES: RegionalPass[] = [
  {
    id: "kyushu-all",
    name: "JR 九州周遊券・全九州（All Kyushu）",
    short: "全九州券",
    company: "JR 九州",
    prices: [
      { days: 3, yen: 22000 },
      { days: 5, yen: 24000 },
      { days: 7, yen: 26000 },
    ],
    covers: ["hakata-kumamoto", "hakata-kagoshima", "hakata-nagasaki", "hakata-yufuin"],
    coverNote: "九州新幹線博多～鹿兒島中央（みずほ、さくら都可以）、西九州新幹線、ゆふいんの森等特急。不含博多～小倉（山陽新幹線）。",
    src: PASS_SRC.kyushu,
  },
  {
    id: "kyushu-north",
    name: "JR 九州周遊券・北九州（Northern Kyushu）",
    short: "北九州券",
    company: "JR 九州",
    prices: [
      { days: 3, yen: 15000 },
      { days: 5, yen: 17000 },
    ],
    covers: ["hakata-kumamoto", "hakata-nagasaki", "hakata-yufuin"],
    coverNote: "九州新幹線只到博多～熊本，西九州新幹線、リレーかもめ、ゆふいんの森可以。去不到鹿兒島。",
    src: PASS_SRC.kyushu,
  },
  {
    id: "kansai-wide",
    name: "JR 西日本 關西廣域周遊券（Kansai WIDE Area Pass）",
    short: "關西廣域券",
    company: "JR 西日本",
    prices: [{ days: 5, yen: 12000 }],
    covers: KANSAI,
    coverNote: "京都、大阪、神戶、奈良之間的 JR 在來線；新幹線只有新大阪～岡山，到不了廣島。",
    src: PASS_SRC.kansaiWide,
  },
  {
    id: "kansai-hiroshima",
    name: "JR 西日本 關西＋廣島周遊券（Kansai-Hiroshima Area Pass）",
    short: "關西廣島券",
    company: "JR 西日本",
    prices: [{ days: 5, yen: 17000 }],
    covers: [...KANSAI, "shin-osaka-hiroshima"],
    coverNote: "關西的 JR 在來線＋山陽新幹線新大阪～廣島（含のぞみ、みずほ）；廣島～博多不行。",
    src: PASS_SRC.kansaiHiroshima,
  },
  {
    id: "sanyo-sanin",
    name: "JR 西日本 山陽＆山陰周遊券（Sanyo-San'in Area Pass）",
    short: "山陽山陰券",
    company: "JR 西日本",
    prices: [{ days: 7, yen: 23000 }],
    covers: [...KANSAI, "shin-osaka-hiroshima", "hakata-hiroshima"],
    coverNote: "山陽新幹線新大阪～博多全段（含のぞみ、みずほ）＋關西、山陰的 JR 在來線；東海道新幹線（東京方向）、九州新幹線不行。",
    src: PASS_SRC.sanyoSanin,
  },
  {
    id: "hokkaido",
    name: "JR 北海道鐵路周遊券（Hokkaido Rail Pass）",
    short: "北海道券",
    company: "JR 北海道",
    prices: [
      { days: 5, yen: 22000 },
      { days: 7, yen: 28000 },
      { days: 10, yen: 37000 },
    ],
    covers: ["sapporo-otaru", "sapporo-asahikawa", "sapporo-hakodate"],
    coverNote: "JR 北海道全線（特急北斗、ライラック、快速エアポート都可以）；北海道新幹線不行。價格是事先購買，在北海道車站買每張多 1,000。",
    src: PASS_SRC.hokkaido,
  },
  {
    id: "sapporo-furano",
    name: "JR 北海道 札幌・富良野地區周遊券（Sapporo-Furano Area Pass）",
    short: "札幌富良野券",
    company: "JR 北海道",
    prices: [{ days: 4, yen: 11000 }],
    covers: ["sapporo-otaru", "sapporo-asahikawa"],
    coverNote: "新千歲機場、札幌、小樽、富良野、美瑛、旭川；到不了函館。",
    src: PASS_SRC.hokkaido,
  },
  // 以下三張是 JR 東日本的外國旅客券（官網只有一種價格，網路預約與窗口價沒有差別；連續天數；兒童半價）。2026-12-10 查證
  {
    id: "east-wide",
    name: "JR 東京廣域周遊券（JR TOKYO Wide Pass）",
    short: "東京廣域券",
    company: "JR 東日本",
    prices: [{ days: 3, yen: 16000 }],
    covers: ["tokyo-karuizawa"],
    coverNote:
      "JR 東日本線的東京近郊：北陸新幹線到輕井澤・佐久平、上越新幹線到越後湯澤・GALA 湯澤、東北新幹線只到那須鹽原（到不了仙台）；另含日光・鬼怒川（東武直通特急）、富士急行、伊豆急行。不含東海道新幹線，也到不了金澤。",
    src: PASS_SRC.eastWide,
  },
  {
    id: "east-pass",
    name: "JR 東日本鐵路周遊券（JR EAST PASS Tohoku area）",
    short: "東日本券",
    company: "JR 東日本",
    prices: [
      { days: 5, yen: 35000 },
      { days: 10, yen: 50000 },
    ],
    covers: ["tokyo-sendai", "tokyo-karuizawa"],
    coverNote:
      "JR 東日本全線：東北、上越、山形、秋田新幹線（到新青森，含仙台）、北陸新幹線到上越妙高（輕井澤、長野可以，金澤不行），另含日光・鬼怒川（東武直通特急）、區域內 JR 巴士；富士急行、伊豆急行不行，東海道新幹線也不行。",
    src: PASS_SRC.eastPass,
  },
  {
    id: "east-hokkaido",
    name: "JR 東日本・南北海道鐵路周遊券（JR EAST-SOUTH HOKKAIDO Rail Pass）",
    short: "東日本南北海道券",
    company: "JR 東日本",
    prices: [{ days: 6, yen: 40000 }],
    covers: ["tokyo-sendai", "sapporo-otaru", "sapporo-hakodate"],
    coverNote:
      "JR 東日本線（東北、北海道新幹線）＋JR 北海道的函館・札幌・小樽地區；路線圖寫旭川・富良野・美瑛、輕井澤・熱海・大月在可利用區域外，所以札幌→旭川、東京→輕井澤不算涵蓋；不含東海道新幹線、道南漁火鐵道。",
    src: PASS_SRC.eastHokkaido,
  },
];
