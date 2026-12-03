import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createFlightRecorder, csvCell, csvLine, emptyState, exportPending, FLIGHT_COLUMNS, hourKey, listFiles, recordFlights, twIso,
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
    expect(f[1]).toBe(
      `${twIso(T("2026-12-03T10:20:00") - 1000)},${twIso(T("2026-12-03T10:21:00") - 1000)},60,8990F2,CAL123,B-12345,A321,CAL,中華航空,"China, Airlines ""CAL""",TPE,KHH,RCTP,RCKH,5000,1000,220,2,1234`,
    );
    expect(f[2]).toContain(",AAA111,EVA1,,,EVA,長榮航空,,,,,,9000,9000,400,1,");
    const h = lines("2026-12-03-hourly.csv");
    expect(h[0].slice(1)).toMatch(/^hour_start,aircraft,sessions,/);
    expect(h[1]).toBe("2026-12-03T10:00:00+08:00,2,2,2,1,9000,1000,400,CAL:1 EVA:1,A321:1,100,3");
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
    expect(lines("2026-12-03-hourly.csv")[2]).toBe("2026-12-03T11:00:00+08:00,0,0,0,,,,,,,,0");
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
