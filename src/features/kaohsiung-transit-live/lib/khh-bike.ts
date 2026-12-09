// 高雄 YouBike 即時（2026-12-06，/tools/kaohsiung-transit-live）：純函式，伺服器、瀏覽器、單元測試共用。
// 資料：站名座標在 khh-bike-stations.json（scripts/build-khh-youbike-stations.mjs 抓好的，執行時不打）；
// 可借可還是 TDX /v2/Bike/Availability/City/Kaohsiung（features/kaohsiung-transit-live/lib/kaohsiung-live.ts，全市一次、快取 3 分鐘）。
// TDX 的 ServiceStatus：0＝停止營運、1＝正常、2＝暫停；缺欄位的站一律當「沒資料」，不猜成有車。
import stationsJson from "../data/khh-bike-stations.json";

export type BikeStation = { id: string; name: string; lat: number | null; lon: number | null; cap: number };
export const BIKE_STATIONS: BikeStation[] = (stationsJson as [string, string, number | null, number | null, number][]).map(([id, name, lat, lon, cap]) => ({ id, name, lat, lon, cap }));
const STATION_BY_ID = new Map(BIKE_STATIONS.map((s) => [s.id, s]));

/** 一站的即時數字：rent＝可借、ret＝可還；status＝TDX ServiceStatus（沒給＝null） */
export type BikeAvail = { id: string; rent: number; ret: number; status: number | null };
export type BikeSnapshot = { rows: BikeAvail[]; /** 資料本身的更新時間（ms）；來源沒給就是抓取時間 */ updatedAt: number };

const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

/** TDX 原始回應 → 精簡列。缺 StationID 的丟掉；數字缺欄位的站 status 設 null（之後分到「沒資料」），不當成 0 */
export function parseBikeAvail(raw: unknown, now = Date.now()): BikeSnapshot {
  const rows: BikeAvail[] = [];
  let updatedAt = 0;
  if (Array.isArray(raw)) {
    for (const r of raw as Record<string, unknown>[]) {
      if (!r || typeof r !== "object" || typeof r.StationID !== "string") continue;
      const rent = num(r.AvailableRentBikes);
      const ret = num(r.AvailableReturnBikes);
      const st = typeof r.ServiceStatus === "number" ? r.ServiceStatus : null;
      rows.push({ id: r.StationID, rent: rent ?? 0, ret: ret ?? 0, status: rent === null || ret === null ? null : st });
      const t = typeof r.UpdateTime === "string" ? Date.parse(r.UpdateTime) : NaN;
      if (Number.isFinite(t) && t > updatedAt) updatedAt = t;
    }
  }
  return { rows, updatedAt: updatedAt || now };
}

export type BikeState = "has" | "empty" | "full" | "stopped" | "unknown";
/** has＝有車可借；empty＝營運中但沒車；full＝有車但車柱滿了（不能還）；stopped＝停止／暫停營運；unknown＝沒資料 */
export function bikeState(a: BikeAvail | undefined): BikeState {
  if (!a || a.status === null) return "unknown";
  if (a.status !== 1) return "stopped";
  if (a.rent === 0) return "empty";
  if (a.ret === 0) return "full";
  return "has";
}
export const STATE_LABEL: Record<BikeState, string> = { has: "有車", empty: "沒車了", full: "車位滿了", stopped: "暫停營運", unknown: "沒資料" };

export type BikeSummary = { total: number; hasBike: number; empty: number; full: number; stopped: number; unknown: number; bikes: number };
/** 全市彙總。hasBike 含「有車但滿了」（可借就算有車）；bikes＝營運中各站可借總數 */
export function summarizeBikes(rows: BikeAvail[]): BikeSummary {
  const s: BikeSummary = { total: rows.length, hasBike: 0, empty: 0, full: 0, stopped: 0, unknown: 0, bikes: 0 };
  for (const a of rows) {
    const st = bikeState(a);
    if (st === "has" || st === "full") {
      s.hasBike++;
      s.bikes += a.rent;
      if (st === "full") s.full++;
    } else if (st === "empty") s.empty++;
    else if (st === "stopped") s.stopped++;
    else s.unknown++;
  }
  return s;
}

/** 第一屏那句話 */
export function bikeHeadline(s: BikeSummary): string {
  if (s.total === 0) return "YouBike 的即時資料暫時讀不到。";
  const tail = [s.empty > 0 ? `${s.empty} 站空了` : "", s.stopped > 0 ? `${s.stopped} 站暫停營運` : ""].filter(Boolean);
  return `現在高雄全市 ${s.hasBike} 站有車可借（共 ${s.bikes} 輛）${tail.length ? `，${tail.join("、")}` : ""}。`;
}

export type RankedStation = { id: string; name: string; rent: number; ret: number; cap: number };
/** 可借排行：只排營運中的站（停止營運的站 0 輛不是「最少」，是沒營運）。desc＝多→少；同數字依站名排，結果穩定 */
export function rankByRent(rows: BikeAvail[], desc: boolean, limit = 20): RankedStation[] {
  const out: RankedStation[] = [];
  for (const a of rows) {
    if (a.status !== 1) continue;
    const st = STATION_BY_ID.get(a.id);
    if (!st) continue;
    out.push({ id: a.id, name: st.name, rent: a.rent, ret: a.ret, cap: st.cap });
  }
  out.sort((x, y) => (desc ? y.rent - x.rent : x.rent - y.rent) || x.name.localeCompare(y.name, "zh-Hant") || x.id.localeCompare(y.id));
  return out.slice(0, limit);
}

/** 近距離「離我最近」用：座標只在瀏覽器比對，不送伺服器 */
export type NearRow = { id: string; name: string; lat: number; lon: number; rent: number; ret: number; status: number | null };
export function nearRows(snap: BikeSnapshot): NearRow[] {
  const out: NearRow[] = [];
  for (const a of snap.rows) {
    const st = STATION_BY_ID.get(a.id);
    if (!st || st.lat === null || st.lon === null) continue;
    out.push({ id: a.id, name: st.name, lat: st.lat, lon: st.lon, rent: a.rent, ret: a.ret, status: a.status });
  }
  return out;
}

/** 兩點大圓距離（公尺） */
export function distanceM(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

/** 離某點最近、而且現在「有車可借」（營運中、可借 ≥ 1）的前 n 站。最遠不超過 maxM（預設 3 公里），超過就是空陣列：人在高雄以外 */
export function nearestWithBikes(rows: NearRow[], lat: number, lon: number, n = 5, maxM = 3000): (NearRow & { m: number })[] {
  return rows
    .filter((r) => r.status === 1 && r.rent > 0)
    .map((r) => ({ ...r, m: distanceM(lat, lon, r.lat, r.lon) }))
    .filter((r) => r.m <= maxM)
    .toSorted((a, b) => a.m - b.m)
    .slice(0, n);
}

/** 公尺 → 「120 公尺」「1.4 公里」 */
export const distanceText = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} 公尺` : `${(m / 1000).toFixed(1)} 公里`);

// ── 熱門地點 ──
// 清單寫在程式裡、每個附理由。match 是「站名包含這段字」，站名取自 khh-bike-stations.json；單元測試保證每一項都對得到至少一站，
// 改名或撤站時測試會紅，不會悄悄變成空的。
export type SpotGroup = "campus" | "metro" | "sight";
export type Spot = { key: string; group: SpotGroup; name: string; reason: string; match: string[]; /** 對應捷運站號（有的話頁面連到捷運概況） */ metro?: string };
export const SPOT_GROUPS: Record<SpotGroup, string> = { campus: "高科大各校區", metro: "主要捷運站", sight: "駁二與景點" };

export const HOT_SPOTS: Spot[] = [
  { key: "nkust1", group: "campus", name: "高科大 第一校區（楠梓）", reason: "高科大最大的校區，離捷運楠梓加工區站還有一段路，騎車最常見的接駁。", match: ["高雄科技大學第一校區", "高雄科大第一"] },
  { key: "nkust-jg", group: "campus", name: "高科大 建工校區", reason: "三民區建工路。站名只叫「高雄科技大學東北側」，容易找不到，所以特別列出。", match: ["高雄科技大學東北側"] },
  { key: "nkust-qj", group: "campus", name: "高科大 旗津校區", reason: "旗津半島上，沒有捷運，渡輪下船後靠單車最方便。", match: ["高雄科技大學旗津校區"] },
  { key: "formosa", group: "metro", name: "捷運美麗島站", reason: "紅橘線交會、全市最大的轉乘站，出口最多。", match: ["捷運美麗島站"], metro: "R10" },
  { key: "kaohsiung-sta", group: "metro", name: "高雄車站（捷運 R11）", reason: "台鐵、捷運紅線在這裡接上，通勤與觀光客都多。", match: ["高雄車站"], metro: "R11" },
  { key: "sanduo", group: "metro", name: "捷運三多商圈站", reason: "紅橘線以外的另一個大轉乘點（環狀輕軌旁）、商圈人潮多。", match: ["捷運三多商圈站"], metro: "R8" },
  { key: "arena", group: "metro", name: "捷運巨蛋站", reason: "高雄巨蛋活動日人潮集中，也是左營方向的轉運點。", match: ["捷運巨蛋站"], metro: "R14" },
  { key: "zuoying", group: "metro", name: "高鐵左營站", reason: "高鐵、台鐵、捷運三鐵共站，南下北上的人都在這裡換乘。", match: ["高鐵左營站", "臺鐵新左營站"], metro: "R16" },
  { key: "pier2", group: "sight", name: "駁二藝術特區", reason: "高雄最熱門的觀光點之一，假日單車租借需求高。", match: ["駁二藝術特區", "輕軌駁二蓬萊站", "輕軌真愛碼頭站"] },
  { key: "dream-mall", group: "sight", name: "夢時代", reason: "大型購物中心，離輕軌與捷運都有段距離，常有人借車過去。", match: ["夢時代購物中心"] },
  { key: "exhibit", group: "sight", name: "高雄展覽館", reason: "展覽、演唱會日的人潮點。", match: ["高雄展覽館"] },
  { key: "sizihwan", group: "sight", name: "西子灣風景區", reason: "看夕陽的熱門地點，中山大學旁，沿海單車道的一端。", match: ["西子灣風景區"] },
];

export type SpotStatus = { spot: Spot; stations: { id: string; name: string; rent: number; ret: number; state: BikeState }[]; rent: number; hasData: boolean };
/** 每個熱門地點的站況：把站名符合的站加總。找不到站（清單過期）hasData=false，頁面寫「查不到站」不假裝 0 */
export function spotStatuses(rows: BikeAvail[], spots: Spot[] = HOT_SPOTS, stations: BikeStation[] = BIKE_STATIONS): SpotStatus[] {
  const byId = new Map(rows.map((a) => [a.id, a]));
  return spots.map((spot) => {
    const list = stations
      .filter((s) => spot.match.some((m) => s.name.includes(m)))
      .map((s) => {
        const a = byId.get(s.id);
        return { id: s.id, name: s.name, rent: a?.rent ?? 0, ret: a?.ret ?? 0, state: bikeState(a) };
      });
    const known = list.filter((x) => x.state !== "unknown");
    return { spot, stations: list, rent: known.filter((x) => x.state === "has" || x.state === "full").reduce((n, x) => n + x.rent, 0), hasData: known.length > 0 };
  });
}
