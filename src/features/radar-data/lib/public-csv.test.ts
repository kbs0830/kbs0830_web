import { afterEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { parseCsv, toPublicCsv } from "@/features/radar-data/lib/public-csv";
import { FLIGHT_COLUMNS, HOURLY_COLUMNS, PUBLIC_COLUMNS, csvLine } from "@scripts/lib/radar-flights.js";
import { readPublicRadarCsv, listPublicRadarCsv, publicDailyHistoryFile, isRadarCsvName, isRadarTrackName, readRadarTrack, readRadarCsv, listRadarCsv } from "@/features/radar-data/lib/radar-csv";

const SECRET = ["vert_rate_max_fpm", "vert_rate_min_fpm", "track_deg", "first_alt_ft", "last_alt_ft", "owner", "lat", "lon", "icao24", "origin_iata", "destination_iata", "origin_icao", "destination_icao", "min_alt_ft", "reports", "squawk", "registration", "operator", "duration_s"];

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
    expect(row).toEqual(["2026-12-03T10:00+08:00", "2026-12-03T10:05+08:00", "CAL123", "A333", "CAL", 'China "Airlines", Ltd', "12000", "250", ...Array(PUBLIC_COLUMNS.flights.length - 8).fill("")]); // 舊格式（沒有擴充欄位）的檔：新欄位留空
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

describe("航跡點檔（有經緯度）只有站長後台，nkust 拿不到", () => {
  const dir2 = fs.mkdtempSync(path.join(os.tmpdir(), "radar-tracks-"));
  const track = "2026-12-03-tracks.csv";
  fs.writeFileSync(path.join(dir2, track), "\uFEFFtime,icao24,callsign,lat,lon\r\n2026-12-03T10:00:00+08:00,8990F2,CAL1,22.5,120.3\r\n");
  fs.writeFileSync(path.join(dir2, "2026-12-03-flights.csv"), fullFlights);
  afterEach(() => vi.unstubAllEnvs());

  it("nkust 用的檔名白名單（下載頁、API 共用）不認 -tracks.csv", () => {
    expect(isRadarCsvName(track)).toBe(false);
    expect(isRadarTrackName(track)).toBe(true);
  });
  it("公開版讀檔、完整版讀檔、列表都碰不到航跡檔（路徑穿越變形也不行）", () => {
    vi.stubEnv("RADAR_CSV_DIR", dir2);
    for (const n of [track, "../" + track, track + "/../x", "2026-12-03-tracks.csv\0", "2026-12-03-Tracks.csv"]) {
      expect(readPublicRadarCsv(n), n).toBeNull();
      expect(readRadarCsv(n), n).toBeNull();
    }
    expect(listRadarCsv().map((f) => f.name)).toEqual(["2026-12-03-flights.csv"]);
    expect(listPublicRadarCsv().map((f) => f.name)).toEqual(["2026-12-03-flights.csv"]);
  });
  it("後台專用的 readRadarTrack 才讀得到；檔名嚴格（穿越、其他檔名都 null）", () => {
    vi.stubEnv("RADAR_CSV_DIR", dir2);
    expect(readRadarTrack(track)?.toString("utf8")).toContain("22.5,120.3");
    for (const n of ["../x-tracks.csv", "2026-12-3-tracks.csv", "secret.csv", "2026-12-03-flights.csv", "tracks.csv"]) expect(readRadarTrack(n), n).toBeNull();
  });
  it("公開版欄位清單沒有 tracks 這一種，toPublicCsv 的 kind 也沒有", () => {
    expect(Object.keys(PUBLIC_COLUMNS)).not.toContain("tracks");
  });
});

describe("新舊欄位數不同的檔（2026-12-03 擴充欄位後）", () => {
  it("完整的新格式檔 → 公開版有新公開欄位、沒有後台限定欄位的值", () => {
    const full: Record<string, unknown> = { ...flightRow, vert_rate_max_fpm: 1800, vert_rate_min_fpm: -64321, track_deg: 271, first_alt_ft: 1234, last_alt_ft: 4321, phase: "takeoff", khh_op: "departure", runway: "27",
      emergency: "", category: "A3", manufacturer: "Airbus", model: "A330-302", built_year: 2010, aircraft_age_y: 16, owner: "SecretOwnerLtd", flight_no: "CI123", scheduled_time: "2026-12-03T10:00+08:00", actual_time: "2026-12-03T10:03+08:00", delay_min: 3 };
    const text = "\uFEFF" + csvLine(FLIGHT_COLUMNS) + csvLine(FLIGHT_COLUMNS.map((c: string) => full[c] ?? ""));
    const out = toPublicCsv("flights", text);
    const [header, r] = parseCsv(out);
    expect(header).toEqual(PUBLIC_COLUMNS.flights);
    const o = Object.fromEntries(header!.map((c, i) => [c, r![i]]));
    expect(o).toMatchObject({ phase: "takeoff", khh_op: "departure", runway: "27", category: "A3", manufacturer: "Airbus", model: "A330-302", built_year: "2010", aircraft_age_y: "16", flight_no: "CI123", scheduled_time: "2026-12-03T10:00+08:00", actual_time: "2026-12-03T10:03+08:00", delay_min: "3" });
    for (const v of ["SecretOwnerLtd", "64321", "1234", "4321", "8990ab", "B-18901"]) expect(out).not.toContain(v);
  });
  it("舊格式的檔（只有 19 欄）→ 公開版新欄位全空、不丟例外", () => {
    const out = toPublicCsv("flights", fullFlights.split("\r\n").map((l, i) => (i === 0 ? l : l)).join("\r\n"));
    const [header, r] = parseCsv(out);
    expect(r).toHaveLength(header!.length);
  });
  it("每小時：舊格式（12 欄）與新格式都轉得出公開欄位", () => {
    const oldCols = HOURLY_COLUMNS.slice(0, 12);
    const oldText = "\uFEFF" + csvLine(oldCols) + csvLine(oldCols.map((c: string) => (c === "hour_start" ? "2026-12-03T10:00:00+08:00" : 1)));
    const [h1, r1] = parseCsv(toPublicCsv("hourly", oldText));
    expect(h1).toEqual(PUBLIC_COLUMNS.hourly);
    expect(r1).toHaveLength(PUBLIC_COLUMNS.hourly.length);
    const newText = "\uFEFF" + csvLine(HOURLY_COLUMNS) + csvLine(HOURLY_COLUMNS.map((c: string) => ({ hour_start: "2026-12-03T10:00:00+08:00", wind_dir: 240, wind_kt: 6, metar_raw: "METAR RCKH 030400Z 24006KT 9999 Q1019" } as Record<string, unknown>)[c] ?? 1));
    const [h2, r2] = parseCsv(toPublicCsv("hourly", newText));
    expect(Object.fromEntries(h2!.map((c, i) => [c, r2![i]]))).toMatchObject({ wind_dir: "240", wind_kt: "6", metar_raw: "METAR RCKH 030400Z 24006KT 9999 Q1019" });
  });
});
