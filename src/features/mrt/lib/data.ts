import trtcJson from "../data/trtc-stations.json";
import krtcJson from "../data/krtc-stations.json";

// 捷運站號資料（2026-12-02，待辦「交通小工具：捷運秘密」）。
// 北捷站號、站名：維基百科「臺北捷運車站列表」（Featured list，引北捷公告）整理成 trtc-stations.json；
// 高捷站號、站名、站體與月台形式：高雄捷運官網「各車站資訊」逐站頁（krtc.com.tw/Guide/station_info、/KLRT/station_info）整理成 krtc-stations.json。
// 路線色碼：維基百科鐵路顏色資料（北捷、高捷識別色），只用在小色塊。出處清單在 sources.ts。

export type SystemId = "trtc" | "krtc" | "klrt";

export interface MrtLine {
  /** 站號英文字頭，也是路線代號 */
  prefix: string;
  system: SystemId;
  zh: string;
  en: string;
  /** 官方路線色碼（不含 #） */
  color: string;
}

export const LINES: MrtLine[] = [
  { prefix: "BR", system: "trtc", zh: "文湖線", en: "Wenhu Line", color: "C48C31" },
  { prefix: "R", system: "trtc", zh: "淡水信義線", en: "Tamsui–Xinyi Line", color: "E3002C" },
  { prefix: "G", system: "trtc", zh: "松山新店線", en: "Songshan–Xindian Line", color: "008659" },
  { prefix: "O", system: "trtc", zh: "中和新蘆線", en: "Zhonghe–Xinlu Line", color: "F8B61C" },
  { prefix: "BL", system: "trtc", zh: "板南線", en: "Bannan Line", color: "0070BD" },
  { prefix: "R", system: "krtc", zh: "紅線", en: "Red Line", color: "E20B65" },
  { prefix: "RK", system: "krtc", zh: "紅線（岡山延伸）", en: "Red Line (Gangshan)", color: "E20B65" },
  { prefix: "O", system: "krtc", zh: "橘線", en: "Orange Line", color: "FAA73F" },
  { prefix: "OT", system: "krtc", zh: "橘線（大寮延伸）", en: "Orange Line (Daliao)", color: "FAA73F" },
  { prefix: "C", system: "klrt", zh: "環狀輕軌", en: "Circular Light Rail", color: "81C03A" },
];

export const SYSTEMS: Record<SystemId, { zh: string; en: string; operatorZh: string; operatorEn: string }> = {
  trtc: { zh: "臺北捷運", en: "Taipei Metro", operatorZh: "臺北大眾捷運股份有限公司", operatorEn: "Taipei Rapid Transit Corporation" },
  krtc: { zh: "高雄捷運", en: "Kaohsiung MRT", operatorZh: "高雄捷運股份有限公司", operatorEn: "Kaohsiung Rapid Transit Corporation" },
  klrt: { zh: "高雄環狀輕軌", en: "Kaohsiung Circular LRT", operatorZh: "高雄捷運股份有限公司", operatorEn: "Kaohsiung Rapid Transit Corporation" },
};

export interface Station {
  system: SystemId;
  /** 同一座車站的所有站號（轉乘站不只一個） */
  codes: string[];
  zh: string;
  en: string;
}

export interface KrtcStation extends Station {
  struct: string;
  platform: string;
  url: string;
}

// 北捷：JSON 是「一個站號一列」，同名站號合併成一座車站
function loadTrtc(): Station[] {
  const byName = new Map<string, Station>();
  for (const r of trtcJson as { code: string; zh: string; en: string }[]) {
    const s = byName.get(r.zh);
    if (s) s.codes.push(r.code);
    else byName.set(r.zh, { system: "trtc", codes: [r.code], zh: r.zh, en: r.en });
  }
  return [...byName.values()];
}

export const TRTC_STATIONS: Station[] = loadTrtc();
export const KRTC_STATIONS: KrtcStation[] = (krtcJson as { sys: SystemId; codes: string[]; zh: string; en: string; struct: string; plat: string; url: string }[]).map((r) => ({
  system: r.sys,
  codes: r.codes,
  zh: r.zh,
  en: r.en,
  struct: r.struct,
  platform: r.plat,
  url: r.url,
}));
export const ALL_STATIONS: Station[] = [...TRTC_STATIONS, ...KRTC_STATIONS];

/** "BL12" → { prefix: "BL", n: 12, suffix: "" } */
export function parseCode(code: string): { prefix: string; n: number; suffix: string } | null {
  const m = /^([A-Za-z]{1,2})\s*0*(\d{1,3})([A-Za-z]?)$/.exec(code.trim());
  if (!m) return null;
  return { prefix: m[1].toUpperCase(), n: Number(m[2]), suffix: m[3].toUpperCase() };
}

export function lineOf(system: SystemId, code: string): MrtLine | undefined {
  const p = parseCode(code);
  if (!p) return undefined;
  return LINES.find((l) => l.system === system && l.prefix === p.prefix);
}

/** 站號怎麼寫：北捷數字補成兩位（BL01），高捷不補零（R3） */
export function formatCode(system: SystemId, code: string): string {
  const p = parseCode(code);
  if (!p) return code;
  return `${p.prefix}${system === "trtc" ? String(p.n).padStart(2, "0") : p.n}${p.suffix}`;
}

export interface CodeHit {
  station: Station;
  /** 命中的那個站號 */
  code: string;
}

export interface Neighbors {
  prev?: { code: string; station: Station };
  next?: { code: string; station: Station };
}

// 同一條線上依站號排序。北捷的支線（字尾 A、O50 以上）不接在主線順序裡，不列前後站；高捷 R4A、R22A、C21A 在主線上，照排。
function groupKey(system: SystemId, code: string): string | null {
  const p = parseCode(code);
  if (!p) return null;
  if (system === "trtc" && (p.suffix || p.n >= 50)) return null;
  return `${system}:${p.prefix}`;
}

const groups = (() => {
  const g = new Map<string, { code: string; station: Station; n: number; suffix: string }[]>();
  for (const st of ALL_STATIONS) {
    for (const code of st.codes) {
      const k = groupKey(st.system, code);
      const p = parseCode(code);
      if (!k || !p) continue;
      const arr = g.get(k) ?? [];
      arr.push({ code, station: st, n: p.n, suffix: p.suffix });
      g.set(k, arr);
    }
  }
  for (const arr of g.values()) arr.sort((a, b) => a.n - b.n || a.suffix.localeCompare(b.suffix));
  return g;
})();

export function neighbors(st: Station, code: string): Neighbors {
  const k = groupKey(st.system, code);
  if (!k) return {};
  const arr = groups.get(k) ?? [];
  const i = arr.findIndex((x) => x.code === code);
  if (i < 0) return {};
  return { prev: arr[i - 1] && { code: arr[i - 1].code, station: arr[i - 1].station }, next: arr[i + 1] && { code: arr[i + 1].code, station: arr[i + 1].station } };
}

/** 這條線（同一個字頭）共有幾站，給「第幾站」用；支線回 null */
export function lineLength(system: SystemId, code: string): number | null {
  const k = groupKey(system, code);
  return k ? (groups.get(k)?.length ?? null) : null;
}

export function ordinalOf(st: Station, code: string): number | null {
  const k = groupKey(st.system, code);
  if (!k) return null;
  const i = groups.get(k)?.findIndex((x) => x.code === code) ?? -1;
  return i < 0 ? null : i + 1;
}

/** 輸入站號（BL12、bl 12、R03）或站名（中文、英文片段），回傳符合的車站。站號北捷高捷都可能有，所以可能多筆。 */
export function lookup(query: string, limit = 12): CodeHit[] {
  const q = query.trim();
  if (!q) return [];
  const hits: CodeHit[] = [];
  const p = parseCode(q);
  if (p) {
    for (const st of ALL_STATIONS) {
      for (const code of st.codes) {
        const c = parseCode(code);
        if (c && c.prefix === p.prefix && c.n === p.n && c.suffix === p.suffix) hits.push({ station: st, code });
      }
    }
    if (hits.length) return hits.slice(0, limit);
  }
  const lq = q.toLowerCase();
  const seen = new Set<Station>();
  for (const st of ALL_STATIONS) {
    if (seen.has(st)) continue;
    if (st.zh.includes(q) || st.en.toLowerCase().includes(lq)) {
      seen.add(st);
      hits.push({ station: st, code: st.codes[0] });
    }
    if (hits.length >= limit) break;
  }
  return hits;
}

export function transferStations(system: SystemId): Station[] {
  return ALL_STATIONS.filter((s) => s.system === system && s.codes.length > 1);
}

export type SortKey = "code" | "name" | "line";
export type SortDir = "asc" | "desc";

/** 排序：依站號（路線字頭、數字）、站名、路線順序；遞增或遞減。同分時照站號。 */
export function sortStations<T extends { system: SystemId; codes: readonly string[]; zh: string; en: string }>(rows: T[], key: SortKey, dir: SortDir, en: boolean): T[] {
  const first = (r: T) => {
    const p = parseCode(r.codes[0]);
    return { lineIdx: Math.max(0, LINES.findIndex((l) => l.system === r.system && l.prefix === p?.prefix)), n: p?.n ?? 0, suffix: p?.suffix ?? "" };
  };
  const byCode = (a: T, b: T) => {
    const x = first(a);
    const y = first(b);
    return x.lineIdx - y.lineIdx || x.n - y.n || x.suffix.localeCompare(y.suffix);
  };
  const cmp = (a: T, b: T) => (key === "name" ? (en ? a.en.localeCompare(b.en, "en") : a.zh.localeCompare(b.zh, "zh-Hant")) || byCode(a, b) : byCode(a, b));
  const sorted = rows.toSorted(cmp);
  return dir === "asc" ? sorted : sorted.toReversed();
}

export interface LineStation {
  code: string;
  station: Station;
}

/** 一條線的主線車站（依站號排序）；北捷支線站（字尾 A、O50 以上）不在內，所以支線站查不到自己的線（回空陣列）。給路線站點條用。 */
export function lineStations(system: SystemId, prefix: string): LineStation[] {
  return (groups.get(`${system}:${prefix}`) ?? []).map((x) => ({ code: x.code, station: x.station }));
}

/** 這個站號在不在主線上（北捷支線站不在） */
export const onMainLine = (system: SystemId, code: string) => groupKey(system, code) !== null;
