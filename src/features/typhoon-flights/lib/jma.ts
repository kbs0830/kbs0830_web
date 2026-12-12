import { asArray, distanceToKhh, isRecord, num, type TyphoonInfo } from "@/features/typhoon-flights/lib/types";

// 日本氣象廳 bosai 台風資料的解析（純函式，單元測試用 data/fixtures）。
//   targetTc.json：現在「活動中」的熱帶氣旋清單，沒有颱風時是 []。例（2024-09-01 的真實回應）：
//     [{"tropicalCyclone":"TC2413","typhoonNumber":"2411","category":"TS","issue":"2024-09-01T22:25:00+09:00"}, …]
//   <TC 編號>/specifications.json：該颱風的實況＋預報表。欄位名照氣象廳自己的網頁程式（bosai/map.html 的 typhoon 區塊）讀的寫：
//     part==="title" 那筆有 typhoonNumber、name{jp,en}；advancedHours===0 是實況，裡面有 category、scale、intensity、
//     position{deg:[緯度,經度]}、course、speed{"km/h"}、pressure、maximumWind{sustained{"m/s"},gust{"m/s"}}。
//   ⚠️ 氣象廳只在颱風活動期間提供 specifications.json（結束後 404），沒有辦法抓到過去颱風的真實回應當 fixture：
//   fixtures/jma-specifications-typhoon.json 是照上面的欄位名**自己組的**，不是氣象廳的原始檔；
//   所以 parseSpecifications 讀不到的欄位一律給 null、不丟例外——位置讀不到時畫面仍會顯示「氣象廳正在追蹤 N 號」，只是少了位置與距離。

export interface TargetTc {
  id: string; // TC2413
  typhoonNumber: string | null; // "2411"（熱帶低氣壓是英文字母）
  category: string; // TY／STS／TS／TD
  issue: string | null;
}

export const JMA_TARGET_URL = "https://www.jma.go.jp/bosai/typhoon/data/targetTc.json";
export const jmaSpecUrl = (id: string) => `https://www.jma.go.jp/bosai/typhoon/data/${id}/specifications.json`;

/** targetTc.json → 清單；格式不是陣列（例如維護中的 HTML）就丟例外，不當成「沒有颱風」 */
export function parseTargetTc(raw: unknown): TargetTc[] {
  if (!Array.isArray(raw)) throw new Error("targetTc.json 不是陣列");
  return raw.flatMap((r) => {
    if (!isRecord(r) || typeof r.tropicalCyclone !== "string") return [];
    return [
      {
        id: r.tropicalCyclone,
        typhoonNumber: typeof r.typhoonNumber === "string" ? r.typhoonNumber : null,
        category: typeof r.category === "string" ? r.category : "",
        issue: typeof r.issue === "string" ? r.issue : null,
      },
    ];
  });
}

const isNumberedTyphoon = (t: TargetTc) => t.category !== "TD" && /^\d{4}$/.test(t.typhoonNumber ?? "");

/** 氣象廳的編號是 YYNN（2411＝2024 年第 11 號），畫面只要 11 */
const serial = (n: string | null) => (n && /^\d{4}$/.test(n) ? String(Number(n.slice(2))) : null);

function pick(v: unknown, ...path: string[]): unknown {
  let cur: unknown = v;
  for (const k of path) {
    if (!isRecord(cur)) return null;
    cur = cur[k];
  }
  return cur;
}
const str = (v: unknown): string | null => (typeof v === "string" && v.trim() !== "" && v !== "-" ? v : null);

/** specifications.json → TyphoonInfo。細節讀不到就留 null（見檔頭說明） */
export function parseSpecifications(raw: unknown, target: TargetTc): TyphoonInfo {
  const rows = asArray(raw as unknown[]).filter(isRecord);
  const title = rows.find((r) => r.part === "title");
  const now0 = rows.find((r) => Number(r.advancedHours) === 0);
  const lat = num(asArray(pick(now0, "position", "deg") as unknown[])[0]);
  const lon = num(asArray(pick(now0, "position", "deg") as unknown[])[1]);
  const typhoon = isNumberedTyphoon(target);
  const nameEn = str(pick(title, "name", "en")) ?? str(pick(now0, "name", "en"));
  const speedKmh = num(pick(now0, "speed", "km/h"));
  const course = str(pick(now0, "course"));
  const speedNote = str(pick(now0, "speed", "note", "jp"));
  const intensity = str(pick(now0, "intensity"));
  const scale = str(pick(now0, "scale"));
  return {
    source: "jma",
    id: target.id,
    name: nameEn ?? (typhoon ? "（名稱未取得）" : "熱帶低氣壓"),
    nameEn,
    number: typhoon ? serial(target.typhoonNumber) : null,
    kind: typhoon ? "typhoon" : "td",
    at: str(pick(now0, "validtime", "JST")) ?? target.issue,
    lat,
    lon,
    pressureHpa: num(pick(now0, "pressure")),
    windMs: num(pick(now0, "maximumWind", "sustained", "m/s")),
    gustMs: num(pick(now0, "maximumWind", "gust", "m/s")),
    movement: speedNote ? `${course && course !== "不定" ? course : ""}${speedNote}` : course && course !== "不定" && speedKmh !== null ? `${course}　時速 ${speedKmh} 公里` : speedKmh !== null ? `時速 ${speedKmh} 公里` : null,
    intensity: intensity && intensity !== "-" ? intensity : null,
    scale: scale && scale !== "-" ? scale : null,
    distanceKm: distanceToKhh(lat, lon),
  };
}

/** 只有 targetTc 一筆、拿不到細節時的最小版本 */
export const fromTargetOnly = (target: TargetTc): TyphoonInfo => parseSpecifications([], target);
