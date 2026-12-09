import { describe, expect, it } from "vitest";
import { lineOverviews, metroHeadline, minutesAgo, parseLiveBoard } from "./khh-metro";

const row = (StationID: string, TripHeadSign: string, EstimateTime: unknown, UpdateTime = "2026-12-06T18:39:10+08:00") => ({ StationID, StationName: { Zh_tw: "測", En: "T" }, TripHeadSign, EstimateTime, UpdateTime });

describe("parseLiveBoard", () => {
  it("站號對到既有高捷資料：站名、月台型式、線名都從那邊來", () => {
    const snap = parseLiveBoard([row("R10", "往小港", 2), row("R10", "往岡山車站", 0), row("R10", "往小港", 9)]);
    const s = snap.stations[0];
    expect(s.zh).toBe("美麗島");
    expect(s.line).toBe("紅線");
    expect(s.platform).toContain("島式");
    expect(s.dirs).toEqual([
      { dir: "往小港", mins: [2, 9] },
      { dir: "往岡山車站", mins: [0] },
    ]);
    expect(snap.updatedAt).toBe(Date.parse("2026-12-06T18:39:10+08:00"));
  });
  it("輕軌用 C 開頭站號、岡山延伸段併回紅線並排在主線之後", () => {
    const snap = parseLiveBoard([row("RK1", "往小港", 3), row("R3", "往岡山車站", 3), row("R4A", "往小港", 4), row("R4", "往小港", 4), row("C1", "順行方向", 1)]);
    expect(snap.stations.map((s) => s.code)).toEqual(["R3", "R4", "R4A", "RK1", "C1"]);
    expect(snap.stations.at(-1)?.system).toBe("klrt");
    expect(snap.stations.find((s) => s.code === "RK1")?.line).toBe("紅線");
  });
  it("缺欄位、EstimateTime 不是數字／負數／null 都不炸，只是少一筆；對不到的站號保留 API 給的站名", () => {
    const snap = parseLiveBoard([row("R10", "往小港", null), row("R10", "往小港", -1), row("R10", "往小港", "5"), { StationID: "X99", StationName: { Zh_tw: "新站" }, EstimateTime: 7 }, { EstimateTime: 3 }, undefined], 777);
    const r10 = snap.stations.find((s) => s.code === "R10")!;
    expect(r10.dirs).toEqual([]);
    const x = snap.stations.find((s) => s.code === "X99")!;
    expect(x.zh).toBe("新站");
    expect(x.dirs).toEqual([{ dir: "—", mins: [7] }]);
  });
  it("非陣列 → 空清單，更新時間用抓取時間", () => {
    expect(parseLiveBoard(null, 5)).toEqual({ stations: [], updatedAt: 5 });
  });
});

describe("lineOverviews", () => {
  const snap = parseLiveBoard([
    row("R10", "往小港", 2), row("R10", "往小港", 8), row("R10", "往岡山車站", 1),
    row("R11", "往小港", 12),
    row("O5", "往大寮", 4), row("O5", "往大寮", 44),
  ]);
  it("紅線：5 分鐘內有車的站數與最近一班；橘線同理", () => {
    const red = lineOverviews(snap).find((l) => l.line === "紅線")!;
    expect(red).toMatchObject({ stationCount: 2, soon: 1, soonest: 1 });
    expect(lineOverviews(snap).find((l) => l.line === "橘線")).toMatchObject({ stationCount: 1, soon: 1, soonest: 4 });
  });
  it("有站但沒有數字（EstimateTime 全壞）：不算有車，最近一班是 null", () => {
    const o = lineOverviews(parseLiveBoard([row("R10", "往小港", null)]));
    expect(o[0]).toMatchObject({ stationCount: 1, soon: 0, soonest: null });
  });
  it("metroHeadline：沒資料直說，有資料每條線一段", () => {
    expect(metroHeadline([])).toContain("讀不到");
    expect(metroHeadline(lineOverviews(snap))).toBe("紅線 1／2 站有車在 5 分鐘內進站；橘線 1／1 站有車在 5 分鐘內進站。");
  });
});

describe("minutesAgo", () => {
  it("四捨五入到分、不會是負的", () => {
    expect(minutesAgo(0, 3 * 60_000 + 20_000)).toBe(3);
    expect(minutesAgo(1000, 0)).toBe(0);
  });
});
