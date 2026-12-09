// 出國電器相容檢查（2026-11-30）：電器上標的電壓、頻率，插到目的地的插座行不行。
// 各國數字是標稱值：台灣 110V／60Hz、日本 100V（東日本 50Hz、西日本 60Hz）、韓國 220V／60Hz、美國 120V／60Hz、
// 泰國 220V／50Hz、歐洲大陸 230V／50Hz、英國 230V／50Hz、香港 220V／50Hz、新加坡 230V／50Hz。
// 插頭型號：A（兩片扁）、B（兩片扁＋圓孔接地）、C（兩根圓）、G（英式三方）。
// 判斷是粗略的工程經驗法則（電壓差 ±5% 內正常、±10% 內可用但電熱類功率會變、超過 10% 不要直接用），
// 不是安規認證；高瓦數電熱器具出國前請看說明書或問廠商。
// 英文版（2026-12-02）：各函式多一個 locale 參數（預設中文），句子兩種語言都在這裡，數字與判斷共用同一份。

import type { Locale } from "@/shared/i18n/config";

export interface Destination {
  id: string;
  label: string;
  /** 英文名稱（括號裡是地區說明） */
  labelEn: string;
  /** 日文名稱（2026-12-02 日文版；日本の方が「台湾へ日本の家電を持っていく」場合を想定して台湾がいちばん上） */
  labelJa: string;
  volts: number;
  hz: number[];
  /** 這個地方常見的插座型號 */
  sockets: Plug[];
}
export type Plug = "A" | "B" | "C" | "G";

export const DESTINATIONS: Destination[] = [
  { id: "tw", label: "台灣", labelEn: "Taiwan", labelJa: "台湾", volts: 110, hz: [60], sockets: ["A", "B"] },
  { id: "jp-west", label: "日本（西日本：大阪、京都、名古屋、福岡…）", labelEn: "Japan (west: Osaka, Kyoto, Nagoya, Fukuoka…)", labelJa: "日本（西日本：大阪・京都・名古屋・福岡…）", volts: 100, hz: [60], sockets: ["A"] },
  { id: "jp-east", label: "日本（東日本：東京、橫濱、仙台、北海道…）", labelEn: "Japan (east: Tokyo, Yokohama, Sendai, Hokkaido…)", labelJa: "日本（東日本：東京・横浜・仙台・北海道…）", volts: 100, hz: [50], sockets: ["A"] },
  { id: "kr", label: "韓國", labelEn: "South Korea", labelJa: "韓国", volts: 220, hz: [60], sockets: ["C"] },
  { id: "us", label: "美國", labelEn: "United States", labelJa: "アメリカ", volts: 120, hz: [60], sockets: ["A", "B"] },
  { id: "th", label: "泰國", labelEn: "Thailand", labelJa: "タイ", volts: 220, hz: [50], sockets: ["A", "B", "C"] },
  { id: "eu", label: "歐洲大陸（德國、法國…）", labelEn: "Continental Europe (Germany, France…)", labelJa: "ヨーロッパ大陸（ドイツ・フランスなど）", volts: 230, hz: [50], sockets: ["C"] },
  { id: "uk", label: "英國", labelEn: "United Kingdom", labelJa: "イギリス", volts: 230, hz: [50], sockets: ["G"] },
  { id: "hk", label: "香港", labelEn: "Hong Kong", labelJa: "香港", volts: 220, hz: [50], sockets: ["G"] },
  { id: "sg", label: "新加坡", labelEn: "Singapore", labelJa: "シンガポール", volts: 230, hz: [50], sockets: ["G"] },
];

/** 地名（去掉括號的說明）；日本東西分開顯示 */
export function destShort(d: Destination, locale: Locale = "zh-Hant"): string {
  const base = (locale === "ja" ? d.labelJa.split("（")[0] : locale === "en" ? d.labelEn.split(" (")[0] : d.label.split("（")[0]) as string;
  if (!d.id.startsWith("jp")) return base;
  const east = d.id === "jp-east";
  if (locale === "ja") return `${base}（${east ? "東" : "西"}）`;
  return locale === "en" ? `${base} (${east ? "east" : "west"})` : `${base}（${east ? "東" : "西"}）`;
}

/** 電器標示的電壓範圍：通用（100–240V）或單一電壓 */
export const VOLT_LABELS = [
  { id: "wide", label: "100–240V（通用，手機筆電充電器常見）", labelEn: "100–240V (universal, typical of phone and laptop chargers)", labelJa: "100〜240V（ワールドワイド対応。スマホ・ノートPCの充電器に多い）", lo: 100, hi: 240 },
  { id: "100", label: "只有 100V（日本內銷）", labelEn: "100V only (sold in Japan)", labelJa: "100Vのみ（日本国内向け）", lo: 100, hi: 100 },
  { id: "110", label: "110V 或 110–120V（台灣、美國內銷）", labelEn: "110V or 110–120V (sold in Taiwan or the US)", labelJa: "110V または 110〜120V（台湾・アメリカ向け）", lo: 110, hi: 120 },
  { id: "220", label: "只有 220V（韓國、泰國內銷）", labelEn: "220V only (sold in Korea or Thailand)", labelJa: "220Vのみ（韓国・タイ向け）", lo: 220, hi: 220 },
  { id: "230", label: "只有 230V（歐洲、英國內銷）", labelEn: "230V only (sold in Europe or the UK)", labelJa: "230Vのみ（ヨーロッパ・イギリス向け）", lo: 230, hi: 230 },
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

export function checkPlug(plug: Plug, dest: Destination, locale: Locale = "zh-Hant"): Verdict {
  const en = locale === "en";
  const ja = locale === "ja";
  const fits = dest.sockets.some((s) => FITS[plug].includes(s));
  if (fits) {
    // B 插頭（有接地圓孔）去只有 A 型插座的地方：插頭本身插得進去的條件是目的地插座也有 B
    return {
      level: "ok",
      text: ja
        ? `${plug}型プラグはそのまま差せます（${destShort(dest, locale).split("（")[0]}では ${dest.sockets.join("・")} 型のコンセントが一般的です）。`
        : en
        ? `A type-${plug} plug fits directly (type ${dest.sockets.join(", ")} sockets are common in ${destShort(dest, locale).split(" (")[0]}).`
        : `${plug} 型插頭可以直接插（${destShort(dest).split("（")[0]}常見 ${dest.sockets.join("、")} 型插座）。`,
    };
  }
  if (plug === "B" && dest.sockets.includes("A")) {
    return {
      level: "warn",
      text: ja
        ? "3本足（B型）のプラグ：現地は2穴のコンセントがほとんどなので、「3P→2P変換アダプタ」が必要です。アース（接地）は効きません。"
        : en
        ? "A three-pin (type B) plug: most outlets there only have two holes, so bring a 3-to-2 adapter. The ground connection will not work."
        : "三孔（B 型）插頭：當地多半只有兩孔插座，要帶「三轉二」轉接頭，接地會失效。",
    };
  }
  return {
    level: "no",
    text: ja
      ? `${plug}型プラグは差せません（現地では ${dest.sockets.join("・")} 型が一般的です）。旅行用の変換プラグが必要です。`
      : en
      ? `A type-${plug} plug will not fit (type ${dest.sockets.join(", ")} sockets are common there). Bring a travel adapter.`
      : `${plug} 型插頭插不進去（當地常見 ${dest.sockets.join("、")} 型），要帶旅行用轉接頭。`,
  };
}

/** 電壓：電器標示範圍 vs 目的地標稱電壓。回傳 verdict 跟電熱類功率比例 */
export function checkVoltage(label: VoltLabelId, dest: Destination, locale: Locale = "zh-Hant"): Verdict & { powerRatio: number | null } {
  const en = locale === "en";
  const ja = locale === "ja";
  const v = VOLT_LABELS.find((x) => x.id === label)!;
  if (dest.volts >= v.lo && dest.volts <= v.hi) {
    return {
      level: "ok",
      text: ja ? `${dest.volts}V は機器に表示された範囲内なので、そのまま使えます。` : en ? `${dest.volts}V is within the range printed on the appliance, so you can use it directly.` : `${dest.volts}V 在電器標示的範圍內，可以直接用。`,
      powerRatio: null,
    };
  }
  // 超出範圍：拿最近的標示端點算比例（例如 110V 電器去 100V 的日本：100/110）
  const ref = dest.volts < v.lo ? v.lo : v.hi;
  const ratio = dest.volts / ref;
  const pct = Math.round((ratio - 1) * 100);
  const power = Math.round(ratio * ratio * 100);
  if (ratio >= 0.95 && ratio <= 1.05)
    return {
      level: "ok",
      text: ja
        ? `現地の ${dest.volts}V と機器の ${ref}V の差は ${Math.abs(pct)}% で、一般的な許容範囲内です。`
        : en
        ? `The local ${dest.volts}V is only ${Math.abs(pct)}% off the appliance's ${ref}V, which is within normal tolerance.`
        : `當地 ${dest.volts}V 跟電器 ${ref}V 只差 ${Math.abs(pct)}%，在一般容許範圍內。`,
      powerRatio: ratio * ratio,
    };
  if (ratio >= 0.9 && ratio <= 1.1)
    return {
      level: "warn",
      text: ja
        ? `現地の ${dest.volts}V は、機器の ${ref}V より ${Math.abs(pct)}% ${pct > 0 ? "高い" : "低い"}です。たいていは使えますが、ドライヤーや炊飯器などの電熱機器は出力が定格の約 ${power}% になります（${pct > 0 ? "より熱くなり、電力も多く使います" : "熱が弱くなり、調理に時間がかかります"}）。`
        : en
        ? `The local ${dest.volts}V is ${Math.abs(pct)}% ${pct > 0 ? "higher" : "lower"} than the appliance's ${ref}V. It will probably work, but heating appliances such as hair dryers and rice cookers will run at about ${power}% of their rated power (${pct > 0 ? "hotter and using more electricity" : "less hot, so cooking takes longer"}).`
        : `當地 ${dest.volts}V 比電器的 ${ref}V ${pct > 0 ? "高" : "低"} ${Math.abs(pct)}%：多半能用，但吹風機、電鍋這類電熱器具功率會變成約 ${power}%（${pct > 0 ? "更熱、更耗電" : "比較不熱、煮比較久"}）。`,
      powerRatio: ratio * ratio,
    };
  if (ratio > 1.1)
    return {
      level: "no",
      text: ja
        ? `現地の ${dest.volts}V は、機器の ${ref}V よりかなり高く（+${pct}%）、そのまま差すと過電圧で故障するおそれがあります。降圧の変圧器を使ってください。`
        : en
        ? `The local ${dest.volts}V is far above the appliance's ${ref}V (+${pct}%). Plugging in directly can burn it out; use a step-down transformer.`
        : `當地 ${dest.volts}V 比電器的 ${ref}V 高太多（${pct}%）：直接插會過壓燒壞，要用降壓變壓器。`,
      powerRatio: ratio * ratio,
    };
  return {
    level: "no",
    text: ja
      ? `現地の ${dest.volts}V は、機器の ${ref}V よりかなり低く（${pct}%）、正常に動かない可能性が高いです。昇圧の変圧器が必要で、ワット数が足りるかも確認してください。`
      : en
      ? `The local ${dest.volts}V is far below the appliance's ${ref}V (${pct}%). It probably will not work properly; use a step-up transformer and check that its wattage is high enough.`
      : `當地 ${dest.volts}V 比電器的 ${ref}V 低太多（${pct}%）：多半無法正常運作，要用升壓變壓器，而且要看瓦數夠不夠。`,
    powerRatio: ratio * ratio,
  };
}

/** 頻率：電子式的充電器、電源供應器通常不受影響；馬達、時鐘、變壓器式的電器才有差 */
export function checkFrequency(label: HzLabel, dest: Destination, locale: Locale = "zh-Hant"): Verdict {
  const en = locale === "en";
  const ja = locale === "ja";
  if (label === "both" || dest.hz.includes(Number(label)))
    return {
      level: "ok",
      text: ja
        ? `${dest.hz.join("/")}Hz は機器と合っています（または機器が両方の周波数に対応しています）。`
        : en
        ? `${dest.hz.join("/")}Hz is compatible with the appliance (or it works on both frequencies).`
        : `${dest.hz.join("／")}Hz 跟電器相容（或電器兩種頻率都能用）。`,
    };
  return {
    level: "warn",
    text: ja
      ? `機器は ${label}Hz のみの表示で、現地は ${dest.hz.join("/")}Hz です。スマホやノートPCの充電器のような電子式の機器は、たいてい問題ありません。モーター・時計・トランス式のもの（扇風機・洗濯機・古いオーディオなど）は、回転数が合わなかったり過熱したりすることがあります。`
      : en
      ? `The appliance only lists ${label}Hz and the local supply is ${dest.hz.join("/")}Hz. Electronic devices such as phone and laptop chargers are usually fine; anything with a motor, clock or transformer (fans, washing machines, old stereos) may run at the wrong speed or overheat.`
      : `電器只標 ${label}Hz、當地是 ${dest.hz.join("／")}Hz：手機、筆電充電器這類電子式電器通常沒差；有馬達、時鐘、變壓器的（電風扇、洗衣機、老式音響）可能轉速不對或過熱。`,
  };
}

const RANK: Record<Level, number> = { ok: 0, warn: 1, no: 2 };
export const worst = (...vs: Verdict[]): Level => vs.reduce<Level>((w, v) => (RANK[v.level] > RANK[w] ? v.level : w), "ok");
