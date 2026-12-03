import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseCsv, toPublicCsv } from "@/lib/radar-data/public-csv";
import { FLIGHT_COLUMNS, HOURLY_COLUMNS, PUBLIC_COLUMNS, csvLine } from "../../../scripts/lib/radar-flights.js";
import { readPublicRadarCsv, listPublicRadarCsv, publicDailyHistoryFile } from "@/lib/admin/radar-csv";

const SECRET = ["icao24", "origin_iata", "destination_iata", "origin_icao", "destination_icao", "min_alt_ft", "reports", "squawk", "registration", "operator", "duration_s"];

const flightRow = { first_seen: "2026-12-03T10:00:00+08:00", last_seen: "2026-12-03T10:05:00+08:00", duration_s: 300, icao24: "8990ab", callsign: "CAL123", registration: "B-18901", aircraft_type: "A333",
  airline_icao: "CAL", airline_name: 'China "Airlines", Ltd', operator: "x", origin_iata: "TPE", destination_iata: "KHH", origin_icao: "RCTP", destination_icao: "RCKH", max_alt_ft: 12000, min_alt_ft: 450, max_gs_kt: 250, reports: 99, squawk: "1234" };
const fullFlights = "\uFEFF" + csvLine(FLIGHT_COLUMNS) + csvLine(FLIGHT_COLUMNS.map((c: string) => (flightRow as Record<string, unknown>)[c]));

describe("parseCsv", () => {
  it("引號、逗號、換行、雙引號跳脫、BOM、CRLF", () => {
    expect(parseCsv('\uFEFFa,b\r\n"x,1","he said ""hi"""\r\n"l1\nl2",z\r\n')).toEqual([["a", "b"], ["x,1", 'he said "hi"'], ["l1\nl2", "z"]]);
  });
});

describe("toPublicCsv：只剩公開欄位", () => {
  it("架次檔：欄位＝PUBLIC_COLUMNS.flights，位置類欄位與其值都不在輸出裡", () => {
    const out = toPublicCsv("flights", fullFlights);
    const [header, row] = parseCsv(out);
    expect(header).toEqual(PUBLIC_COLUMNS.flights);
    for (const c of SECRET) expect(header).not.toContain(c);
    expect(row).toEqual(["2026-12-03T10:00+08:00", "2026-12-03T10:05+08:00", "CAL123", "A333", "CAL", 'China "Airlines", Ltd', "12000", "250"]);
    for (const v of ["8990ab", "RCTP", "RCKH", "TPE", "1234", "B-18901"]) expect(out).not.toContain(v);
    expect(out.startsWith("\uFEFF")).toBe(true);
    expect(out).not.toMatch(/T\d{2}:\d{2}:\d{2}/); // \u6C92\u6709\u79D2\u7D1A\u6642\u9593\uFF08\u8CC7\u5B89\u5BE9\u67E5\uFF09
  });
  it("彙總檔：欄位＝PUBLIC_COLUMNS.hourly，沒有 sessions／min_alt_ft／polls", () => {
    const full = "\uFEFF" + csvLine(HOURLY_COLUMNS) + csvLine(HOURLY_COLUMNS.map((c: string) => ({ hour_start: "2026-12-03T10", aircraft: 5, min_alt_ft: 300, polls: 1800, sessions: 7 } as Record<string, unknown>)[c] ?? 1));
    const [header] = parseCsv(toPublicCsv("hourly", full));
    expect(header).toEqual(PUBLIC_COLUMNS.hourly);
    for (const c of ["min_alt_ft", "sessions", "polls"]) expect(header).not.toContain(c);
  });
  it("公開欄位本身不含位置類欄位（防以後有人改 PUBLIC_COLUMNS）", () => {
    for (const c of [...PUBLIC_COLUMNS.flights, ...PUBLIC_COLUMNS.hourly]) expect(SECRET).not.toContain(c);
  });
});

describe("檔名白名單與讀檔", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-data-"));
  afterEach(() => vi.unstubAllEnvs());
  fs.writeFileSync(path.join(dir, "2026-12-03-flights.csv"), fullFlights);
  fs.writeFileSync(path.join(dir, "secret.csv"), "x");

  it.each(["../secret.csv", "..%2Fsecret.csv", "secret.csv", "2026-12-03-flights.csv/../x", "2026-12-03-flights.csv\0", "2026-12-03-other.csv", "2026-12-03-flights.csv.bak", "", "/etc/passwd", "2026-12-3-flights.csv"])("%j → null", (n) => {
    vi.stubEnv("RADAR_CSV_DIR", dir);
    expect(readPublicRadarCsv(n)).toBeNull();
  });
  it("daily-history.csv 是唯一加進白名單的固定檔名；其他長得像的不行", () => {
    fs.writeFileSync(path.join(dir, "daily-history.csv"), "\uFEFFdate,unique_aircraft\r\n2026-11-21,5\r\n");
    vi.stubEnv("RADAR_CSV_DIR", dir);
    expect(parseCsv(readPublicRadarCsv("daily-history.csv")!.toString("utf8"))[0]).toEqual(PUBLIC_COLUMNS.daily);
    expect(publicDailyHistoryFile()?.name).toBe("daily-history.csv");
    for (const n of ["../daily-history.csv", "daily-history.csv/../secret.csv", "Daily-History.csv", "daily-history.csv.bak", "daily-history.csv\0", "daily.csv"]) expect(readPublicRadarCsv(n), n).toBeNull();
  });
  it("每日歷史欄位沒有任何位置類欄位", () => {
    for (const c of PUBLIC_COLUMNS.daily) expect(SECRET).not.toContain(c);
  });
  it("對的檔名回公開版（沒有 icao24）；列表大小是公開版的", () => {
    vi.stubEnv("RADAR_CSV_DIR", dir);
    const body = readPublicRadarCsv("2026-12-03-flights.csv")!.toString("utf8");
    expect(parseCsv(body)[0]).toEqual(PUBLIC_COLUMNS.flights);
    expect(body).not.toContain("8990ab");
    const f = listPublicRadarCsv().find((x) => x.name === "2026-12-03-flights.csv")!;
    expect(f.bytes).toBe(Buffer.byteLength(body));
    expect(f.bytes).toBeLessThan(fs.statSync(path.join(dir, "2026-12-03-flights.csv")).size);
  });
});
