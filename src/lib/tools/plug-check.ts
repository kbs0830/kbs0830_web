// 出國電器相容檢查（2026-11-30）：電器上標的電壓、頻率，插到目的地的插座行不行。
// 各國數字是標稱值：台灣 110V／60Hz、日本 100V（東日本 50Hz、西日本 60Hz）、韓國 220V／60Hz、美國 120V／60Hz、
// 泰國 220V／50Hz、歐洲大陸 230V／50Hz、英國 230V／50Hz、香港 220V／50Hz、新加坡 230V／50Hz。
// 插頭型號：A（兩片扁）、B（兩片扁＋圓孔接地）、C（兩根圓）、G（英式三方）。
// 判斷是粗略的工程經驗法則（電壓差 ±5% 內正常、±10% 內可用但電熱類功率會變、超過 10% 不要直接用），
// 不是安規認證；高瓦數電熱器具出國前請看說明書或問廠商。

export interface Destination {
  id: string;
  label: string;
  volts: number;
  hz: number[];
  /** 這個地方常見的插座型號 */
  sockets: Plug[];
}
export type Plug = "A" | "B" | "C" | "G";

export const DESTINATIONS: Destination[] = [
  { id: "tw", label: "台灣", volts: 110, hz: [60], sockets: ["A", "B"] },
  { id: "jp-west", label: "日本（西日本：大阪、京都、名古屋、福岡…）", volts: 100, hz: [60], sockets: ["A"] },
  { id: "jp-east", label: "日本（東日本：東京、橫濱、仙台、北海道…）", volts: 100, hz: [50], sockets: ["A"] },
  { id: "kr", label: "韓國", volts: 220, hz: [60], sockets: ["C"] },
  { id: "us", label: "美國", volts: 120, hz: [60], sockets: ["A", "B"] },
  { id: "th", label: "泰國", volts: 220, hz: [50], sockets: ["A", "B", "C"] },
  { id: "eu", label: "歐洲大陸（德國、法國…）", volts: 230, hz: [50], sockets: ["C"] },
  { id: "uk", label: "英國", volts: 230, hz: [50], sockets: ["G"] },
  { id: "hk", label: "香港", volts: 220, hz: [50], sockets: ["G"] },
  { id: "sg", label: "新加坡", volts: 230, hz: [50], sockets: ["G"] },
];

/** 電器標示的電壓範圍：通用（100–240V）或單一電壓 */
export const VOLT_LABELS = [
  { id: "wide", label: "100–240V（通用，手機筆電充電器常見）", lo: 100, hi: 240 },
  { id: "100", label: "只有 100V（日本內銷）", lo: 100, hi: 100 },
  { id: "110", label: "110V 或 110–120V（台灣、美國內銷）", lo: 110, hi: 120 },
  { id: "220", label: "只有 220V（韓國、泰國內銷）", lo: 220, hi: 220 },
  { id: "230", label: "只有 230V（歐洲、英國內銷）", lo: 230, hi: 230 },
] as const;
export type VoltLabelId = (typeof VOLT_LABELS)[number]["id"];

export type HzLabel = "both" | "50" | "60";
export type Level = "ok" | "warn" | "no";

export interface Verdict {
  level: Level;
  text: string;
}

/** 插頭：從你的插頭型號看目的地插得進去嗎 */
const FITS: Record<Plug, Plug[]> = { A: ["A", "B"], B: ["B"], C: ["C"], G: ["G"] };

export function checkPlug(plug: Plug, dest: Destination): Verdict {
  const fits = dest.sockets.some((s) => FITS[plug].includes(s));
  if (fits) {
    // B 插頭（有接地圓孔）去只有 A 型插座的地方：插頭本身插得進去的條件是目的地插座也有 B
    return { level: "ok", text: `${plug} 型插頭可以直接插（${dest.label.split("（")[0]}常見 ${dest.sockets.join("、")} 型插座）。` };
  }
  if (plug === "B" && dest.sockets.includes("A")) {
    return { level: "warn", text: "三孔（B 型）插頭：當地多半只有兩孔插座，要帶「三轉二」轉接頭，接地會失效。" };
  }
  return { level: "no", text: `${plug} 型插頭插不進去（當地常見 ${dest.sockets.join("、")} 型），要帶旅行用轉接頭。` };
}

/** 電壓：電器標示範圍 vs 目的地標稱電壓。回傳 verdict 跟電熱類功率比例 */
export function checkVoltage(label: VoltLabelId, dest: Destination): Verdict & { powerRatio: number | null } {
  const v = VOLT_LABELS.find((x) => x.id === label)!;
  if (dest.volts >= v.lo && dest.volts <= v.hi) {
    return { level: "ok", text: `${dest.volts}V 在電器標示的範圍內，可以直接用。`, powerRatio: null };
  }
  // 超出範圍：拿最近的標示端點算比例（例如 110V 電器去 100V 的日本：100/110）
  const ref = dest.volts < v.lo ? v.lo : v.hi;
  const ratio = dest.volts / ref;
  const pct = Math.round((ratio - 1) * 100);
  const power = Math.round(ratio * ratio * 100);
  if (ratio >= 0.95 && ratio <= 1.05) return { level: "ok", text: `當地 ${dest.volts}V 跟電器 ${ref}V 只差 ${Math.abs(pct)}%，在一般容許範圍內。`, powerRatio: ratio * ratio };
  if (ratio >= 0.9 && ratio <= 1.1)
    return {
      level: "warn",
      text: `當地 ${dest.volts}V 比電器的 ${ref}V ${pct > 0 ? "高" : "低"} ${Math.abs(pct)}%：多半能用，但吹風機、電鍋這類電熱器具功率會變成約 ${power}%（${pct > 0 ? "更熱、更耗電" : "比較不熱、煮比較久"}）。`,
      powerRatio: ratio * ratio,
    };
  if (ratio > 1.1)
    return { level: "no", text: `當地 ${dest.volts}V 比電器的 ${ref}V 高太多（${pct}%）：直接插會過壓燒壞，要用降壓變壓器。`, powerRatio: ratio * ratio };
  return { level: "no", text: `當地 ${dest.volts}V 比電器的 ${ref}V 低太多（${pct}%）：多半無法正常運作，要用升壓變壓器，而且要看瓦數夠不夠。`, powerRatio: ratio * ratio };
}

/** 頻率：電子式的充電器、電源供應器通常不受影響；馬達、時鐘、變壓器式的電器才有差 */
export function checkFrequency(label: HzLabel, dest: Destination): Verdict {
  if (label === "both" || dest.hz.includes(Number(label))) return { level: "ok", text: `${dest.hz.join("／")}Hz 跟電器相容（或電器兩種頻率都能用）。` };
  return {
    level: "warn",
    text: `電器只標 ${label}Hz、當地是 ${dest.hz.join("／")}Hz：手機、筆電充電器這類電子式電器通常沒差；有馬達、時鐘、變壓器的（電風扇、洗衣機、老式音響）可能轉速不對或過熱。`,
  };
}

const RANK: Record<Level, number> = { ok: 0, warn: 1, no: 2 };
export const worst = (...vs: Verdict[]): Level => vs.reduce<Level>((w, v) => (RANK[v.level] > RANK[w] ? v.level : w), "ok");
