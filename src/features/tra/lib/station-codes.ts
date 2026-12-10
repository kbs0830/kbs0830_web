import { TRA_STATION_CODES, type TraLineId } from "./station-codes-data";

// 台鐵注音電報略號（國音電碼）查詢（2026-12-02）。資料與出處見 station-codes-data.ts；
// 沒有略號的站（來源表標 N/A）code 是 null——查得到站名，只是沒有略號可顯示，不要猜。

export const TRA_LINES: { id: TraLineId; zh: string; en: string }[] = [
  { id: "north", zh: "縱貫線北段（基隆—竹南）", en: "Western Trunk, north (Keelung–Zhunan)" },
  { id: "coast", zh: "海線（竹南—彰化）", en: "Coast line (Zhunan–Changhua)" },
  { id: "mountain", zh: "山線（竹南—彰化）", en: "Mountain line (Zhunan–Changhua)" },
  { id: "south", zh: "縱貫線南段（彰化—高雄）", en: "Western Trunk, south (Changhua–Kaohsiung)" },
  { id: "pingtung", zh: "屏東線", en: "Pingtung line" },
  { id: "yilan", zh: "宜蘭線", en: "Yilan line" },
  { id: "beihui", zh: "北迴線", en: "North-Link line" },
  { id: "taitung", zh: "臺東線", en: "Taitung line" },
  { id: "nanhui", zh: "南迴線", en: "South-Link line" },
  { id: "neiwan", zh: "內灣線", en: "Neiwan line" },
  { id: "liujia", zh: "六家線", en: "Liujia line" },
  { id: "jiji", zh: "集集線", en: "Jiji line" },
  { id: "shalun", zh: "沙崙線", en: "Shalun line" },
  { id: "pingxi", zh: "平溪線", en: "Pingxi line" },
  { id: "shenao", zh: "深澳線", en: "Shen'ao line" },
];

export interface TraStation {
  line: TraLineId;
  name: string;
  code: string | null;
}

export const TRA_STATIONS: TraStation[] = TRA_STATION_CODES.map(([line, name, code]) => ({ line, name, code }));

/** 輸入正規化：台→臺、横寫的「丨」→ㄧ、去空白與「站」字、全形空白 */
export function normalizeQuery(s: string): string {
  return s.replace(/[\s\u3000]+/g, "").replaceAll("台", "臺").replaceAll("丨", "ㄧ").replace(/站$/, "");
}

const BOPOMOFO = /^[\u3105-\u312f\u31a0-\u31bf]+$/;
export const isBopomofoQuery = (q: string) => BOPOMOFO.test(normalizeQuery(q));

/**
 * 雙向查詢：輸入注音就找略號（完全相同排前面、再來是開頭相同），輸入站名就找站名（完全相同、再來是包含）。
 * 同一個站名出現在多條線時（例：追分只有一條，但保險起見）每個結果獨立列出。
 */
export function lookupStations(raw: string): TraStation[] {
  const q = normalizeQuery(raw);
  if (!q) return [];
  if (BOPOMOFO.test(q)) {
    const exact = TRA_STATIONS.filter((s) => s.code === q);
    const prefix = TRA_STATIONS.filter((s) => s.code && s.code !== q && s.code.startsWith(q));
    return [...exact, ...prefix];
  }
  const exact = TRA_STATIONS.filter((s) => s.name === q);
  const part = TRA_STATIONS.filter((s) => s.name !== q && s.name.includes(q));
  return [...exact, ...part];
}

export const lineLabel = (id: TraLineId, en: boolean) => {
  const l = TRA_LINES.find((x) => x.id === id);
  return l ? (en ? l.en : l.zh) : id;
};

export function stationsByLine() {
  return TRA_LINES.map((l) => ({ ...l, stations: TRA_STATIONS.filter((s) => s.line === l.id) })).filter((l) => l.stations.length > 0);
}
