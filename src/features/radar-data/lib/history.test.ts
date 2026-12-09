import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseCsv } from "@/features/radar-data/lib/public-csv";
import { PUBLIC_COLUMNS } from "@scripts/lib/radar-flights.js";
import { isHistoryName, listHistoryFiles, readHistoryCsv } from "@/features/radar-data/lib/history";
import { listPublicHistory, readPublicRadarCsv } from "@/features/radar-data/lib/radar-csv";

// adsb.lol 歷史回補檔：白名單、公開版欄位（含 source）、不給位置類欄位
const HEAD = "first_seen,last_seen,duration_s,icao24,callsign,registration,aircraft_type,airline_icao,airline_name,operator,origin_iata,destination_iata,origin_icao,destination_icao,max_alt_ft,min_alt_ft,max_gs_kt,reports,squawk,source\r\n";
const ROW = "2026-12-01T03:04:05Z,2026-12-01T03:20:00Z,955,8990ab,CAL123,B-18901,A333,CAL,,China Airlines,,,,,12000,450,250,99,1234,adsb.lol\r\n";
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-history-"));
fs.writeFileSync(path.join(dir, "2026-12-01-flights.csv"), "\uFEFF" + HEAD + ROW);
fs.writeFileSync(path.join(dir, "daily-history.csv"), "\uFEFFdate,unique_aircraft,source\r\n2026-12-01,5,adsb.lol\r\n");
afterEach(() => vi.unstubAllEnvs());

describe("radar-history 白名單與公開版", () => {
  it("檔名只認 history-YYYY-MM-DD-flights.csv 與 history-daily.csv", () => {
    expect(isHistoryName("history-2026-12-01-flights.csv")).toBe(true);
    expect(isHistoryName("history-daily.csv")).toBe(true);
    for (const n of ["../history-daily.csv", "history-2026-12-01-flights.csv/../x", "history-2026-12-01-hourly.csv", "history-daily.csv\0", "2026-12-01-flights.csv/../../x", "history-%2e%2e.csv"]) expect(isHistoryName(n), n).toBe(false);
  });
  it("列表與讀檔；公開版有 source、時間只到分鐘（UTC）、沒有位置類欄位", () => {
    vi.stubEnv("RADAR_HISTORY_DIR", dir);
    expect(listHistoryFiles().map((f) => f.name)).toEqual(["history-2026-12-01-flights.csv"]);
    expect(readHistoryCsv("history-daily.csv")).not.toBeNull();
    const body = readPublicRadarCsv("history-2026-12-01-flights.csv")!.toString("utf8");
    const [header, row] = parseCsv(body);
    expect(header).toEqual([...PUBLIC_COLUMNS.flights, "source"]);
    expect(row![0]).toBe("2026-12-01T03:04Z");
    expect(row!.at(-1)).toBe("adsb.lol");
    for (const v of ["8990ab", "B-18901", "1234", "955"]) expect(body).not.toContain(v);
    expect(listPublicHistory()[0]!.bytes).toBe(Buffer.byteLength(body));
  });
});
