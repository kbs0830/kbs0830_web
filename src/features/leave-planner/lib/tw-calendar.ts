// 台灣政府行政機關辦公日曆表（2026、2027 年）——請假攻略的台灣側資料。
//
// 來源（2026-12-10 查證）：行政院人事行政總處「辦公日曆表」公告原文，及同機關放在政府資料開放平臺的 CSV 原檔。
//   2027 年另把公告頁附件「116年辦公日曆表.xlsx」（粉紅格＝放假日）跟 CSV 逐日比對：放假日都是 121 天、完全一致。
//   - 中華民國 116 年（2027）：2026-05-21 公告，文號「行政院院授人培字第 1153026132 號函」
//     https://www.dgpa.gov.tw/information?uid=30&pid=12982
//     CSV https://www.dgpa.gov.tw/FileConversion?filename=dgpa/files/202607/f538b1ff-ba60-4c63-9477-10db8e6612d1.csv&nfix=&name=116%e5%b9%b4%e4%b8%ad%e8%8f%af%e6%b0%91%e5%9c%8b%e6%94%bf%e5%ba%9c%e8%a1%8c%e6%94%bf%e6%a9%9f%e9%97%9c%e8%be%a6%e5%85%ac%e6%97%a5%e6%9b%86%e8%a1%a8_utf8bom.csv
//   - 中華民國 115 年（2026）：2025-06-13 公告（人事行政總處「辦公日曆表」列表 https://www.dgpa.gov.tw/informationlist?uid=30 ）
//     CSV https://www.dgpa.gov.tw/FileConversion?filename=dgpa/files/202506/a52331bd-a189-466b-b0f0-cae3062bbf74.csv&nfix=&name=115%e5%b9%b4%e4%b8%ad%e8%8f%af%e6%b0%91%e5%9c%8b%e6%94%bf%e5%ba%9c%e8%a1%8c%e6%94%bf%e6%a9%9f%e9%97%9c%e8%be%a6%e5%85%ac%e6%97%a5%e6%9b%86%e8%a1%a8.csv
//   - 資料集頁：https://data.gov.tw/dataset/14718 （欄位「是否放假」：0＝上班、2＝放假；涵蓋 2017-01-01～2027-12-31）
// 兩年的 CSV 都沒有「週六要上班」（補班）的日子：2026、2027 年沒有調整放假＋補班。
// 週六日預設放假；下面只列有名稱的放假日（含落在週末的節日，跟「補假」落在週間的那天）。`workdays`（補班）是給日後有補班的年份用，現在是空的。
// 2028 年（117 年）辦公日曆依規定在 2027-06-30 前公告，公告前這裡的日期範圍只到 2027-12-31，之後的平日一律當上班日、週末當放假（頁面會標「尚未公告」）。
//
// 適用範圍：這是**政府機關**的辦公日曆（依「紀念日及節日實施條例」），民間企業依勞動基準法由勞資雙方協商，不一定照放，
// 例如有些公司的補假、特別休假日跟這份不同；請以公司規定為準。

export interface TwCalendar {
  /** 資料涵蓋的第一天、最後一天（含）；範圍外的平日當上班日、週末當放假（未公告） */
  from: string;
  to: string;
  /** 放假日 → 名稱（含落在週末的節日與補假） */
  holidays: Readonly<Record<string, string>>;
  /** 週六日但要上班的補班日 → 名稱 */
  workdays: Readonly<Record<string, string>>;
}

export const TW_SOURCE_DGPA = {
  label: "行政院人事行政總處：116 年政府行政機關辦公日曆表（2026-05-21 公告）",
  labelEn: "Taiwan DGPA: 2027 government office calendar (published 21 May 2026)",
  url: "https://www.dgpa.gov.tw/information?uid=30&pid=12982",
} as const;
export const TW_SOURCE_DATASET = {
  label: "政府資料開放平臺：中華民國政府行政機關辦公日曆表",
  labelEn: "data.gov.tw: Government office calendar dataset",
  url: "https://data.gov.tw/dataset/14718",
} as const;
/** 資料查證日（人事行政總處公告頁、CSV 原檔） */
export const TW_VERIFIED = "2026-12-10";

const HOLIDAYS: Record<string, string> = {
  // 115 年（2026）
  "2026-01-01": "開國紀念日",
  "2026-02-15": "小年夜",
  "2026-02-16": "農曆除夕",
  "2026-02-17": "春節",
  "2026-02-18": "春節",
  "2026-02-19": "春節",
  "2026-02-20": "補假",
  "2026-02-27": "補假",
  "2026-02-28": "和平紀念日",
  "2026-04-03": "補假",
  "2026-04-04": "兒童節",
  "2026-04-05": "清明節",
  "2026-04-06": "補假",
  "2026-05-01": "勞動節",
  "2026-06-19": "端午節",
  "2026-09-25": "中秋節",
  "2026-09-28": "孔子誕辰紀念日/教師節",
  "2026-10-09": "補假",
  "2026-10-10": "國慶日",
  "2026-10-25": "臺灣光復暨金門古寧頭大捷紀念日",
  "2026-10-26": "補假",
  "2026-12-25": "行憲紀念日",
  // 116 年（2027）
  "2027-01-01": "開國紀念日",
  "2027-02-04": "小年夜",
  "2027-02-05": "農曆除夕",
  "2027-02-06": "春節",
  "2027-02-07": "春節",
  "2027-02-08": "春節",
  "2027-02-09": "補假",
  "2027-02-10": "補假",
  "2027-02-28": "和平紀念日",
  "2027-03-01": "補假",
  "2027-04-04": "兒童節",
  "2027-04-05": "清明節",
  "2027-04-06": "補假",
  "2027-04-30": "補假",
  "2027-05-01": "勞動節",
  "2027-06-09": "端午節",
  "2027-09-15": "中秋節",
  "2027-09-28": "孔子誕辰紀念日/教師節",
  "2027-10-10": "國慶日",
  "2027-10-11": "補假",
  "2027-10-25": "臺灣光復暨金門古寧頭大捷紀念日",
  "2027-12-24": "補假",
  "2027-12-25": "行憲紀念日",
  "2027-12-31": "補假",
};

export const TW_CAL: TwCalendar = { from: "2026-01-01", to: "2027-12-31", holidays: HOLIDAYS, workdays: {} };

/** 官方名稱 → 英文（英文頁不能有漢字） */
export const TW_NAME_EN: Record<string, string> = {
  開國紀念日: "Founding Day",
  小年夜: "Day before Lunar New Year's Eve",
  農曆除夕: "Lunar New Year's Eve",
  春節: "Lunar New Year",
  補假: "Make-up day off",
  和平紀念日: "Peace Memorial Day",
  兒童節: "Children's Day",
  清明節: "Tomb Sweeping Day",
  勞動節: "Labor Day",
  端午節: "Dragon Boat Festival",
  中秋節: "Mid-Autumn Festival",
  "孔子誕辰紀念日/教師節": "Confucius' Birthday / Teachers' Day",
  國慶日: "National Day",
  臺灣光復暨金門古寧頭大捷紀念日: "Retrocession Day",
  行憲紀念日: "Constitution Day",
};
