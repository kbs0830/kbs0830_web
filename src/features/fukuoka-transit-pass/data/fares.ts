// 福岡市內交通票券價格（純靜態資料，頁面不呼叫任何外部 API）。
// 每個價格都附官方出處網址與查證日（2026-12-12 在官網讀到的原文數字）；查不到官方數字的票券不放：
//  - 沒放 FUKUOKA 1DAY PASS（電車＋巴士，西鉄官網只在巴士運賃改定表看到 2,800 円，沒有找到說明涵蓋範圍的頁面）
//  - 沒放「太宰府ライナーバス旅人」1 日券（涵蓋範圍文字清楚，但這個工具不算太宰府巴士的單程票價，放進來沒有可比較的東西）
//  - 沒放巴士單程票價：西鉄巴士是依距離計價，沒有官方單一數字，由使用者自己填每趟票價
// 全部是大人價（小児半額另計）。價格會改，改了要同時更新 CHECKED 與 compare.test.ts。
export const CHECKED = "2026-12-12";

export interface Source {
  label: string;
  url: string;
}

export const SRC = {
  subwayFare: { label: "福岡市地下鉄：普通券（乗車料金）", url: "https://subway.city.fukuoka.lg.jp/fare/futuken/" },
  subwayDay: { label: "福岡市地下鉄：お得な乗車券（1日乗車券）", url: "https://subway.city.fukuoka.lg.jp/fare/card/" },
  touch: { label: "福岡市地下鉄：タッチ決済乗車について（1日上限）", url: "https://subway.city.fukuoka.lg.jp/topics/detail.php?id=1895" },
  busDay: { label: "西鉄バス：福岡市内1日フリー乗車券", url: "https://www.nishitetsu.jp/bus/jyousha/cityfree/" },
  trainFare: { label: "西鉄：電車 乗換・運賃（福岡（天神）〜太宰府）", url: "https://jik.nishitetsu.jp/trainroute?f_list=0002%2C0010&t_list=0002%2C0500" },
  ftcp: { label: "GO FUKUOKA：FUKUOKA TOURIST CITY PASS", url: "https://gofukuoka.jp/citypass.html" },
  ftcpDetail: { label: "GO FUKUOKA：FUKUOKA TOURIST CITY PASS（対象交通・購入場所）", url: "https://gofukuoka.jp/articles/detail/9f36c597-6be6-47cf-ab3b-7384381f1fdc" },
} as const satisfies Record<string, Source>;

/** 地下鉄の普通券（大人）：区間は距離で決まる。小児はその半額前後（このツールは大人のみ） */
export const SUBWAY_ZONES = [
  { zone: 1, yen: 210, range: "3km まで" },
  { zone: 2, yen: 260, range: "3km 超〜7km" },
  { zone: 3, yen: 300, range: "7km 超〜11km" },
  { zone: 4, yen: 340, range: "11km 超〜15km" },
] as const;

export type ZoneCounts = readonly [number, number, number, number];

/** 地下鉄 1日乗車券（大人）。改札日の始発〜終電、全線（空港線・箱崎線・七隈線）乗り放題 */
export const SUBWAY_DAY_YEN = 640;
/** タッチ決済の 1日上限（同一カード番号・同一媒体、2024-04-01 本格導入）。Visa／Mastercard／JCB／AMEX／Diners／Discover／銀聯 */
export const TOUCH_CAP_YEN = 640;
/** 福岡市内1日フリー乗車券（西鉄バス・大人）。地下鉄・電車は含まない */
export const BUS_DAY_YEN = 1200;
/** 西鉄 福岡（天神）〜太宰府 片道（大人・普通運賃、西鉄二日市で乗換） */
export const DAZAIFU_ONEWAY_YEN = 480;
/** FUKUOKA TOURIST CITY PASS（1日・大人）：地下鉄、西鉄・昭和バス、JR・西鉄の電車、フェリーが乗り放題。外国人の短期滞在者限定（パスポート提示） */
export const FTCP_CITY_YEN = 2500;
export const FTCP_DAZAIFU_YEN = 2800;

/** FTCP 提示で安くなる施設（大人、公式ページ記載の通常価格→割引後）。入るものを選ぶと FTCP の実質価格から差し引く */
export const FTCP_FACILITIES = [
  { id: "tower", name: "福岡塔", normal: 800, off: 720 },
  { id: "museum", name: "福岡市博物館（常設）", normal: 200, off: 150 },
  { id: "art", name: "福岡市美術館（常設）", normal: 200, off: 150 },
  { id: "asian", name: "福岡亞洲美術館（常設）", normal: 200, off: 150 },
  { id: "machiya", name: "博多町家ふるさと館", normal: 200, off: 150 },
  { id: "yusentei", name: "友泉亭公園", normal: 200, off: 160 },
] as const;
export type FacilityId = (typeof FTCP_FACILITIES)[number]["id"];
