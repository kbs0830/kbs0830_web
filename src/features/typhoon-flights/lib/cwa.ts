import { asArray, distanceToKhh, isRecord, num, type TyphoonInfo } from "@/features/typhoon-flights/lib/types";

// 中央氣象署開放資料的解析（純函式；fixtures 是 2026-12-12 用授權碼抓到的**真實回應**，沒有含授權碼）。
//   W-C0034-005「熱帶氣旋路徑」：records.TropicalCyclones.TropicalCyclone[]，每個有 CwaTyphoonName（中文名）、TyphoonName（英文）、
//     CwaTyNo（颱風編號，熱帶性低氣壓階段是空字串）、AnalysisData.Fix[]（實況，依時間排；最後一筆是最新）、ForecastData.Fix[]（預報——這頁不顯示、不用）。
//     ⚠️ 這個資料集在颱風結束後**不會馬上清掉**：2026-12-12 實測還留著 11/11 就結束的「查帕卡」（最後一筆實況是 31 天前）。
//     所以不能用「清單有東西」當「現在有颱風」——最新實況超過 CWA_ACTIVE_MAX_AGE_MS（24 小時）的視為已結束。
//   W-C0033-001「天氣特報（各縣市目前的警特報）」：records.location[]，每個縣市 hazardConditions.hazards[]，
//     hazard.info.phenomena（例「陸上強風」）、significance（特報／警報）、validTime。沒有警特報的縣市 hazards 是空陣列。
//     颱風警報的 phenomena 名稱沒有抓到過實例（抓的那天沒有颱風），所以用「phenomena 含『颱風』」判斷，涵蓋海上、陸上、海上陸上的寫法。

export const CWA_BASE = "https://opendata.cwa.gov.tw/api/v1/rest/datastore";
export const CWA_TRACKS_URL = `${CWA_BASE}/W-C0034-005?format=JSON`;
export const CWA_WARNINGS_URL = `${CWA_BASE}/W-C0033-001?format=JSON`;
/** 最新一筆實況距現在超過這麼久，就當這個颱風已經結束（氣象署颱風期間至少每 6 小時更新一次實況，24 小時留餘裕） */
export const CWA_ACTIVE_MAX_AGE_MS = 24 * 3_600_000;

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" ? v.trim() : null);

/** 氣象署颱風分級（風速 m/s）：輕度 17.2～32.6、中度 32.7～50.9、強烈 ≥51.0（氣象署「颱風強度分類」） */
export function cwaIntensity(windMs: number | null): string | null {
  if (windMs === null) return null;
  if (windMs >= 51) return "強烈颱風";
  if (windMs >= 32.7) return "中度颱風";
  if (windMs >= 17.2) return "輕度颱風";
  return null;
}

/** W-C0034-005 → 全部（含已結束的）熱帶氣旋；格式不對丟例外，沒有任何氣旋是 []。要不要算「現在」交給 isCwaActive */
export function parseCwaTracks(raw: unknown): TyphoonInfo[] {
  if (!isRecord(raw) || !isRecord(raw.records)) throw new Error("W-C0034-005 沒有 records");
  const tcs = isRecord(raw.records.TropicalCyclones) ? asArray(raw.records.TropicalCyclones.TropicalCyclone as unknown) : [];
  return tcs.filter(isRecord).map((tc, i) => {
    const fixes = asArray(isRecord(tc.AnalysisData) ? (tc.AnalysisData.Fix as unknown) : null).filter(isRecord);
    const last = fixes.toSorted((a, b) => Date.parse(String(a.DateTime)) - Date.parse(String(b.DateTime))).at(-1) ?? null;
    const tyNo = str(tc.CwaTyNo);
    const lat = num(last?.CoordinateLatitude);
    const lon = num(last?.CoordinateLongitude);
    const windMs = num(last?.MaxWindSpeed);
    const pred = asArray(last?.MovingPrediction as unknown).filter(isRecord).find((p) => p.lang === "zh-hant");
    const en = str(tc.TyphoonName);
    const zh = str(tc.CwaTyphoonName);
    return {
      source: "cwa" as const,
      id: `${str(tc.Year) ?? ""}-${en ?? i}`,
      name: zh ?? en ?? "（名稱未取得）",
      nameEn: en,
      number: tyNo,
      kind: tyNo ? ("typhoon" as const) : ("td" as const),
      at: str(last?.DateTime),
      lat,
      lon,
      pressureHpa: num(last?.Pressure),
      windMs,
      gustMs: num(last?.MaxGustSpeed),
      movement: str(pred?.value),
      intensity: tyNo ? cwaIntensity(windMs) : null,
      scale: null,
      distanceKm: distanceToKhh(lat, lon),
    };
  });
}

/** 最新實況在 24 小時內才算「現在活動中」 */
export function isCwaActive(t: TyphoonInfo, now: number): boolean {
  const at = t.at ? Date.parse(t.at) : NaN;
  return Number.isFinite(at) && now - at >= -3_600_000 && now - at <= CWA_ACTIVE_MAX_AGE_MS;
}

export interface Hazard {
  phenomena: string;
  significance: string;
  start: string | null;
  end: string | null;
}
export interface CountyHazards {
  county: string;
  hazards: Hazard[];
}

/** W-C0033-001 → 各縣市的警特報；格式不對丟例外（不能把壞掉當成「沒有警報」） */
export function parseCwaWarnings(raw: unknown): CountyHazards[] {
  if (!isRecord(raw) || !isRecord(raw.records) || !Array.isArray(raw.records.location)) throw new Error("W-C0033-001 沒有 records.location");
  return raw.records.location.filter(isRecord).map((loc) => ({
    county: str(loc.locationName) ?? "",
    hazards: asArray(isRecord(loc.hazardConditions) ? (loc.hazardConditions.hazards as unknown) : null)
      .filter(isRecord)
      .flatMap((h) => {
        const info = isRecord(h.info) ? h.info : {};
        const vt = isRecord(h.validTime) ? h.validTime : {};
        const phenomena = str(info.phenomena);
        return phenomena ? [{ phenomena, significance: str(info.significance) ?? "", start: str(vt.startTime), end: str(vt.endTime) }] : [];
      }),
  }));
}

export const typhoonHazards = (c: CountyHazards) => c.hazards.filter((h) => h.phenomena.includes("颱風"));
