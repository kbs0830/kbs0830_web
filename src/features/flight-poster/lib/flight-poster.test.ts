import { describe, expect, it } from "vitest";
import { arcPoints, codesOfLine, fitBounds, parseRoutes, placeLabels, unwrapAirports, type PosterAirport } from "./flight-poster";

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

describe("placeLabels（機場代碼避讓）", () => {
  const bounds = { x0: 0, y0: 0, x1: 800, y1: 500 };
  const wOf = (fs: number) => 3 * (fs * 0.7 + fs * 0.1);
  const boxOf = (l: { x: number; y: number }, fs: number) => ({ x0: l.x, y0: l.y - fs * 0.91, x1: l.x + wOf(fs), y1: l.y + fs * 0.22 });
  const overlap = (a: ReturnType<typeof boxOf>, b: ReturnType<typeof boxOf>) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

  it("離得遠的點都標在旁邊、不畫引線", () => {
    const r = placeLabels([{ iata: "AAA", x: 100, y: 100, weight: 1 }, { iata: "BBB", x: 500, y: 300, weight: 1 }], { fontSize: 15, bounds });
    expect(r.every((l) => l.show && l.leader === null)).toBe(true);
  });

  it("擠在一起的點：標出來的文字彼此不重疊，也不壓到任何點", () => {
    // 5 個機場各隔 30 單位（舊算法只看 34 以內只標第一個，隔 35 的就會壓到隔壁的字）
    const dots = ["TPE", "KHH", "RMQ", "TNN", "CYI"].map((iata, i) => ({ iata, x: 300 + i * 30, y: 250 + (i % 2) * 10, weight: 5 - i }));
    const r = placeLabels(dots, { fontSize: 15, bounds });
    const shown = r.filter((l) => l.show);
    expect(shown.length).toBeGreaterThanOrEqual(3);
    for (let i = 0; i < shown.length; i++) {
      for (let j = i + 1; j < shown.length; j++) expect(overlap(boxOf(shown[i], 15), boxOf(shown[j], 15))).toBe(false);
      for (const d of dots) {
        const dot = { x0: d.x - 4.5, y0: d.y - 4.5, x1: d.x + 4.5, y1: d.y + 4.5 };
        expect(overlap(boxOf(shown[i], 15), dot)).toBe(false);
      }
    }
  });

  it("位置不夠時留下 weight 大的（主要機場），其餘不標", () => {
    // 字級放大到 40（小螢幕預覽）、點又很密：只剩主要的
    const dots = Array.from({ length: 8 }, (_, i) => ({ iata: `A${String.fromCharCode(65 + i)}${String.fromCharCode(65 + i)}`, x: 400 + (i % 4) * 14, y: 250 + Math.floor(i / 4) * 14, weight: i === 3 ? 50 : 1 }));
    const r = placeLabels(dots, { fontSize: 40, bounds: { x0: 250, y0: 150, x1: 620, y1: 360 } });
    expect(r[3].show).toBe(true);
    expect(r.filter((l) => !l.show).length).toBeGreaterThan(0);
  });

  it("離點比較遠的位置會畫引線；文字不超出範圍", () => {
    const dots = Array.from({ length: 6 }, (_, i) => ({ iata: `B${i}B`, x: 400 + (i % 3) * 10, y: 250 + Math.floor(i / 3) * 10, weight: 6 - i }));
    const r = placeLabels(dots, { fontSize: 15, bounds });
    expect(r.some((l) => l.show && l.leader !== null)).toBe(true);
    for (const l of r.filter((x) => x.show)) {
      const b = boxOf(l, 15);
      expect(b.x0).toBeGreaterThanOrEqual(0);
      expect(b.x1).toBeLessThanOrEqual(800);
      expect(b.y0).toBeGreaterThanOrEqual(0);
      expect(b.y1).toBeLessThanOrEqual(500);
    }
  });

  it("貼在邊界的點：文字改放到另一側、不跑出範圍", () => {
    const r = placeLabels([{ iata: "EDG", x: 796, y: 4, weight: 1 }], { fontSize: 15, bounds });
    expect(r[0].show).toBe(true);
    expect(boxOf(r[0], 15).x1).toBeLessThanOrEqual(800);
  });
});
