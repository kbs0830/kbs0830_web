// 2027 元旦連假（2026-12-31 跨年 → 2027-01-03 收假）交通整合頁的內容與日期判斷：/tools/new-year-holiday-2027（2026-12-07）。
// 規則：只寫在官方頁面讀到的事實，每項標出處與查證日；沒讀到原文的標 media（媒體整理）或 check（請查官方），不能當官方寫。
// 日期星期：2026-12-31 四、2027-01-01 五（開國紀念日）、01-02 六、01-03 日、01-04 一。
// 路徑帶年份：內容是這一次連假的，明年另開新頁；過期後頂部自動改成「這次連假已結束」。

export const NYH_CHECKED = "2026-12-07";
export const NYH_PATH = "/tools/new-year-holiday-2027";
/** 連假（放假日）第一天、最後一天；疏運（鐵路）期間 12/31～1/4 */
export const HOLIDAY_START = "2027-01-01";
export const HOLIDAY_END = "2027-01-03";
export const HOLIDAY_DAYS = 3;
/** 這一天（含）起算「已結束」：收假隔天 */
export const ENDED_FROM = "2027-01-04";

export interface NyhSrc {
  label: string;
  url: string;
  /** 該來源的發布／上架日（民國年換成西元） */
  date: string;
}

export const NYH_SRC = {
  freeway: { label: "高公局：115年行憲紀念日及116年元旦連續假期國道交通疏導措施", url: "https://www.freeway.gov.tw/Publish.aspx?cnid=193&p=45260", date: "2026-11-25" },
  tra: { label: "交通部新聞稿（臺鐵公司）：116年元旦連續假期加開139列次", url: "https://www.motc.gov.tw/ch/app/news_list/view?module=news&id=14&serno=4e0646a6-756f-4105-9533-dff9e1401e6d", date: "2026-11-20" },
  thsr: { label: "台灣高鐵：2027年元旦假期疏運 加開74班次列車", url: "https://www.thsrc.com.tw/ArticleContent/d9b22221-fd56-4d66-b05d-0d22e5b6b53c", date: "2026-12-01" },
  dgpa: { label: "人事行政總處：116年政府行政機關辦公日曆表", url: "https://www.dgpa.gov.tw/information?uid=30&pid=12982", date: "2026-05-21" },
  mediaFreeway: { label: "經理人月刊：元旦連假國道疏運措施整理（媒體，非官方）", url: "https://www.managertoday.com.tw/articles/view/73430", date: "2026-11-25" },
} satisfies Record<string, NyhSrc>;

/** official＝官方公告原文；media＝只在媒體整理讀到，官方頁面沒讀到；check＝沒資料，請查官方 */
export type NyhKind = "official" | "media" | "check";

export interface NyhFact {
  kind: NyhKind;
  text: string;
  src: NyhSrc[];
}

export interface NyhDay {
  id: string;
  md: string;
  week: string;
  tag: string;
  /** 這天最該注意的一句 */
  focus: string;
  facts: NyhFact[];
}

const F = NYH_SRC;

export const NYH_DAYS: NyhDay[] = [
  {
    id: "d1231",
    md: "12/31",
    week: "週四",
    tag: "跨年・疏運開始",
    focus: "不是放假日，但高鐵、台鐵疏運從今天開始。",
    facts: [
      { kind: "official", text: "高鐵：疏運期間 12/31～1/4 共 5 天，加開 74 班次（南下 37、北上 37）。12/31 南下 1269、1697 車次延後收班，只配 2～3 節自由座車廂。", src: [F.thsr] },
      { kind: "official", text: "台鐵：疏運期間 12/31～1/4 加開 139 列次，其中跨年活動散場加班車 28 列次。疏運期間 EMU3000 暫停自由座，改每列次限量 200 張無座票。", src: [F.tra] },
      { kind: "official", text: "國道：高公局公告的收費優惠與匝道措施日期是 1/1～1/3，12/31 不在內。", src: [F.freeway] },
      { kind: "media", text: "媒體整理：高公局轄區 12/31 中午 12 點起暫停施工與例行養護（緊急搶修除外）到 1/3 24 時。高公局頁面沒讀到這項，請以高公局公告為準。", src: [F.mediaFreeway] },
    ],
  },
  {
    id: "d0101",
    md: "1/1",
    week: "週五",
    tag: "開國紀念日・連假第 1 天",
    focus: "國道 0～5 時暫停收費；國 5 與國 1 有幾處南向匝道早上封閉。",
    facts: [
      { kind: "official", text: "國道收費：單一費率；國 3 新竹系統到燕巢系統再打 8 折；每天 0～5 時全線暫停收費。", src: [F.freeway] },
      { kind: "official", text: "匝道封閉：0～12 時國 5 石碇、坪林南向入口（石碇南向改為大客車專用）；5～12 時國 1 平鎮系統、埔鹽系統南向入口。", src: [F.freeway] },
      { kind: "official", text: "1/1 不實施國 5 高乘載管制（管制日是 1/2、1/3）。", src: [F.freeway] },
    ],
  },
  {
    id: "d0102",
    md: "1/2",
    week: "週六",
    tag: "連假第 2 天",
    focus: "國 5 北向 13～18 時高乘載管制，宜蘭玩完要北返的看這天。",
    facts: [
      { kind: "official", text: "國 5 高乘載管制：13～18 時，蘇澳、羅東、宜蘭、頭城交流道北向入口匝道；結束時間會看交通狀況機動調整。", src: [F.freeway] },
      { kind: "official", text: "匝道封閉：5～12 時國 5 石碇、坪林南向入口；12～21 時國 1 虎尾北向入口。", src: [F.freeway] },
      { kind: "official", text: "收費優惠同 1/1：單一費率、國 3 八折、0～5 時暫停收費。", src: [F.freeway] },
    ],
  },
  {
    id: "d0103",
    md: "1/3",
    week: "週日",
    tag: "連假最後一天・收假",
    focus: "收假日：國 5 北向高乘載、國 1 虎尾與埔鹽北向匝道下午封閉，高鐵有 2 班延後收班。",
    facts: [
      { kind: "official", text: "國 5 高乘載管制：13～18 時，蘇澳、羅東、宜蘭、頭城交流道北向入口匝道。", src: [F.freeway] },
      { kind: "official", text: "匝道封閉：12～21 時國 1 虎尾、埔鹽系統北向入口。", src: [F.freeway] },
      { kind: "official", text: "高鐵：1/3 北上 1336、1698 車次延後收班，只配 2～3 節自由座車廂，最晚 0 時 30 分到端點站。", src: [F.thsr] },
      { kind: "media", text: "媒體整理：高公局轄區暫停施工與例行養護到 1/3 24 時（緊急搶修除外）。高公局頁面沒讀到這項。", src: [F.mediaFreeway] },
    ],
  },
  {
    id: "d0104",
    md: "1/4",
    week: "週一",
    tag: "上班日・疏運最後一天",
    focus: "連假已結束，但高鐵、台鐵疏運到今天；返鄉的人今天還有加開班次。",
    facts: [
      { kind: "official", text: "高鐵、台鐵疏運期間都到 1/4。", src: [F.thsr, F.tra] },
      { kind: "check", text: "1/4 是否為上班日：人事行政總處日曆表是圖檔，我讀不到內容；1/1～1/3 以外沒有看到放假公告，以官方日曆為準。", src: [F.dgpa] },
    ],
  },
];

export interface NyhRelated {
  href: string;
  label: string;
  /** data-track 名稱 */
  track: string;
}

export const NYH_RELATED: NyhRelated[] = [
  { href: "/tools/freeway", label: "國道即時路況：現在哪裡塞", track: "nyh-freeway" },
  { href: "/tools/thsr", label: "高鐵待避、交會、車次", track: "nyh-thsr" },
  { href: "/tools/tra", label: "台鐵即時誤點與車次", track: "nyh-tra" },
  { href: "/tools/intercity-bus", label: "國道客運班次與票價", track: "nyh-bus" },
  { href: "/tools/kaohsiung-transit-live", label: "高雄捷運、YouBike 即時", track: "nyh-khh" },
  { href: "/tools/japan-new-year", label: "去日本跨年：年末年始店家、電車", track: "nyh-japan" },
  { href: "/tools/jp-holidays", label: "台日連休對照（2027）", track: "nyh-jpholidays" },
];

// ---------------------------------------------------------------- 日期判斷

export type NyhPhase = "before" | "during" | "ended";

/** 台灣今天的日期 YYYY-MM-DD（Intl 的 sv-SE 格式剛好是這個樣子；不要自己加 8 小時） */
export function taiwanYmd(ms: number): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit" }).format(ms);
}

/** 疏運（12/31）起算算「進行中」，收假隔天（1/4）起算「已結束」 */
export function holidayPhase(ymd: string): NyhPhase {
  if (ymd >= ENDED_FROM) return "ended";
  if (ymd >= "2026-12-31") return "during";
  return "before";
}

/** 離連假第一天還有幾天（連假當天或之後是 0） */
export function daysUntilHoliday(ymd: string): number {
  const ms = Date.UTC(+HOLIDAY_START.slice(0, 4), +HOLIDAY_START.slice(5, 7) - 1, +HOLIDAY_START.slice(8, 10)) - Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10));
  return Math.max(0, Math.round(ms / 86_400_000));
}

/** 第一屏一句結論：只寫查證過的事 */
export const NYH_SUMMARY = "元旦連假 1/1（五）～1/3（日）共 3 天；國道 1/2、1/3 的 13～18 時國 5 北向高乘載管制，台鐵（12/1 起）、高鐵（12/3 起）疏運班次都已開放訂票。";

export interface NyhFaq {
  q: string;
  a: string;
  source: { label: string; url: string };
}

export const NYH_FAQ: NyhFaq[] = [
  {
    q: "2027 元旦連假是幾月幾號到幾號？放幾天？",
    a: "1/1（五）開國紀念日到 1/3（日），共 3 天（截至 2026-12-07）。高公局與台鐵的疏運公告都以 1/1～1/3 為連假；鐵路疏運期間是 12/31～1/4。人事行政總處的辦公日曆是圖檔，以官方日曆為準。",
    source: { label: NYH_SRC.freeway.label, url: NYH_SRC.freeway.url },
  },
  {
    q: "2027 元旦連假國道有高乘載管制嗎？有收費優惠嗎？",
    a: "有。1/2（六）、1/3（日）13～18 時，國 5 蘇澳、羅東、宜蘭、頭城交流道北向入口匝道高乘載管制，結束時間視交通狀況調整；1/1～1/3 採單一費率，國 3 新竹系統到燕巢系統再打 8 折，每天 0～5 時暫停收費（高公局 2026-11-25 公告）。",
    source: { label: NYH_SRC.freeway.label, url: NYH_SRC.freeway.url },
  },
  {
    q: "元旦連假高鐵、台鐵有加開班次嗎？什麼時候訂票？",
    a: "有。高鐵 12/31～1/4 加開 74 班次，12/3 凌晨 0 時起開放購票；台鐵 12/31～1/4 加開 139 列次（含跨年散場加班車 28 列次），一般對號車 12/1 零時起開放訂票、東線實名制加開列車 12/2 零時起。兩者開賣日都已過，到訂票系統看是否還有位子。",
    source: { label: NYH_SRC.thsr.label, url: NYH_SRC.thsr.url },
  },
];
