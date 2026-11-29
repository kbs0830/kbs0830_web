import { describe, expect, it } from "vitest";
import { arcPoints, codesOfLine, fitBounds, parseRoutes, unwrapAirports, type PosterAirport } from "./flight-poster";

const db = new Map<string, PosterAirport>(
  [
    { iata: "TPE", lat: 25.078, lon: 121.233 },
    { iata: "NRT", lat: 35.769, lon: 140.389 },
    { iata: "LAX", lat: 33.943, lon: -118.408 },
    { iata: "FUK", lat: 33.586, lon: 130.451 },
  ].map((a) => [a.iata, a]),
);

describe("codesOfLine", () => {
  it("各種分隔都行、轉大寫", () => {
    expect(codesOfLine("tpe → nrt")).toEqual(["TPE", "NRT"]);
    expect(codesOfLine("TPE-NRT-LAX")).toEqual(["TPE", "NRT", "LAX"]);
    expect(codesOfLine("TPE,FUK")).toEqual(["TPE", "FUK"]);
  });
});

describe("parseRoutes", () => {
  it("一行三個代碼＝兩段；來回算同一條、次數累加", () => {
    const r = parseRoutes("TPE-NRT-LAX\nNRT TPE\n", db);
    expect(r.routes).toHaveLength(2);
    expect(r.routes.find((x) => [x.a, x.b].includes("NRT") && [x.a, x.b].includes("TPE"))?.count).toBe(2);
    expect(r.flights).toBe(3);
    expect(r.airports.map((a) => a.iata)).toEqual(["LAX", "NRT", "TPE"]);
    expect(r.totalKm).toBeGreaterThan(10000);
  });
  it("不認得的代碼列在 unknown，不會讓整行壞掉", () => {
    const r = parseRoutes("TPE ZZZ\nTPE FUK", db);
    expect(r.unknown).toEqual(["ZZZ"]);
    expect(r.routes).toHaveLength(1);
  });
  it("同一機場自己到自己忽略", () => {
    expect(parseRoutes("TPE TPE", db).routes).toHaveLength(0);
  });
});

describe("arcPoints", () => {
  it("起點終點對得上；跨 180 度經線時經度連續不跳", () => {
    const pts = arcPoints(db.get("NRT")!, db.get("LAX")!, 40);
    expect(pts[0].lon).toBeCloseTo(140.389, 1);
    expect(pts.at(-1)!.lat).toBeCloseTo(33.943, 1);
    for (let i = 1; i < pts.length; i++) expect(Math.abs(pts[i].lon - pts[i - 1].lon)).toBeLessThan(30);
  });
  it("兩點重合不出 NaN", () => {
    const pts = arcPoints(db.get("TPE")!, db.get("TPE")!, 4);
    expect(pts.every((p) => Number.isFinite(p.lat) && Number.isFinite(p.lon))).toBe(true);
  });
});

describe("fitBounds", () => {
  it("沒有點給世界範圍；很窄的範圍補到最小寬高", () => {
    expect(fitBounds([]).west).toBe(-180);
    const b = fitBounds([{ lat: 25, lon: 121 }, { lat: 25.1, lon: 121.1 }]);
    expect(b.east - b.west).toBeGreaterThanOrEqual(12);
  });
});

describe("unwrapAirports", () => {
  it("跨太平洋的機場轉到同一側：洛杉磯變成 241 度，緊接在東京後面", () => {
    const out = unwrapAirports([...db.values()]);
    const by = Object.fromEntries(out.map((a) => [a.iata, a.lon]));
    expect(by.LAX).toBeCloseTo(-118.408 + 360, 2);
    expect(by.TPE).toBeCloseTo(121.233, 2);
    expect(Math.max(...out.map((a) => a.lon)) - Math.min(...out.map((a) => a.lon))).toBeLessThan(180);
  });
  it("本來就在同一側的不動", () => {
    const out = unwrapAirports([db.get("TPE")!, db.get("NRT")!]);
    expect(out.map((a) => a.lon)).toEqual([121.233, 140.389]);
  });
});
