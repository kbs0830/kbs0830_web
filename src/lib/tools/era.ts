// 日本元號・民國・西元換算（2026-11-29）。只做「年」的換算（元號換年的那一年一定有兩種寫法，所以回傳陣列）。
// 起算日：明治 1868-01-25、大正 1912-07-30、昭和 1926-12-25、平成 1989-01-08、令和 2019-05-01。
// 明治以前、民國以前（1912 年以前叫「民前」）不算。

export interface Era {
  id: "reiwa" | "heisei" | "showa" | "taisho" | "meiji";
  name: string;
  /** 元年的西元年 */
  start: number;
  /** 最後一年的西元年；令和還在進行所以是 null */
  end: number | null;
}

export const ERAS: Era[] = [
  { id: "reiwa", name: "令和", start: 2019, end: null },
  { id: "heisei", name: "平成", start: 1989, end: 2019 },
  { id: "showa", name: "昭和", start: 1926, end: 1989 },
  { id: "taisho", name: "大正", start: 1912, end: 1926 },
  { id: "meiji", name: "明治", start: 1868, end: 1912 },
];

const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
const ZODIAC = "鼠牛虎兔龍蛇馬羊猴雞狗豬";

/** 西元年 → 日本元號（換年那一年會有兩個） */
export function erasOfYear(year: number): { name: string; year: number }[] {
  return ERAS.filter((e) => year >= e.start && (e.end === null || year <= e.end)).map((e) => ({ name: e.name, year: year - e.start + 1 }));
}

/** 元號＋年 → 西元年；年數超出那個元號的範圍回 null */
export function westernFromEra(id: Era["id"], n: number): number | null {
  const e = ERAS.find((x) => x.id === id);
  if (!e || !Number.isInteger(n) || n < 1) return null;
  const y = e.start + n - 1;
  return e.end !== null && y > e.end ? null : y;
}

/** 西元 → 民國（1912 年以前是民前，回傳 0 或負數表示不是「民國 N 年」） */
export const minguoOfYear = (year: number) => year - 1911;
export const westernFromMinguo = (n: number) => (Number.isInteger(n) && n >= 1 ? n + 1911 : null);

export function zodiacOfYear(year: number) {
  const i = (((year - 4) % 60) + 60) % 60;
  return { ganzhi: `${STEMS[i % 10]}${BRANCHES[i % 12]}`, animal: ZODIAC[i % 12] };
}

export type EraSystem = "western" | "minguo" | Era["id"];
export const SYSTEMS: { id: EraSystem; label: string }[] = [
  { id: "western", label: "西元" },
  { id: "minguo", label: "民國" },
  ...ERAS.map((e) => ({ id: e.id, label: e.name })),
];

/** 任一種年號的輸入 → 西元年（算不出來回 null）；西元限 1868～2100 */
export function toWestern(system: EraSystem, n: number): number | null {
  if (!Number.isInteger(n)) return null;
  const y = system === "western" ? n : system === "minguo" ? westernFromMinguo(n) : westernFromEra(system, n);
  return y !== null && y >= 1868 && y <= 2100 ? y : null;
}
