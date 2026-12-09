// ADS-B／二次雷達的轉頻碼（squawk，4 位數、每位只會是 0–7，共 4,096 個）解讀（2026-11-30）。
// 只放「有查到出處、各來源一致」的代碼：
//   - 7500 劫機（非法干擾）、7600 無線電通訊失效、7700 一般緊急狀況：ICAO 標準，全世界通用
//   - 1200 美國／加拿大的 VFR（目視飛行、沒有管制員指派代碼）
//   - 7400 美國：失去控制連結的無人機
//   - 7000 多數歐洲國家的 VFR 常用代碼（來源是航空教學文章與維基的各國代碼表，沒找到原始規範，所以標「常見」）
// 其他代碼（軍用、各國自訂、管制員臨時指派的 0001～7777）不在這裡：各國自行分配，彼此幾乎沒有共通性，
// 沒有查證過的用途不寫，只回答「不是常見的特殊代碼」。

// 英文版（2026-12-02）：每筆多 nameEn／detailEn／regionEn；parseSquawk 多一個 locale 參數（預設中文）
import type { Locale } from "@/shared/i18n/config";

export type SquawkKind = "emergency" | "vfr" | "other";
export interface SquawkInfo {
  code: string;
  kind: SquawkKind;
  name: string;
  detail: string;
  /** 「哪個地區」；ICAO 標準的寫「全世界」 */
  region: string;
  nameEn: string;
  detailEn: string;
  regionEn: string;
}

export const SQUAWKS: SquawkInfo[] = [
  { code: "7500", kind: "emergency", name: "劫機（非法干擾）", detail: "機組被劫持或遭受非法干擾時設定。通常機長不會用無線電說，只靠設定代碼讓管制員知道。", region: "全世界（ICAO）", nameEn: "Hijacking (unlawful interference)", detailEn: "Set when the crew is being hijacked or is under unlawful interference. The pilot usually does not say so on the radio; the code alone tells the controller.", regionEn: "Worldwide (ICAO)" },
  { code: "7600", kind: "emergency", name: "無線電通訊失效", detail: "飛機收不到或發不出無線電時設定，管制員會知道這架飛機聽不到指示，按照失去通訊的程序處理。", region: "全世界（ICAO）", nameEn: "Radio communication failure", detailEn: "Set when the aircraft cannot receive or transmit by radio. Controllers know it cannot hear instructions and follow lost-communication procedures.", regionEn: "Worldwide (ICAO)" },
  { code: "7700", kind: "emergency", name: "一般緊急狀況", detail: "機械故障、醫療急症、燃油不足等任何緊急狀況。雷達畫面上會直接亮起警示，管制員優先處理。", region: "全世界（ICAO）", nameEn: "General emergency", detailEn: "Any emergency: a mechanical fault, a medical emergency, low fuel. It lights up as an alert on the radar screen and controllers handle it first.", regionEn: "Worldwide (ICAO)" },
  { code: "1200", kind: "vfr", name: "VFR 目視飛行", detail: "小飛機用目視飛行、沒有跟管制員要求飛航服務、也沒被指派代碼時的預設代碼。", region: "美國、加拿大", nameEn: "VFR (visual flight rules)", detailEn: "The default code for light aircraft flying by sight, with no air traffic service requested and no code assigned by a controller.", regionEn: "United States, Canada" },
  { code: "7000", kind: "vfr", name: "VFR 目視飛行（常見）", detail: "多數歐洲國家目視飛行時的常用代碼，作用跟美國的 1200 類似。", region: "多數歐洲國家（常見）", nameEn: "VFR (visual flight rules, common)", detailEn: "The usual code for visual flights in most European countries, with a role similar to 1200 in the US.", regionEn: "Most European countries (common)" },
  { code: "7400", kind: "other", name: "無人機失去控制連結", detail: "美國保留給「失去控制連結」的無人機。", region: "美國", nameEn: "Drone lost control link", detailEn: "Reserved in the United States for drones that have lost their control link.", regionEn: "United States" },
];

export const EMERGENCY_CODES = SQUAWKS.filter((s) => s.kind === "emergency");

export type ParsedSquawk = { ok: true; code: string; info: SquawkInfo | null } | { ok: false; error: string };

export function parseSquawk(input: string, locale: Locale = "zh-Hant"): ParsedSquawk {
  const en = locale === "en";
  const s = input.trim();
  if (!s) return { ok: false, error: en ? "Enter a 4-digit squawk code" : "請輸入 4 位數的轉頻碼" };
  if (!/^\d+$/.test(s)) return { ok: false, error: en ? "A squawk code is digits only" : "轉頻碼只有數字" };
  if (s.length !== 4) return { ok: false, error: en ? `It must be exactly 4 digits (you entered ${s.length})` : `要剛好 4 位數（你輸入了 ${s.length} 位）` };
  if (/[89]/.test(s)) return { ok: false, error: en ? "Squawk codes are octal: every digit is 0–7, so there is no 8 or 9" : "轉頻碼是 8 進位，每一位只會是 0～7，不會有 8 或 9" };
  return { ok: true, code: s, info: SQUAWKS.find((x) => x.code === s) ?? null };
}
