import { NextResponse, connection } from "next/server";
import { authorizeRadarApi, radarApiHeaders, radarApiJson } from "@/features/radar-data/lib/api-auth";
import { readPublicRadarCsv } from "@/features/radar-data/lib/radar-csv";
import { parseCsv } from "@/features/radar-data/lib/public-csv";

// 下載一個雷達 CSV（公開版欄位）：GET /api/v1/radar-data/2026-12-03-flights.csv，?format=json 回同一份欄位的 JSON。
// 檔名只認 YYYY-MM-DD-(flights|hourly).csv 與 daily-history.csv（readPublicRadarCsv 的白名單）。驗證與限流見 features/radar-data/lib/api-auth.ts。
const NUMERIC = new Set(["max_alt_ft", "max_gs_kt", "built_year", "aircraft_age_y", "delay_min", "khh_arrivals", "khh_departures", "wind_dir", "wind_kt", "visibility_m", "temp_c", "qnh", "aircraft", "commercial_aircraft", "peak_concurrent", "uptime_pct", "unique_aircraft", "polls", ...Array.from({ length: 24 }, (_, h) => `hour_peak_${String(h).padStart(2, "0")}`)]);

export async function GET(req: Request, ctx: { params: Promise<{ file: string }> }) {
  await connection();
  const auth = authorizeRadarApi(req);
  if ("error" in auth) return auth.error;
  const { file } = await ctx.params;
  const body = readPublicRadarCsv(file);
  if (!body) return radarApiJson({ error: "Not found" }, 404);
  const format = new URL(req.url).searchParams.get("format");
  if (format === "json") {
    const [columns = [], ...rows] = parseCsv(body.toString("utf8"));
    return radarApiJson({
      file, columns,
      rows: rows.map((r) => Object.fromEntries(columns.map((c, i) => [c, NUMERIC.has(c) && r[i] !== "" && Number.isFinite(Number(r[i])) ? Number(r[i]) : (r[i] ?? "")]))),
    }, 200);
  }
  if (format !== null && format !== "csv") return radarApiJson({ error: "format must be csv or json" }, 400);
  return new NextResponse(new Uint8Array(body), {
    headers: { ...radarApiHeaders, "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="radar-${file}"` },
  });
}
