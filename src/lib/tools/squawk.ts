// ADS-B／二次雷達的轉頻碼（squawk，4 位數、每位只會是 0–7，共 4,096 個）解讀（2026-11-30）。
// 只放「有查到出處、各來源一致」的代碼：
//   - 7500 劫機（非法干擾）、7600 無線電通訊失效、7700 一般緊急狀況：ICAO 標準，全世界通用
//   - 1200 美國／加拿大的 VFR（目視飛行、沒有管制員指派代碼）
//   - 7400 美國：失去控制連結的無人機
//   - 7000 多數歐洲國家的 VFR 常用代碼（來源是航空教學文章與維基的各國代碼表，沒找到原始規範，所以標「常見」）
// 其他代碼（軍用、各國自訂、管制員臨時指派的 0001～7777）不在這裡：各國自行分配，彼此幾乎沒有共通性，
// 沒有查證過的用途不寫，只回答「不是常見的特殊代碼」。

export type SquawkKind = "emergency" | "vfr" | "other";
export interface SquawkInfo {
  code: string;
  kind: SquawkKind;
  name: string;
  detail: string;
  /** 「哪個地區」；ICAO 標準的寫「全世界」 */
  region: string;
}

export const SQUAWKS: SquawkInfo[] = [
  { code: "7500", kind: "emergency", name: "劫機（非法干擾）", detail: "機組被劫持或遭受非法干擾時設定。通常機長不會用無線電說，只靠設定代碼讓管制員知道。", region: "全世界（ICAO）" },
  { code: "7600", kind: "emergency", name: "無線電通訊失效", detail: "飛機收不到或發不出無線電時設定，管制員會知道這架飛機聽不到指示，按照失去通訊的程序處理。", region: "全世界（ICAO）" },
  { code: "7700", kind: "emergency", name: "一般緊急狀況", detail: "機械故障、醫療急症、燃油不足等任何緊急狀況。雷達畫面上會直接亮起警示，管制員優先處理。", region: "全世界（ICAO）" },
  { code: "1200", kind: "vfr", name: "VFR 目視飛行", detail: "小飛機用目視飛行、沒有跟管制員要求飛航服務、也沒被指派代碼時的預設代碼。", region: "美國、加拿大" },
  { code: "7000", kind: "vfr", name: "VFR 目視飛行（常見）", detail: "多數歐洲國家目視飛行時的常用代碼，作用跟美國的 1200 類似。", region: "多數歐洲國家（常見）" },
  { code: "7400", kind: "other", name: "無人機失去控制連結", detail: "美國保留給「失去控制連結」的無人機。", region: "美國" },
];

export const EMERGENCY_CODES = SQUAWKS.filter((s) => s.kind === "emergency");

export type ParsedSquawk = { ok: true; code: string; info: SquawkInfo | null } | { ok: false; error: string };

export function parseSquawk(input: string): ParsedSquawk {
  const s = input.trim();
  if (!s) return { ok: false, error: "請輸入 4 位數的轉頻碼" };
  if (!/^\d+$/.test(s)) return { ok: false, error: "轉頻碼只有數字" };
  if (s.length !== 4) return { ok: false, error: `要剛好 4 位數（你輸入了 ${s.length} 位）` };
  if (/[89]/.test(s)) return { ok: false, error: "轉頻碼是 8 進位，每一位只會是 0～7，不會有 8 或 9" };
  return { ok: true, code: s, info: SQUAWKS.find((x) => x.code === s) ?? null };
}
