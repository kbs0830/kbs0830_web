// 台鐵時刻表資料集的車種代碼（CarClass）對照（2026-12-02）。
// 出處：「鐵路時刻表開發手冊」（國營臺灣鐵路股份有限公司，政府資料開放平臺 https://data.gov.tw/dataset/6138）第三節「CarClass 列車種類代碼表」。
// 手冊只寫「自強(太,障)」「自強(普,障)」這樣的簡稱；「太」＝太魯閣號、「普」＝普悠瑪號是我讀簡稱的對應，手冊沒有明寫，
// 但跟 /tools/tra「車種辨識」分頁用的中文維基百科條目一致。110K 不在手冊的對照表裡（手冊最新只到 110H），畫面上寫「代碼 110K」。
// rank：排序用，數字小的在前（依大致速度等級）；group：畫面上的分色。

export interface CarClass {
  zh: string;
  en: string;
  rank: number;
  group: "express" | "ordinary" | "local" | "other";
}

const C = (zh: string, en: string, rank: number, group: CarClass["group"]): CarClass => ({ zh, en, rank, group });

export const CAR_CLASS: Readonly<Record<string, CarClass>> = {
  "1101": C("太魯閣", "Taroko", 1, "express"),
  "1107": C("普悠瑪", "Puyuma", 2, "express"),
  "110G": C("自強 EMU3000", "Tze-Chiang EMU3000", 3, "express"),
  "110H": C("自強 EMU3000", "Tze-Chiang EMU3000", 3, "express"),
  "1100": C("自強", "Tze-Chiang", 4, "express"),
  "1102": C("自強（推拉式）", "Tze-Chiang (push-pull)", 4, "express"),
  "1103": C("自強（柴聯）", "Tze-Chiang (DMU)", 4, "express"),
  "1104": C("自強（專開）", "Tze-Chiang (charter)", 4, "express"),
  "1105": C("自強（郵輪式）", "Tze-Chiang (cruise-type)", 4, "express"),
  "1106": C("自強（商務專開）", "Tze-Chiang (business charter)", 4, "express"),
  "1108": C("自強（推拉式）", "Tze-Chiang (push-pull)", 4, "express"),
  "1109": C("自強（推拉式）", "Tze-Chiang (push-pull)", 4, "express"),
  "110A": C("自強（推拉式）", "Tze-Chiang (push-pull)", 4, "express"),
  "110B": C("自強 EMU1200", "Tze-Chiang EMU1200", 4, "express"),
  "110C": C("自強 EMU300", "Tze-Chiang EMU300", 4, "express"),
  "110D": C("自強（柴聯）", "Tze-Chiang (DMU)", 4, "express"),
  "110E": C("自強（柴聯）", "Tze-Chiang (DMU)", 4, "express"),
  "110F": C("自強（柴聯）", "Tze-Chiang (DMU)", 4, "express"),
  "1110": C("莒光", "Chu-Kuang", 5, "ordinary"),
  "1111": C("莒光", "Chu-Kuang", 5, "ordinary"),
  "1112": C("莒光（專開）", "Chu-Kuang (charter)", 5, "ordinary"),
  "1113": C("莒光（郵輪式）", "Chu-Kuang (cruise-type)", 5, "ordinary"),
  "1114": C("莒光", "Chu-Kuang", 5, "ordinary"),
  "1115": C("莒光", "Chu-Kuang", 5, "ordinary"),
  "1120": C("復興", "Fu-Hsing", 6, "ordinary"),
  "1121": C("復興（專開）", "Fu-Hsing (charter)", 6, "ordinary"),
  "1122": C("復興（郵輪式）", "Fu-Hsing (cruise-type)", 6, "ordinary"),
  "1132": C("區間快", "Fast Local", 7, "local"),
  "1131": C("區間車", "Local", 8, "local"),
  "1135": C("區間車", "Local", 8, "local"),
  "1130": C("電車（專開）", "EMU (charter)", 8, "local"),
  "1133": C("電車（郵輪式）", "EMU (cruise-type)", 8, "local"),
  "1140": C("普快車", "Ordinary Express", 9, "ordinary"),
  "1141": C("柴快車", "Diesel Express", 9, "ordinary"),
  "1150": C("普通車（專開）", "Ordinary (charter)", 10, "other"),
  "1151": C("普通車", "Ordinary", 10, "other"),
  "1134": C("兩鐵（專開）", "Railway-and-bike (charter)", 10, "other"),
  "1154": C("柴客（專開）", "Diesel (charter)", 10, "other"),
  "1155": C("柴客（郵輪式）", "Diesel (cruise-type)", 10, "other"),
  "1152": C("行包專車", "Parcel train", 11, "other"),
  "1280": C("客迴", "Empty stock", 12, "other"),
  "1281": C("柴迴", "Empty stock (diesel)", 12, "other"),
  "1282": C("臨時客迴", "Empty stock (extra)", 12, "other"),
  "12A1": C("單機迴送", "Light engine", 12, "other"),
  "12B0": C("試運轉", "Test run", 12, "other"),
};

/** 查不到的代碼（例如 110K）：照實寫「代碼 xxxx」，不亂猜車種 */
export function carClass(code: string): CarClass {
  return CAR_CLASS[code] ?? { zh: `代碼 ${code}`, en: `Code ${code}`, rank: 13, group: "other" };
}
