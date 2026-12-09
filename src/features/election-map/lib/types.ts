// 台灣選舉地圖的資料型別（資料由 Python 專案 election-analysis 產生，public/election/*.json）。
// 記錄是「陣列」不是物件：全部 4,000 多個單位 × 屆數，物件的 key 會讓檔案大一倍。欄位意義寫在下面。

/** 資料集代號（定義在 datasets.json）：目前 M 縣市長、P 總統、L 立委、R 公投、C 議員、V 村里長 */
export type DsId = string;

/** [名稱, 政黨序號, 得票率%]。M／P 的名稱是候選人姓名；L／C／V 的名稱就是政黨名（沒有候選人）。 */
export type Cand = [name: string, party: number, pct: number];
/** [政黨序號, 數量]（席次、當選里長數） */
export type PartyCount = [party: number, n: number];
/** 立委的不分區政黨票：[前三名, 領先(pt), 領先票數, 有效票合計] */
export type PartyVote = [Cand[], number, number, number];

/**
 * 一個單位（縣市或鄉鎮）在某一屆的結果。共同的前 5 欄：
 * [前幾名, 領先第二名(百分點), 投票率%|null, 領先票數, 有效票合計]
 * 後面的欄位依資料集不同（見 model.ts 的 seatsOf／indepOf／pvOf／villageOf）：
 *   立委 L：[5]=區域席次 [6]=區域無黨籍占比 [7]=政黨票
 *   議員 C：[5]=席次 [6]=無黨籍得票占比
 *   村里長 V：[5]=[村里數, 候選人數, 女性當選, 無競爭里數, 未決定里數] [6]=無黨籍當選占比
 */
export type Rec = readonly [Cand[], number, number | null, number, number, ...unknown[]];

/** 縣市長、總統、立委、議員、村里長共用的資料集形狀 */
export interface PartyDs {
  parties: string[];
  /** 輪次鍵，例如 "1997/98"、"2026" */
  cycles: string[];
  /** 輪次 → 選舉日 */
  dates: Record<string, string>;
  /** 輪次 → 縣市 → 記錄 */
  nat: Record<string, Record<string, Rec>>;
  /** 縣市 → 輪次 → 鄉鎮鍵 → 記錄 */
  town: Record<string, Record<string, Record<string, Rec>>>;
  /** "縣市/鄉鎮鍵" → 該鄉鎮目前的名稱 */
  tname: Record<string, string>;
  /** 該資料集額外的政黨顏色（舊政黨、小黨） */
  colors?: Record<string, string>;
}

/** [同意票, 不同意票, 選舉人數, 投票數] */
export type RefRec = readonly [number, number, number, number];

export interface RefCase {
  /** "2018-11-24#10" */
  k: string;
  date: string;
  no: number;
  /** N＝全國性公投、A＝憲法修正案複決 */
  type: string;
  /** 中選會公告：Y 通過、N 不通過 */
  res: "Y" | "N";
  topic: string;
}

export interface RefData {
  cases: RefCase[];
  nat: Record<string, Record<string, RefRec>>;
  town: Record<string, Record<string, Record<string, RefRec>>>;
  tname: Record<string, string>;
}

export type ViewBox = [x: number, y: number, w: number, h: number];
export interface CountyGeo {
  vb: ViewBox;
  county: Record<string, { d: string; a: [number, number] }>;
}
export interface TownGeo {
  town: Record<string, { vb: ViewBox; t: Record<string, { n: string; d: string; a: [number, number]; w: number }> }>;
}

/** 各資料集的屆數與起訖年（頁面說明文字用，不手寫年份） */
export interface DatasetInfo {
  n: number;
  first: number;
  last: number;
}

export interface Meta {
  generated: string;
  files: Record<string, number>;
  datasets: Record<DsId, DatasetInfo>;
}

/** 名義換黨說明：{輪次鍵: {縣市: 說明}}，來自 election-analysis 的 config/notes.json */
export type NominalNotes = Record<string, Record<string, string>>;
