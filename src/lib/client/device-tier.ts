// 手機 Hero 背景要不要降級（2026-12-07，首頁改版第二批 #6）：只在瀏覽器用。
// low＝太低階，不跑 Canvas 動畫、改靜態漸層＋月相；mid＝照畫但 DPR 上限 1；high＝照舊（DPR 上限 2）。
// 判斷：deviceMemory（Chrome／Android 才有，單位 GB、已被瀏覽器捨入成 0.25～8）、hardwareConcurrency（核心數）。
// 兩個都不是精準的效能指標，所以另外有「實測掉幀」那層（HeroSceneLite 量 rAF 間隔，太慢就呼叫 onSlow 退回 low）。
// 測試／除錯：網址加 ?hero=static（強制 low）、?hero=lite（強制 high，不降級）。
export type DeviceTier = "low" | "mid" | "high";

export function deviceTier(): DeviceTier {
  const forced = new URLSearchParams(location.search).get("hero");
  if (forced === "static") return "low";
  if (forced === "lite") return "high";
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  const cores = navigator.hardwareConcurrency || 8;
  if (memory <= 2 || cores <= 4) return "low";
  if (memory <= 4 || cores <= 6) return "mid";
  return "high";
}
