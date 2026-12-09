import type { PickStation } from "@/shared/transport/StationPicker";
import type { ExplorerData } from "@/features/intercity-bus/lib/intercity-bus";

// 國道客運的城市選單（2026-12-03）：7 個點，StationPicker 要的格式。keys 是額外可搜尋的字（區名、英文、機場別名），不顯示在畫面上。
const KEYS: Record<string, string[]> = {
  TPE: ["台北", "Taipei", "北車", "南港", "Taipei City"],
  NWT: ["新北", "New Taipei", "板橋", "三重", "新莊", "Banqiao", "Sanchong", "Xinzhuang"],
  TYN: ["桃園", "Taoyuan", "中壢", "Zhongli"],
  APT: ["機場", "桃機", "桃園機場", "桃園國際機場", "Airport", "Taoyuan Airport", "Taoyuan International Airport"],
  TXG: ["台中", "Taichung", "豐原", "Fengyuan"],
  TNN: ["台南", "Tainan", "新營"],
  KHH: ["高雄", "Kaohsiung", "左營", "Zuoying"],
};

export const cityStations = (cities: ExplorerData["cities"]): PickStation[] =>
  cities.map((c, i) => ({ value: i, name: c.label, sub: c.area, keys: KEYS[c.code] ?? [] }));

/** 常用路線（chips） */
export const POPULAR: [string, string][] = [
  ["TPE", "TXG"],
  ["TPE", "KHH"],
  ["TXG", "KHH"],
  ["TPE", "APT"],
];
