// 產生 src/features/kaohsiung-transit-live/data/khh-bike-stations.json：高雄 YouBike 站名與座標（2026-12-06，/tools/kaohsiung-transit-live）。
// 端點：GET /v2/Bike/Station/City/Kaohsiung（1 次呼叫）。站點很少變，所以在建置時抓成檔案，執行時只打「可借可還」那支。
// 金鑰：scripts/lib/tdx.mjs 讀 .env.local；金鑰與 token 不印出來。用法：node scripts/build-khh-youbike-stations.mjs
// 輸出每站一列 [站號 StationID, 站名（去掉 "YouBike2.0_"）, 緯度, 經度, 車柱數]，依站號排序，方便 git diff。
import fs from "node:fs";
import path from "node:path";
import { tdxGet } from "./lib/tdx.mjs";

const OUT = path.join(import.meta.dirname, "..", "src", "features", "kaohsiung-transit-live", "data", "khh-bike-stations.json");
const list = await tdxGet("/v2/Bike/Station/City/Kaohsiung");
if (!Array.isArray(list) || list.length < 500) throw new Error(`站數不對：${list?.length}`);

const rows = [];
for (const s of list) {
  const lat = s.StationPosition?.PositionLat;
  const lon = s.StationPosition?.PositionLon;
  const name = String(s.StationName?.Zh_tw ?? "").replace(/^YouBike\s*2\.0_/, "").trim();
  // 座標在高雄附近（緯 22～23.5、經 120～121）才收，其餘視為資料有誤；沒座標的站仍收（排行用得到、只是不能算距離）
  const okPos = typeof lat === "number" && typeof lon === "number" && lat > 22 && lat < 23.5 && lon > 120 && lon < 121;
  if (!s.StationID || !name) continue;
  rows.push([String(s.StationID), name, okPos ? Number(lat.toFixed(5)) : null, okPos ? Number(lon.toFixed(5)) : null, Number(s.BikesCapacity) || 0]);
}
rows.sort((a, b) => a[0].localeCompare(b[0]));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, JSON.stringify(rows) + "\n");
console.log(`寫入 ${rows.length} 站（原始 ${list.length}）→ ${path.relative(process.cwd(), OUT)}`);
