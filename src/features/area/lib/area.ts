// 坪・畳・平方公尺換算（2026-11-29）。租日本房子看到「6畳」、台灣看「坪」，這裡全部換成㎡。
// 1 坪 = 400/121 ㎡（約 3.3058，日本跟台灣同一個定義）。
// 畳的大小各地不同：不動產廣告依「不動産の表示に関する公正競争規約」1 畳以 1.62㎡ 以上計；
// 其他是常見的實際規格（約略值）：京間 0.955×1.91 m、中京間 0.91×1.82 m、江戸間 0.88×1.76 m、団地間 0.85×1.70 m。

export const TSUBO = 400 / 121;
const SQFT = 10.763910417;

export const TATAMI = [
  { id: "ad", label: "不動產廣告標準（1.62㎡）", labelEn: "Real-estate ad standard (1.62 m²)", sqm: 1.62 },
  { id: "kyoma", label: "京間（關西、約 1.82㎡）", labelEn: "Kyoma (Kansai, about 1.82 m²)", sqm: 0.955 * 1.91 },
  { id: "chukyo", label: "中京間（名古屋周邊、約 1.66㎡）", labelEn: "Chukyoma (Nagoya area, about 1.66 m²)", sqm: 0.91 * 1.82 },
  { id: "edoma", label: "江戸間（關東、約 1.55㎡）", labelEn: "Edoma (Kanto, about 1.55 m²)", sqm: 0.88 * 1.76 },
  { id: "danchi", label: "団地間（公團、約 1.45㎡）", labelEn: "Danchima (public housing, about 1.45 m²)", sqm: 0.85 * 1.7 },
] as const;
export type TatamiId = (typeof TATAMI)[number]["id"];

export type AreaUnit = "sqm" | "tsubo" | "tatami" | "sqft";

export function convertArea(value: number, unit: AreaUnit, tatami: TatamiId) {
  if (!(value > 0)) return null;
  const jo = TATAMI.find((t) => t.id === tatami)!.sqm;
  const sqm = unit === "sqm" ? value : unit === "tsubo" ? value * TSUBO : unit === "tatami" ? value * jo : value / SQFT;
  return { sqm, tsubo: sqm / TSUBO, tatami: sqm / jo, sqft: sqm * SQFT };
}

/** 月租 → 每㎡、每坪月租 */
export function rentPerArea(rent: number, sqm: number) {
  return rent > 0 && sqm > 0 ? { perSqm: rent / sqm, perTsubo: (rent / sqm) * TSUBO } : null;
}
