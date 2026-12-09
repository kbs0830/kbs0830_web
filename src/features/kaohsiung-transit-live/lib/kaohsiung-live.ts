import "server-only";
import { tdxCached } from "@/shared/tdx/client";
import { parseBikeAvail, type BikeSnapshot } from "@/features/kaohsiung-transit-live/lib/khh-bike";
import { parseLiveBoard, type MetroSnapshot } from "@/features/kaohsiung-transit-live/lib/khh-metro";

// 高雄捷運／輕軌／YouBike 即時資料載入（2026-12-06，/tools/kaohsiung-transit-live 與 /api/transit/kaohsiung-bikes 共用）。
// TDX 用量（整把金鑰全站共用，每分鐘 5 次，shared/tdx/client.ts 本站上限 4）：
//   捷運 LiveBoard/KRTC  快取 5 分鐘  → 0.20 次／分
//   YouBike Availability 快取 3 分鐘  → 0.33 次／分
//   輕軌 LiveBoard/KLRT  快取 10 分鐘 → 0.10 次／分（輕軌只是附帶，概況不需要更頻繁）
//   合計約 0.63 次／分（只有「頁面有人看」才會打：沒人來就一次都不打）。
// 失敗：tdxCached 給上一次成功的資料（stale=true），完全沒有過才回 null，頁面顯示「暫時讀不到」。
// YouBike 站名與座標不在這裡抓：建置腳本 scripts/build-khh-youbike-stations.mjs 存成檔案，執行時只打可借可還這一支。

export const METRO_TTL_MS = 5 * 60_000;
export const LRT_TTL_MS = 10 * 60_000;
export const BIKE_TTL_MS = 3 * 60_000;

export const loadMetro = () => tdxCached<unknown, MetroSnapshot>("khh-metro", METRO_TTL_MS, "/v2/Rail/Metro/LiveBoard/KRTC", (raw) => parseLiveBoard(raw));
export const loadLrt = () => tdxCached<unknown, MetroSnapshot>("khh-lrt", LRT_TTL_MS, "/v2/Rail/Metro/LiveBoard/KLRT", (raw) => parseLiveBoard(raw));
export const loadBikes = () => tdxCached<unknown, BikeSnapshot>("khh-bike", BIKE_TTL_MS, "/v2/Bike/Availability/City/Kaohsiung", (raw) => {
  const snap = parseBikeAvail(raw);
  // 空陣列＝來源壞了（高雄不可能 0 站）：丟例外讓 tdxCached 給上一次的資料，不要把「空」存進快取
  if (snap.rows.length < 100) throw new Error("YouBike 回應站數太少");
  return snap;
});
