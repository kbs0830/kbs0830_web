import raw from "../../../../public/data/airports.json";

// 機場代碼 → 座標（2026-12-13，MCP 的 airport_distance 工具用）。跟工具頁（瀏覽器下載 /data/airports.json）同一份資料，OurAirports 公共領域，約 3,200 個有定期航班的機場。
type Row = [iata: string, name: string, city: string, country: string, lat: number, lon: number];
const rows = (raw as unknown as { airports: Row[] }).airports;
const byCode = new Map(rows.map((r) => [r[0], r]));

export interface AirportRow {
  code: string;
  name: string;
  city: string;
  country: string;
  lat: number;
  lon: number;
}

/** 三碼 IATA（不分大小寫）；找不到回 null */
export function airportByCode(code: string): AirportRow | null {
  const r = byCode.get(code.trim().toUpperCase());
  return r ? { code: r[0], name: r[1], city: r[2], country: r[3], lat: r[4], lon: r[5] } : null;
}
