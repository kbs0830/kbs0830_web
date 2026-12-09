import { connection } from "next/server";
import { authorizeRadarApi, radarApiJson } from "@/features/radar-data/lib/api-auth";
import { listPublicHistory, listPublicRadarCsv, publicDailyHistoryFile, publicHistoryDaily } from "@/features/radar-data/lib/radar-csv";
import { HISTORY_SOURCE } from "@/features/radar-data/lib/history";
import { RADAR_CSV_KEEP_DAYS } from "@/features/radar-data/lib/radar-csv";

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
  // adsb.lol 歷史回補（高雄周邊、UTC 日、不是自家接收器）：source 欄位＋授權寫在回應裡
  const hd = publicHistoryDaily();
  const mk = (f: { name: string; bytes: number; mtimeMs: number }, date: string | null, kind: string) => ({
    name: f.name, date, kind, bytes: f.bytes, updated: new Date(f.mtimeMs).toISOString(),
    csv: `${origin}/api/v1/radar-data/${f.name}`, json: `${origin}/api/v1/radar-data/${f.name}?format=json`,
  });
  const historyFiles = [...(hd ? [mk(hd, null, "history-daily")] : []), ...listPublicHistory().map((f) => mk(f, f.date, "history-flights"))];
  return radarApiJson({ keepDays: RADAR_CSV_KEEP_DAYS, files: [...history, ...files], historyFiles, historySource: { ...HISTORY_SOURCE, note: "Third-party data (not my own receiver): Kaohsiung-area aircraft from adsb.lol public history, UTC dates and times, ODbL 1.0 — attribute adsb.lol and share alike." } }, 200);
}
