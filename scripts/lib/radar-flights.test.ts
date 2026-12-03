import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  appendDailyHistory, appendTracks, createFlightRecorder, DAILY_COLUMNS, dailyRow, csvCell, csvLine, emptyState, exportPending, FLIGHT_COLUMNS, HOURLY_COLUMNS, hourKey, listFiles, listTrackFiles,
  PUBLIC_COLUMNS, recordFlights, TRACK_COLUMNS, twIso, upgradeHeader,
} from "./radar-flights.js";

type Plane = { hex: string; flight?: string; seen?: number; alt?: number | string; speed?: number; squawk?: string };
const ok = (aircraft: Plane[]) => ({ reachable: true, rxConnected: true, shutdown: false, aircraft });
const down = { reachable: false, rxConnected: false, shutdown: false, aircraft: [] };
const T = (s: string) => Date.parse(`${s}+08:00`); // 台灣時間

type Seg = { hour: string; first: number; altMin: number | null; altMax: number | null; flight: string; squawks: string[]; gsMax: number | null; reports: number };
type State = { open: Record<string, Seg>; done: Seg[]; hours: Record<string, { polls: number; ok: number; peak: number }>; exportedThrough: string | null };
const newState = () => emptyState() as unknown as State;

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-csv-"));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

const read = (name: string) => fs.readFileSync(path.join(dir, name), "utf8");
const lines = (name: string) => read(name).split("\r\n").filter(Boolean);

describe("CSV 格式（RFC 4180）", () => {
  it("含逗號、雙引號、換行的包起來；公式開頭補單引號；null 是空", () => {
    expect(csvCell("a,b")).toBe('"a,b"');
    expect(csvCell('say "hi"')).toBe('"say ""hi"""');
    expect(csvCell("a\nb")).toBe('"a\nb"');
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell(null)).toBe("");
    expect(csvCell(0)).toBe("0");
    expect(csvLine(["x", 1, null])).toBe("x,1,\r\n");
  });
  it("台灣時間 ISO", () => {
    expect(twIso(T("2026-12-03T10:15:30"))).toBe("2026-12-03T10:15:30+08:00");
    expect(hourKey(T("2026-12-03T10:59:59"))).toBe("2026-12-03T10");
    expect(hourKey(T("2026-12-03T00:00:00"))).toBe("2026-12-03T00");
  });
});

describe("架次切分", () => {
  it("連續收到算一筆；高度、地速、Squawk、次數照實彙整；ground 當 0", () => {
    const s = newState();
    const t0 = T("2026-12-03T10:10:00");
    recordFlights(s, ok([{ hex: "8990F2", flight: "CAL123 ", seen: 1, alt: 0, speed: 10, squawk: "1200" }]), t0);
    recordFlights(s, ok([{ hex: "8990f2", flight: "CAL123", seen: 1, alt: "ground", speed: 150 }]), t0 + 2000);
    recordFlights(s, ok([{ hex: "8990f2", flight: "CAL123", seen: 0.5, alt: 3500, speed: 180, squawk: "7000" }]), t0 + 60_000);
    expect(Object.keys(s.open)).toEqual(["8990f2"]);
    const f = s.open["8990f2"];
    expect(f).toMatchObject({ flight: "CAL123", altMin: 0, altMax: 3500, gsMax: 180, reports: 3, squawks: ["1200", "7000"] });
  });

  it("超過 5 分鐘沒收到就收尾，再出現是新的一筆", () => {
    const s = newState();
    const t0 = T("2026-12-03T10:10:00");
    recordFlights(s, ok([{ hex: "aaa111", flight: "EVA1", seen: 1 }]), t0);
    recordFlights(s, ok([]), t0 + 6 * 60_000);
    expect(s.open).toEqual({});
    expect(s.done).toHaveLength(1);
    recordFlights(s, ok([{ hex: "aaa111", flight: "EVA1", seen: 1 }]), t0 + 7 * 60_000);
    expect(Object.keys(s.open)).toEqual(["aaa111"]);
    expect(s.done).toHaveLength(1);
  });

  it("太舊（seen > 60 秒）的不算；離線的輪詢不加架次但算進輪詢數", () => {
    const s = newState();
    const t0 = T("2026-12-03T10:10:00");
    recordFlights(s, ok([{ hex: "old001", seen: 200 }]), t0);
    recordFlights(s, down, t0 + 2000);
    expect(s.open).toEqual({});
    expect(s.hours["2026-12-03T10"]).toEqual({ polls: 2, ok: 1, peak: 0 });
  });

  it("沒呼號的也記（呼號空白）；亂碼呼號、Squawk 不收", () => {
    const s = newState();
    recordFlights(s, ok([{ hex: "bbb222", flight: "=cmd|x", seen: 1, squawk: "9999" }]), T("2026-12-03T10:10:00"));
    expect(s.open.bbb222).toMatchObject({ flight: "", squawks: [] });
  });

  it("跨小時：整點切成兩列，各屬於自己那個小時", () => {
    const s = newState();
    recordFlights(s, ok([{ hex: "ccc333", flight: "SJX1", seen: 1, alt: 2000 }]), T("2026-12-03T10:59:58"));
    recordFlights(s, ok([{ hex: "ccc333", flight: "SJX1", seen: 1, alt: 3000 }]), T("2026-12-03T11:00:02"));
    expect(s.done.map((d: { hour: string }) => d.hour)).toEqual(["2026-12-03T10"]);
    expect(s.open.ccc333).toMatchObject({ hour: "2026-12-03T11", altMin: 3000, altMax: 3000 });
    expect(s.open.ccc333.first).toBeGreaterThanOrEqual(T("2026-12-03T11:00:00"));
  });
});

describe("每小時匯出", () => {
  const types = { "8990f2": { t: "A321", r: "B-12345", o: 'China, Airlines "CAL"' } };
  const routes = { CAL123: { o: { i: "TPE", c: "RCTP" }, d: { i: "KHH", c: "RCKH" } }, EVA1: { miss: 1 } };

  function fly(): State {
    const s = newState();
    recordFlights(s, ok([{ hex: "8990f2", flight: "CAL123", seen: 1, alt: 5000, speed: 220, squawk: "1234" }]), T("2026-12-03T10:20:00"));
    recordFlights(s, ok([{ hex: "8990f2", flight: "CAL123", seen: 1, alt: 1000, speed: 160 }]), T("2026-12-03T10:21:00"));
    recordFlights(s, ok([{ hex: "aaa111", flight: "EVA1", seen: 1, alt: 9000, speed: 400 }]), T("2026-12-03T10:40:00"));
    return s;
  }

  it("上一小時寫進當天檔案：BOM、表頭、欄位內容、彙總", () => {
    const s = fly();
    const now = T("2026-12-03T11:00:05");
    recordFlights(s, ok([]), now);
    const r = exportPending({ state: s, dir, now, types, routes });
    expect(r.hours).toEqual(["2026-12-03T10"]);
    const raw = read("2026-12-03-flights.csv");
    expect(raw.charCodeAt(0)).toBe(0xfeff);
    const f = lines("2026-12-03-flights.csv");
    expect(f[0]!.slice(1)).toBe(FLIGHT_COLUMNS.join(","));
    expect(f).toHaveLength(3);
    expect(f[1]!.startsWith(
      `${twIso(T("2026-12-03T10:20:00") - 1000)},${twIso(T("2026-12-03T10:21:00") - 1000)},60,8990F2,CAL123,B-12345,A321,CAL,中華航空,"China, Airlines ""CAL""",TPE,KHH,RCTP,RCKH,5000,1000,220,2,1234,`,
    )).toBe(true); // 後面是 2026-12-03 擴充的欄位
    expect(f[2]).toContain(",AAA111,EVA1,,,EVA,長榮航空,,,,,,9000,9000,400,1,");
    const h = lines("2026-12-03-hourly.csv");
    expect(h[0].slice(1)).toMatch(/^hour_start,aircraft,sessions,/);
    expect(h[1]).toBe("2026-12-03T10:00:00+08:00,2,2,2,1,9000,1000,400,CAL:1 EVA:1,A321:1,100,3,1,0,,,,,,"); // CAL123 往下降、航線目的地 RCKH → 1 架小港降落；沒有外部資料：METAR 空
  });

  it("同一小時再跑不重複；進度往前", () => {
    const s = fly();
    const now = T("2026-12-03T11:00:05");
    recordFlights(s, ok([]), now);
    exportPending({ state: s, dir, now, types, routes });
    const again = exportPending({ state: s, dir, now: now + 30_000, types, routes });
    expect(again.hours).toEqual([]);
    expect(lines("2026-12-03-flights.csv")).toHaveLength(3);
    expect(lines("2026-12-03-hourly.csv")).toHaveLength(2);
  });

  it("寫完檔案、狀態沒存到就當機：重跑不會重複列", () => {
    const s = fly();
    const saved = structuredClone(s);
    const now = T("2026-12-03T11:00:05");
    recordFlights(s, ok([]), now);
    recordFlights(saved, ok([]), now);
    exportPending({ state: s, dir, now, types, routes });
    exportPending({ state: saved, dir, now, types, routes }); // 舊狀態（exportedThrough 還是 null）又匯出一次
    expect(lines("2026-12-03-flights.csv")).toHaveLength(3);
    expect(lines("2026-12-03-hourly.csv")).toHaveLength(2);
  });

  it("漏跑好幾小時：一小時一小時補上，沒資料的小時也有一列（輪詢 0）；跨日寫進各自的檔", () => {
    const s = fly();
    const now = T("2026-12-04T01:30:00");
    recordFlights(s, ok([]), now);
    const r = exportPending({ state: s, dir, now, types, routes });
    expect(r.hours[0]).toBe("2026-12-03T10");
    expect(r.hours.at(-1)).toBe("2026-12-04T00");
    expect(r.hours).toHaveLength(15);
    expect(lines("2026-12-03-hourly.csv")).toHaveLength(1 + 14); // 10～23 點
    expect(lines("2026-12-04-hourly.csv")).toHaveLength(1 + 1);
    expect(lines("2026-12-03-hourly.csv")[2]).toBe("2026-12-03T11:00:00+08:00,0,0,0,,,,,,,,0,0,0,,,,,,");
    expect(lines("2026-12-03-flights.csv")).toHaveLength(3);
    expect(s.exportedThrough).toBe("2026-12-04T00");
  });

  it("跨小時的飛機：兩個小時各一列，各小時彙總都算 1 架", () => {
    const s = newState();
    recordFlights(s, ok([{ hex: "ccc333", flight: "SJX1", seen: 1, alt: 2000 }]), T("2026-12-03T10:59:58"));
    recordFlights(s, ok([{ hex: "ccc333", flight: "SJX1", seen: 1, alt: 3000 }]), T("2026-12-03T11:00:02"));
    recordFlights(s, ok([]), T("2026-12-03T12:00:03"));
    exportPending({ state: s, dir, now: T("2026-12-03T12:00:03"), types: {}, routes: {} });
    expect(lines("2026-12-03-flights.csv")).toHaveLength(3);
    const h = lines("2026-12-03-hourly.csv");
    expect(h[1]).toContain(",1,1,1,");
    expect(h[2]).toContain(",1,1,1,");
  });

  it("保留 90 天：更早的檔案會刪，其他檔名不動", () => {
    fs.writeFileSync(path.join(dir, "2026-08-01-flights.csv"), "x");
    fs.writeFileSync(path.join(dir, "2026-10-10-hourly.csv"), "x");
    fs.writeFileSync(path.join(dir, "notes.txt"), "x");
    const s = fly();
    const now = T("2026-12-03T11:00:05");
    recordFlights(s, ok([]), now);
    exportPending({ state: s, dir, now, types, routes });
    expect(fs.existsSync(path.join(dir, "2026-08-01-flights.csv"))).toBe(false);
    expect(fs.existsSync(path.join(dir, "2026-10-10-hourly.csv"))).toBe(true);
    expect(fs.existsSync(path.join(dir, "notes.txt"))).toBe(true);
    expect(listFiles(dir).map((f) => f?.name)).toEqual(["2026-12-03-flights.csv", "2026-12-03-hourly.csv", "2026-10-10-hourly.csv"]);
  });
});

describe("createFlightRecorder", () => {
  it("重啟後從狀態檔接著記、整點後補匯出，不重複", () => {
    const file = path.join(dir, "sessions.json");
    const csv = path.join(dir, "csv");
    let rec = createFlightRecorder({ file, dir: csv });
    for (let i = 0; i < 10; i++) rec.onSample(ok([{ hex: "ddd444", flight: "CAL9", seen: 1, alt: 4000 }]), T("2026-12-03T10:30:00") + i * 2000, {}, {});
    // 重啟（新的 recorder 讀同一個狀態檔）
    rec = createFlightRecorder({ file, dir: csv });
    expect(Object.keys(rec.state.open)).toEqual(["ddd444"]);
    rec.onSample(ok([]), T("2026-12-03T11:00:10"), {}, {});
    expect(fs.readFileSync(path.join(csv, "2026-12-03-flights.csv"), "utf8")).toContain("DDD444,CAL9");
    rec.onSample(ok([]), T("2026-12-03T11:00:12"), {}, {});
    expect(fs.readFileSync(path.join(csv, "2026-12-03-flights.csv"), "utf8").split("\r\n").filter(Boolean)).toHaveLength(2);
  });
});

describe("每日歷史 daily-history.csv", () => {
  const day = (o: object = {}) => ({ polls: 1000, online: 950, peak: 5, unique: 40, airlines: { EVA: 6, CAL: 11, SJX: 6 }, types: { A333: 3, B78X: 3, A321: 9 }, hourPeak: [null, 2, ...Array(22).fill(1)], ...o });
  const radarFile = () => path.join(dir, "radar.json");
  const writeRadar = (days: Record<string, object>) => fs.writeFileSync(radarFile(), JSON.stringify({ days, today: {} }));
  const now = T("2026-12-03T10:00:00");

  it("一天一列：欄位、uptime、依架數排序、top、24 欄 hour_peak（null 留空）", () => {
    const r = dailyRow("2026-11-22", day()) as Record<string, unknown>;
    expect(Object.keys(r)).toEqual(DAILY_COLUMNS);
    expect(DAILY_COLUMNS).toHaveLength(9 + 24);
    expect(r).toMatchObject({ date: "2026-11-22", unique_aircraft: 40, peak_concurrent: 5, uptime_pct: 95, polls: 1000, airlines: "CAL:11 EVA:6 SJX:6", top_airline: "CAL", types: "A321:9 A333:3 B78X:3", top_type: "A321" });
    expect(r.hour_peak_00).toBe("");
    expect(r.hour_peak_01).toBe(2);
    expect(r.hour_peak_23).toBe(1);
    expect(dailyRow("2026-11-21", { polls: 0, online: 0, peak: 0, unique: 0, airlines: {} })).toMatchObject({ uptime_pct: "", airlines: "", top_airline: "", types: "", top_type: "", hour_peak_05: "" });
  });

  it("第一次回填全部已結束的日子（不含今天）；BOM＋表頭＋舊到新", () => {
    writeRadar({ "2026-12-03": day(), "2026-11-22": day({ unique: 7 }), "2026-11-21": day({ unique: 5 }) });
    expect(appendDailyHistory({ radarFile: radarFile(), dir, now })).toBe(2);
    const text = read("daily-history.csv");
    expect(text.startsWith("\uFEFF" + DAILY_COLUMNS.join(","))).toBe(true);
    const ls = lines("daily-history.csv");
    expect(ls).toHaveLength(3);
    expect(ls[1].startsWith("2026-11-21,5,")).toBe(true);
    expect(ls[2].startsWith("2026-11-22,7,")).toBe(true);
  });

  it("隔天只補一列；重跑不重複；radar.json 刪掉舊日子檔案照舊", () => {
    writeRadar({ "2026-11-21": day(), "2026-12-02": day({ unique: 9 }), "2026-12-03": day() });
    appendDailyHistory({ radarFile: radarFile(), dir, now });
    expect(appendDailyHistory({ radarFile: radarFile(), dir, now })).toBe(0);
    expect(lines("daily-history.csv")).toHaveLength(3);
    writeRadar({ "2026-12-03": day({ unique: 33 }), "2026-12-04": day() }); // 舊的被刪、換日了
    expect(appendDailyHistory({ radarFile: radarFile(), dir, now: T("2026-12-04T00:30:00") })).toBe(1);
    const ls = lines("daily-history.csv");
    expect(ls.map((l) => l.split(",")[0].replace(/^﻿/, ""))).toEqual(["date", "2026-11-21", "2026-12-02", "2026-12-03"]);
    expect(ls[3].startsWith("2026-12-03,33,")).toBe(true);
    expect(appendDailyHistory({ radarFile: radarFile(), dir, now: T("2026-12-04T09:00:00") })).toBe(0);
  });

  it("radar.json 不存在或壞掉：不動、不丟例外；listFiles 不會把它當每日檔", () => {
    expect(appendDailyHistory({ radarFile: radarFile(), dir, now })).toBe(0);
    fs.writeFileSync(radarFile(), "{壞");
    expect(appendDailyHistory({ radarFile: radarFile(), dir, now })).toBe(0);
    expect(fs.existsSync(path.join(dir, "daily-history.csv"))).toBe(false);
    writeRadar({ "2026-11-21": day() });
    appendDailyHistory({ radarFile: radarFile(), dir, now });
    expect(listFiles(dir)).toEqual([]);
  });

  it("輪詢記錄器：給 radarFile 就在第一次輪詢回填", () => {
    writeRadar({ "2026-11-21": day(), "2026-12-03": day() });
    const rec = createFlightRecorder({ file: path.join(dir, "sessions.json"), dir, radarFile: radarFile() });
    rec.onSample(ok([]), now, {}, {});
    expect(lines("daily-history.csv")).toHaveLength(2);
  });
});

// ── 2026-12-03 擴充欄位 ──────────────────────────────────────────────
type Rich = Plane & { vert_rate?: number; track?: number; category?: string };
const rich = (a: Rich) => ({ ...a }) as Plane;
const rowOf = (name: string, i: number) => {
  const [head, ...rows] = lines(name);
  const cols = head!.replace("\uFEFF", "").split(",");
  const cells = rows[i]!.split(",");
  return Object.fromEntries(cols.map((c, k) => [c, cells[k]]));
};

describe("擴充欄位：爬升率、階段、跑道、小港起降、緊急代碼、category", () => {
  // 降落 27：2 秒一次，從 3000 ft 往下到地面，航向 270
  const landing = () => {
    const s = newState();
    const t0 = T("2026-12-03T10:10:00");
    [3000, 2400, 1800, 1200, 600, 200, 0].forEach((alt, i) =>
      recordFlights(s, ok([rich({ hex: "abc123", flight: "CAL123", seen: 1, alt: i === 6 ? "ground" : alt, speed: 140 - i * 5, squawk: i === 3 ? "7700" : "1234", vert_rate: -700, track: 268 + (i % 2) * 4, category: "A3" } as Rich)]), t0 + i * 2000));
    recordFlights(s, ok([]), T("2026-12-03T11:00:05"));
    return s;
  };
  it("recordFlights 累積各欄位", () => {
    const s = landing();
    const seg = s.done[0] as unknown as Record<string, number | string | string[]>;
    expect(seg).toMatchObject({ alt0: 3000, alt1: 0, vrMin: -700, vrMax: -700, cat: "A3", ground: true });
    expect(seg.emerg).toEqual(["7700"]);
    expect(seg.lowN).toBeGreaterThanOrEqual(6);
  });
  it("匯出成一列：landing／arrival／runway 27／緊急代碼／爬升率／平均航向", () => {
    const s = landing();
    exportPending({ state: s, dir, now: T("2026-12-03T11:00:05"), types: {}, routes: {} });
    const r = rowOf("2026-12-03-flights.csv", 0);
    expect(r).toMatchObject({ phase: "landing", khh_op: "arrival", runway: "27", emergency: "7700", category: "A3", vert_rate_max_fpm: "-700", vert_rate_min_fpm: "-700", first_alt_ft: "3000", last_alt_ft: "0" });
    expect(Math.abs(Number(r.track_deg) - 270)).toBeLessThanOrEqual(5);
    const h = rowOf("2026-12-03-hourly.csv", 0);
    expect(h).toMatchObject({ khh_arrivals: "1", khh_departures: "0", wind_dir: "", metar_raw: "" });
  });
  it("外部資料：機型資料庫、看板、METAR 併進來（enrich 快取）", () => {
    const s = landing();
    const board = { v: 1, days: { "2026-12-03": { "CI123|arr|10:00": { c: "CI123", d: "arr", s: "10:00", r: "10:14", done: true, st: "抵達" } } } };
    const enrich = {
      meta: (hex: string) => (hex === "abc123" ? { m: "Airbus", mo: "A321-231", y: 2016, o: "China Airlines" } : null),
      board,
      metarReports: () => [{ t: T("2026-12-03T10:30:00"), raw: "METAR RCKH 030230Z 24006KT 9999 28/18 Q1019", wind_dir: 240, wind_kt: 6, visibility_m: 9999, temp_c: 28, qnh: 1019 }],
    };
    exportPending({ state: s, dir, now: T("2026-12-03T11:00:05"), types: {}, routes: {}, enrich });
    expect(rowOf("2026-12-03-flights.csv", 0)).toMatchObject({
      manufacturer: "Airbus", model: "A321-231", built_year: "2016", aircraft_age_y: "10", owner: "China Airlines",
      flight_no: "CI123", scheduled_time: "2026-12-03T10:00+08:00", actual_time: "2026-12-03T10:14+08:00", delay_min: "14",
    });
    expect(rowOf("2026-12-03-hourly.csv", 0)).toMatchObject({ wind_dir: "240", wind_kt: "6", visibility_m: "9999", temp_c: "28", qnh: "1019" });
  });
  it("低空小飛機繞圈、高空過境：沒有跑道／小港起降", () => {
    const s = newState();
    for (let i = 0; i < 5; i++) recordFlights(s, ok([rich({ hex: "c1", seen: 1, alt: 35000, speed: 450, vert_rate: 0, track: 10 } as Rich)]), T("2026-12-03T10:10:00") + i * 2000);
    recordFlights(s, ok([]), T("2026-12-03T11:00:05"));
    exportPending({ state: s, dir, now: T("2026-12-03T11:00:05"), types: {}, routes: {} });
    expect(rowOf("2026-12-03-flights.csv", 0)).toMatchObject({ phase: "cruise", khh_op: "", runway: "", emergency: "", category: "" });
  });
  it("重啟前存的舊架次（沒有新欄位）也能繼續累積、匯出不丟例外", () => {
    const s = newState();
    const t0 = T("2026-12-03T10:10:00");
    recordFlights(s, ok([{ hex: "old1", flight: "EVA1", seen: 1, alt: 5000, speed: 300 }]), t0);
    const seg = s.open["old1"] as unknown as Record<string, unknown>;
    for (const k of ["emerg", "alt0", "alt1", "vrMax", "vrMin", "trkX", "lowX", "cat", "ground"]) delete seg[k];
    recordFlights(s, ok([rich({ hex: "old1", flight: "EVA1", seen: 1, alt: 6000, speed: 300, vert_rate: 900, track: 90 } as Rich)]), t0 + 2000);
    recordFlights(s, ok([]), T("2026-12-03T11:00:05"));
    expect(() => exportPending({ state: s, dir, now: T("2026-12-03T11:00:05"), types: {}, routes: {} })).not.toThrow();
    expect(rowOf("2026-12-03-flights.csv", 0)).toMatchObject({ callsign: "EVA1", vert_rate_max_fpm: "900", last_alt_ft: "6000" });
  });
});

describe("舊檔：表頭是現在欄位的前半段 → 當天檔案就地補表頭與空欄，欄位數一致", () => {
  const oldCols = FLIGHT_COLUMNS.slice(0, 19);
  it("upgradeHeader 補表頭、舊列補空欄；已是最新或不是前綴的不動", () => {
    const f = path.join(dir, "x-flights.csv");
    fs.writeFileSync(f, "\uFEFF" + csvLine(oldCols) + csvLine(oldCols.map((c: string, i: number) => i)));
    const out = upgradeHeader(f, FLIGHT_COLUMNS, fs.readFileSync(f, "utf8"));
    const rows = out.split("\r\n").filter(Boolean);
    expect(rows[0]!.replace("\uFEFF", "").split(",")).toEqual(FLIGHT_COLUMNS);
    expect(rows[1]!.split(",")).toHaveLength(FLIGHT_COLUMNS.length);
    expect(rows[1]!.startsWith("0,1,2,")).toBe(true);
    expect(fs.readFileSync(f, "utf8")).toBe(out);
    expect(upgradeHeader(f, FLIGHT_COLUMNS, out)).toBe(out);
    expect(upgradeHeader(f, ["a", "b"], "\uFEFFx,y,z\r\n1,2,3\r\n")).toBe("\uFEFFx,y,z\r\n1,2,3\r\n");
  });
  it("匯出到已有舊表頭的今天檔案：舊列留空、新列有值、每列欄位數＝表頭", () => {
    const s = newState();
    const old = "\uFEFF" + csvLine(oldCols) + csvLine(oldCols.map((c: string) => (c === "icao24" ? "OLD001" : c === "first_seen" ? "2026-12-03T09:10:00+08:00" : "")));
    fs.writeFileSync(path.join(dir, "2026-12-03-flights.csv"), old);
    recordFlights(s, ok([{ hex: "n1", flight: "CAL9", seen: 1, alt: 4000, speed: 200 }]), T("2026-12-03T10:10:00"));
    recordFlights(s, ok([]), T("2026-12-03T11:00:05"));
    exportPending({ state: s, dir, now: T("2026-12-03T11:00:05"), types: {}, routes: {} });
    const l = lines("2026-12-03-flights.csv");
    expect(l).toHaveLength(3);
    for (const line of l) expect(line.split(",").length).toBeGreaterThanOrEqual(FLIGHT_COLUMNS.length);
    expect(rowOf("2026-12-03-flights.csv", 0)).toMatchObject({ icao24: "OLD001", phase: "", flight_no: "" });
    expect(rowOf("2026-12-03-flights.csv", 1)).toMatchObject({ icao24: "N1", callsign: "CAL9" });
  });
  it("每小時檔案也一樣（欄位數一致）", () => {
    const oldH = HOURLY_COLUMNS.slice(0, 12);
    fs.writeFileSync(path.join(dir, "2026-12-03-hourly.csv"), "\uFEFF" + csvLine(oldH) + csvLine(oldH.map((c: string) => (c === "hour_start" ? "2026-12-03T09:00:00+08:00" : 0))));
    const s = newState();
    recordFlights(s, ok([]), T("2026-12-03T10:30:00"));
    recordFlights(s, ok([]), T("2026-12-03T11:00:05"));
    exportPending({ state: s, dir, now: T("2026-12-03T11:00:05"), types: {}, routes: {} });
    for (const line of lines("2026-12-03-hourly.csv").slice(1)) expect(line.split(",")).toHaveLength(HOURLY_COLUMNS.length);
  });
});

describe("航跡點檔（站長後台限定）", () => {
  const lastPos = () => new Map<string, number>();
  const plane = (o: Record<string, unknown> = {}) => ({ hex: "8990f2", flight: "CAL123", seen: 0.5, seen_pos: 1, alt: 5000, speed: 220.4, squawk: "1234", lat: 22.57321, lon: 120.34567, track: 271.2, vert_rate: -640, ...o }) as unknown as Plane;
  it("有位置、剛更新的才寫；表頭＝TRACK_COLUMNS；欄位值與格式", () => {
    const now = T("2026-12-03T10:00:10");
    const n = appendTracks({ dir, sample: ok([plane(), plane({ hex: "nopos", lat: undefined, lon: undefined }), plane({ hex: "old", seen_pos: 30 })]), now, lastPos: lastPos() });
    expect(n).toBe(1);
    const l = lines("2026-12-03-tracks.csv");
    expect(l[0]!.replace("\uFEFF", "")).toBe(TRACK_COLUMNS.join(","));
    expect(l[1]).toBe(`${twIso(now - 1000)},8990F2,CAL123,22.57321,120.34567,5000,220,271,-640,1234`);
  });
  it("同一個位置不寫兩次；位置更新了才再寫一列；ground 高度是 0", () => {
    const lp = lastPos();
    const t0 = T("2026-12-03T10:00:10");
    appendTracks({ dir, sample: ok([plane()]), now: t0, lastPos: lp });
    expect(appendTracks({ dir, sample: ok([plane({ seen_pos: 3 })]), now: t0 + 2000, lastPos: lp })).toBe(0); // 同一個位置（t0−1s）
    expect(appendTracks({ dir, sample: ok([plane({ seen_pos: 0.4, alt: "ground" })]), now: t0 + 4000, lastPos: lp })).toBe(1);
    expect(lines("2026-12-03-tracks.csv")).toHaveLength(3);
    expect(lines("2026-12-03-tracks.csv")[2]).toContain(",0,220,");
  });
  it("接收器離線／關機的輪詢不寫；換日寫進新的檔", () => {
    expect(appendTracks({ dir, sample: down, now: T("2026-12-03T10:00:10"), lastPos: lastPos() })).toBe(0);
    appendTracks({ dir, sample: ok([plane()]), now: T("2026-12-03T23:59:59"), lastPos: lastPos() });
    appendTracks({ dir, sample: ok([plane()]), now: T("2026-12-04T00:00:05"), lastPos: lastPos() });
    expect((listTrackFiles(dir) as { name: string }[]).map((f) => f.name)).toEqual(["2026-12-04-tracks.csv", "2026-12-03-tracks.csv"]);
  });
  it("航跡點檔不是公開欄位、不在 listFiles（nkust 列表）裡；保留 30 天、架次檔保留 90 天", () => {
    expect(Object.keys(PUBLIC_COLUMNS)).toEqual(["flights", "hourly", "daily"]);
    for (const k of Object.keys(PUBLIC_COLUMNS)) for (const c of ["lat", "lon", "icao24"]) expect((PUBLIC_COLUMNS as Record<string, string[]>)[k]).not.toContain(c);
    const now = T("2026-12-03T12:00:00");
    for (const name of ["2026-11-01-tracks.csv", "2026-11-10-tracks.csv", "2026-11-01-flights.csv", "2026-10-01-flights.csv", "2026-08-01-flights.csv"]) fs.writeFileSync(path.join(dir, name), "x");
    expect((listFiles(dir) as { name: string }[]).some((f) => f.name.includes("tracks"))).toBe(false);
    const s = newState();
    recordFlights(s, ok([]), now);
    exportPending({ state: s, dir, now: now + 3600_000, types: {}, routes: {} });
    const left = fs.readdirSync(dir);
    expect(left).not.toContain("2026-11-01-tracks.csv"); // 32 天前 → 刪
    expect(left).toContain("2026-11-10-tracks.csv"); // 23 天前 → 留
    expect(left).toContain("2026-11-01-flights.csv"); // 架次檔 32 天前 → 留
    expect(left).toContain("2026-10-01-flights.csv"); // 63 天前 → 留
    expect(left).not.toContain("2026-08-01-flights.csv"); // 124 天前 → 刪
  });
});
