import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_KEEP_DAYS, backfillFromCsv, commercialCallsign, createCallsignIndex, flightKey, lookupFlight, readIndex, recordCallsigns } from "./radar-callsigns.js";
import { KEEP_DAYS } from "./radar.js";
import { twDate } from "./tw-time.js";

type Plane = { hex?: string; flight?: string; seen?: number };
const T0 = Date.parse("2026-12-09T02:00:00Z"); // 台灣 10:00
const DAY = 86_400_000;
const ok = (aircraft: Plane[]) => ({ reachable: true, rxConnected: true, shutdown: false, aircraft });
const empty = () => ({ v: 1, since: twDate(T0), days: {} as Record<string, string[]> });

describe("commercialCallsign：只收商用航班呼號", () => {
  it("航空公司三碼＋班號才收，大寫去空白", () => {
    expect(commercialCallsign("cal104  ")).toBe("CAL104");
    expect(commercialCallsign("EVA2195A")).toBe("EVA2195A");
  });
  it("私人機（註冊號當呼號）、空白、軍機代號不收", () => {
    for (const x of ["B55507", "JA123A", "N123AB", "B-18908", "", "   ", undefined, null, "RCH", "CAL12345"]) expect(commercialCallsign(x)).toBeNull();
  });
});

describe("flightKey：班號正規化", () => {
  it("ICAO 呼號與旅客班號、大小寫、空白、前導零都對到同一個鍵", () => {
    for (const q of ["CAL0126", "CAL126", "CI126", "ci 126", "CI-0126", " ci0126 "]) expect(flightKey(q)).toBe("CI126");
    expect(flightKey("UIA9177")).toBe("B79177");
    expect(flightKey("B7 9177")).toBe("B79177");
    expect(flightKey("7C2651")).toBe("7C2651");
  });
  it("對照表沒有的三碼照舊（去前導零）", () => {
    expect(flightKey("ABC012")).toBe("ABC12");
  });
  it("看不懂的回 null（註冊號 B-18908 去掉連字號後像 B1 的班號，會照查、只是索引裡不會有）", () => {
    for (const q of ["", "hello world", "12345", "CAL", "<script>", "x".repeat(40)]) expect(flightKey(q)).toBeNull();
  });
});

describe("recordCallsigns", () => {
  it("同一天同一班只記一次（去重），沒呼號、私人機、60 秒前的不收", () => {
    const idx = empty();
    recordCallsigns(idx, ok([{ flight: "CAL104", seen: 1 }, { flight: "CAL104 ", seen: 2 }, { flight: "B55507", seen: 1 }, { seen: 1 }, { flight: "EVA2195", seen: 120 }]), T0);
    recordCallsigns(idx, ok([{ flight: "cal104", seen: 1 }, { flight: "SJX800", seen: 3 }]), T0 + 2000);
    expect(idx.days[twDate(T0)]).toEqual(["CAL104", "SJX800"]);
  });
  it("接收器在線但沒有商用航班：今天也記一格（算進「有在收的天數」）", () => {
    const idx = empty();
    expect(recordCallsigns(idx, ok([{ flight: "B55507", seen: 1 }]), T0)).toBe(true);
    expect(idx.days[twDate(T0)]).toEqual([]);
    // 第二次沒有新東西：沒改到
    expect(recordCallsigns(idx, ok([]), T0 + 2000)).toBe(false);
  });
  it("接收器離線、卡在 shutdown：不記", () => {
    const idx = empty();
    recordCallsigns(idx, { reachable: false, rxConnected: false, shutdown: false, aircraft: [] }, T0);
    recordCallsigns(idx, { reachable: true, rxConnected: true, shutdown: true, aircraft: [{ flight: "CAL104", seen: 1 }] }, T0);
    expect(idx.days).toEqual({});
  });
  it("保留天數跟 radar.json 的 days 一樣（120 天），過期整天刪掉", () => {
    expect(KEEP_DAYS).toBe(120);
    expect(DEFAULT_KEEP_DAYS).toBe(KEEP_DAYS);
    const idx = empty();
    const old = twDate(T0 - 121 * DAY);
    const kept = twDate(T0 - 119 * DAY);
    idx.days[old] = ["CAL1"];
    idx.days[kept] = ["CAL2"];
    recordCallsigns(idx, ok([]), T0);
    expect(Object.keys(idx.days).sort()).toEqual([kept, twDate(T0)]);
  });
});

describe("lookupFlight", () => {
  const idx = empty();
  idx.days["2026-12-03"] = ["CAL0126", "EVA2195"];
  idx.days["2026-12-04"] = ["EVA2195"];
  idx.days["2026-12-05"] = [];
  idx.days["2026-12-06"] = ["CAL126"];
  it("N 天中 M 天、最近一次、收到的日子", () => {
    expect(lookupFlight(idx, "ci 126")).toEqual({ flight: "CI126", days: 4, hits: 2, last: "2026-12-06", from: "2026-12-03", to: "2026-12-06", dates: ["2026-12-03", "2026-12-06"] });
    expect(lookupFlight(idx, "BR2195")).toMatchObject({ hits: 2, last: "2026-12-04" });
  });
  it("沒收到過：hits 0、last null；看不懂的班號回 null", () => {
    expect(lookupFlight(idx, "JX800")).toMatchObject({ flight: "JX800", days: 4, hits: 0, last: null, dates: [] });
    expect(lookupFlight(idx, "???")).toBeNull();
  });
  it("回傳只有日期，沒有時間、位置、高度、識別碼", () => {
    const r = JSON.stringify(lookupFlight(idx, "CI126"));
    expect(r).not.toMatch(/T\d{2}:|lat|lon|alt|hex|icao24|registration|distance/i);
  });
});

describe("檔案：回填與輪詢寫檔", () => {
  let dir = "";
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-callsigns-"));
  });
  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  const csv = (date: string, rows: string[][]) =>
    fs.writeFileSync(
      path.join(dir, `${date}-flights.csv`),
      `﻿first_seen,icao24,callsign,registration\r\n${rows.map((r) => r.join(",")).join("\r\n")}\r\n`,
    );

  it("從每小時 CSV 回填：只拿 callsign 欄、只收商用、重跑不重複、超過 120 天的檔案跳過", () => {
    csv("2026-12-03", [["2026-12-03T00:00:38+08:00", "71C210", "KAL438", "HL8210"], ["x", "abc", "B55507", "B-55507"], ["x", "def", "KAL438", "HL8210"], ["x", "ghi", "\"CAL104\"", "\"B-1,8\""]]);
    csv(twDate(T0 - 130 * DAY), [["x", "a", "CAL9", "r"]]);
    fs.writeFileSync(path.join(dir, "2026-12-03-hourly.csv"), "hour_start,callsign\r\nx,EVA1\r\n");
    const idx = empty();
    expect(backfillFromCsv(idx, dir, T0)).toBe(1);
    backfillFromCsv(idx, dir, T0);
    expect(idx.days).toEqual({ "2026-12-03": ["KAL438", "CAL104"] });
    expect(idx.since).toBe("2026-12-03");
    expect(JSON.stringify(idx)).not.toMatch(/71C210|HL8210|B-55507/);
  });

  it("createCallsignIndex：第一次回填、之後只有新班號才寫檔；檔案內容只有日期與呼號", () => {
    const csvDir = path.join(dir, "csv");
    fs.mkdirSync(csvDir);
    fs.writeFileSync(path.join(csvDir, "2026-12-08-flights.csv"), "callsign\r\nEVA2195\r\n");
    const file = path.join(dir, "radar-callsigns.json");
    const idx = createCallsignIndex({ file, csvDir });
    idx.onSample(ok([{ hex: "71c210", flight: "CAL104", seen: 1 }]), T0);
    const first = readIndex(file);
    expect(first.backfilled).toBe(true);
    expect(first.days).toEqual({ "2026-12-08": ["EVA2195"], [twDate(T0)]: ["CAL104"] });
    expect(fs.readFileSync(file, "utf8")).not.toMatch(/71c210/i);
    const m1 = fs.statSync(file).mtimeMs;
    idx.onSample(ok([{ flight: "CAL104", seen: 1 }]), T0 + 2000);
    expect(fs.statSync(file).mtimeMs).toBe(m1); // 沒新東西不寫
    idx.onSample(ok([{ flight: "SJX800", seen: 1 }]), T0 + 4000);
    expect(readIndex(file).days[twDate(T0)]).toEqual(["CAL104", "SJX800"]);
  });

  it("檔案被別的 process 改過：讀回來再併，不蓋掉對方寫的", () => {
    const file = path.join(dir, "radar-callsigns.json");
    const idx = createCallsignIndex({ file });
    idx.onSample(ok([{ flight: "CAL104", seen: 1 }]), T0);
    const other = readIndex(file);
    other.days[twDate(T0)].push("EVA2195");
    fs.writeFileSync(file, JSON.stringify(other));
    fs.utimesSync(file, new Date(T0 + 10_000), new Date(T0 + 10_000));
    idx.onSample(ok([{ flight: "SJX800", seen: 1 }]), T0 + 2000);
    expect(readIndex(file).days[twDate(T0)].sort()).toEqual(["CAL104", "EVA2195", "SJX800"]);
  });
});
