import { connection } from "next/server";
import { authorizeRadarApi, radarApiJson } from "@/lib/radar-data/api-auth";
import { listPublicRadarCsv, publicDailyHistoryFile } from "@/lib/admin/radar-csv";
import { RADAR_CSV_KEEP_DAYS } from "@/lib/admin/radar-csv";

// 雷達 CSV 檔案清單（JSON）。給 @nkust.edu.tw 帳號在 /radar-data 產生的個人金鑰用：Authorization: Bearer <金鑰>。
// 不在公開 API 文件（/developers、openapi.json）裡。只有公開版欄位，沒有接收器位置相關資料。
export async function GET(req: Request) {
  await connection();
  const auth = authorizeRadarApi(req);
  if ("error" in auth) return auth.error;
  const origin = new URL(req.url).origin;
  const files = listPublicRadarCsv().map((f) => ({
    name: f.name, date: f.date, kind: f.kind, bytes: f.bytes, updated: new Date(f.mtimeMs).toISOString(),
    csv: `${origin}/api/v1/radar-data/${f.name}`, json: `${origin}/api/v1/radar-data/${f.name}?format=json`,
  }));
  // 每日歷史（11/21 起的每日統計，一個檔、不受 keepDays 限制）放最前面
  const h = publicDailyHistoryFile();
  const history = h ? [{
    name: h.name, date: null, kind: "daily", bytes: h.bytes, updated: new Date(h.mtimeMs).toISOString(),
    csv: `${origin}/api/v1/radar-data/${h.name}`, json: `${origin}/api/v1/radar-data/${h.name}?format=json`,
  }] : [];
  return radarApiJson({ keepDays: RADAR_CSV_KEEP_DAYS, files: [...history, ...files] }, 200);
}
