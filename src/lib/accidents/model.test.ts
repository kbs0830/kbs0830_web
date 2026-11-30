import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { argMax, cellValue, changePct, coreBox, hotspotKey, hourSeries, mergeBy, periodIdx, periodTotals, range, rank, sevTotal, sumAt, type AccidentData } from "./model";

// 高雄交通事故統計（public/accidents/kaohsiung.json，scripts/build-kaohsiung-accidents.py 產生）的篩選函式與資料完整性。
// 資料完整性那組是「抓回來的官方檔哪裡不對勁就叫」：上次就是座標填成預設值，排行第一變成第二名的 10 倍。

const d = JSON.parse(readFileSync(path.join(process.cwd(), "public", "accidents", "kaohsiung.json"), "utf8")) as AccidentData & { geoUsable: Record<string, number> };
const ny = d.years.length;
const all = range(ny);

describe("基本篩選函式", () => {
  it("periodIdx／sumAt／changePct／argMax", () => {
    expect(periodIdx(3, null)).toEqual([0, 1, 2]);
    expect(periodIdx(3, 1)).toEqual([1]);
    expect(sumAt([1, 2, 3, 4], [1, 3])).toBe(6);
    expect(changePct(200, 150)).toBeCloseTo(-25, 10);
    expect(changePct(0, 5)).toBe(0);
    expect(argMax([1, 9, 3, 9])).toBe(1);
  });
  it("cellValue：全部事故取前半、只看 A1 取後半", () => {
    const cell = [10, 20, 5, 6, 7, 1, 2, 3]; // x, y, 3 年的事故數, 3 年的 A1 數
    expect(cellValue(cell, 3, [0, 1, 2], "all")).toBe(18);
    expect(cellValue(cell, 3, [1], "all")).toBe(6);
    expect(cellValue(cell, 3, [0, 1, 2], "a1")).toBe(6);
    expect(cellValue(cell, 3, [2], "a1")).toBe(3);
  });
  it("hotspotKey", () => {
    expect(hotspotKey({ years: [2018, 2019] }, null, "all")).toBe("all");
    expect(hotspotKey({ years: [2018, 2019] }, 1, "all")).toBe("2019");
    expect(hotspotKey({ years: [2018, 2019] }, null, "a1")).toBe("a1:all");
    expect(hotspotKey({ years: [2018, 2019] }, 0, "a1")).toBe("a1:2018");
  });
  it("mergeBy／rank：A1＋A2 合併、只看 A1 時只取 A1、依期間加總取前幾名", () => {
    const m = { A1: { 甲: [1, 0], 乙: [0, 2] }, A2: { 甲: [10, 10], 丙: [5, 5] } };
    expect(mergeBy(m, "all")).toEqual({ 甲: [11, 10], 乙: [0, 2], 丙: [5, 5] });
    expect(mergeBy(m, "a1")).toEqual({ 甲: [1, 0], 乙: [0, 2] });
    const r = rank(mergeBy(m, "all"), [0, 1], 100, 2);
    expect(r.map((x) => x.label)).toEqual(["甲", "丙"]);
    expect(r[0]).toMatchObject({ n: 21, pct: 21 });
  });
});

describe("kaohsiung.json 資料完整性", () => {
  it("年份連續、每年都有統計與全國對照", () => {
    expect(d.years).toEqual(Array.from({ length: ny }, (_, i) => d.years[0] + i));
    for (const y of d.years) {
      expect(d.yearly[String(y)].a1, String(y)).toBeGreaterThan(50);
      expect(d.yearly[String(y)].a2, String(y)).toBeGreaterThan(10_000);
      expect(d.national[String(y)].a1).toBeGreaterThan(d.yearly[String(y)].a1);
    }
  });
  it("每小時的事故數加總 ＝ 逐年統計（時段沒有掉事故）", () => {
    for (const cls of ["A1", "A2"] as const) {
      const hourTotal = d.hourly[cls].flat().reduce((s, v) => s + v, 0);
      const yearTotal = Object.values(d.yearly).reduce((s, v) => s + (cls === "A1" ? v.a1 : v.a2), 0);
      expect(hourTotal, cls).toBe(yearTotal);
    }
    const t = periodTotals(d, all);
    expect(hourSeries(d, all, "all").reduce((s, v) => s + v, 0)).toBe(t.accidents);
    expect(hourSeries(d, all, "a1").reduce((s, v) => s + v, 0)).toBe(t.a1);
    expect(sevTotal(t, "a1")).toBe(t.a1);
  });
  it("星期×小時熱度圖：7 × 24，加總 ＝ 全部事故", () => {
    expect(d.weekHour).toHaveLength(7);
    for (const row of d.weekHour) expect(row).toHaveLength(24);
    expect(d.weekHour.flat().reduce((s, v) => s + v, 0)).toBe(periodTotals(d, all).accidents);
  });
  it("格子：欄位數對、都是整數、事故數加總不超過全部（排除了座標不可用的）", () => {
    for (const c of d.cells) {
      expect(c).toHaveLength(2 + 2 * ny);
      for (const v of c) expect(Number.isInteger(v)).toBe(true);
      for (let i = 0; i < ny; i++) expect(c[2 + ny + i]).toBeLessThanOrEqual(c[2 + i]); // A1 ≤ 全部
    }
    const sum = d.cells.reduce((s, c) => s + cellValue(c, ny, all, "all"), 0);
    expect(sum).toBeLessThanOrEqual(periodTotals(d, all).accidents);
    expect(sum).toBeGreaterThan(periodTotals(d, all).accidents * 0.8); // 排除的不該超過兩成
  });
  it("格子都落在高雄的地圖範圍附近（座標轉換沒壞、沒有海上或台北的點）", () => {
    const [, , w, h] = d.geo.vb;
    const margin = 60; // 0.06 個地圖單位 ≈ 6 公里，沿海的點可以在海上一點
    const out = d.cells.filter((c) => c[0] < -margin || c[0] > w * 1000 + margin || c[1] < -margin || c[1] > h * 1000 + margin);
    expect(out.length).toBe(0);
  });
  it("座標可用的比例：每年都在 75%～100% 之間（排除太多或沒排除都不對勁）", () => {
    for (const y of d.years) {
      expect(d.geoUsable[String(y)], String(y)).toBeGreaterThan(0.75);
      expect(d.geoUsable[String(y)], String(y)).toBeLessThan(0.995);
    }
  });
  it("熱點排行：由多到少、A1 ≤ 件數、名稱乾淨、每個期間都有", () => {
    const keys = ["all", "a1:all", ...d.years.flatMap((y) => [String(y), `a1:${y}`])];
    for (const k of keys) {
      const rows = d.hotspots[k];
      expect(rows?.length, k).toBeGreaterThan(5);
      for (let i = 0; i < rows.length; i++) {
        expect(rows[i].a1).toBeLessThanOrEqual(rows[i].n);
        expect(rows[i].name).not.toContain("高雄市");
        expect(rows[i].name.length).toBeGreaterThan(1);
        if (i) expect(rows[i].n).toBeLessThanOrEqual(rows[i - 1].n);
      }
    }
  });
  it("預設座標防呆：全部年份的第一名不會是第二名的 2 倍以上（預設座標的典型症狀）", () => {
    const a = d.hotspots.all;
    expect(a[0].n).toBeLessThan(a[1].n * 2);
    // 一個 200 公尺的格子，一年超過 120 起傷亡事故也太離譜
    expect(a[0].n / d.years.length).toBeLessThan(120);
  });
  it("涉入車種、第 1 當事者車種：括號版與非括號版已合併，「人」寫成行人", () => {
    for (const m of [d.involve, d.firstKind]) for (const cls of ["A1", "A2"] as const) for (const k of Object.keys(m[cls])) expect(k, k).not.toMatch(/[()（）]/);
    expect(Object.keys(d.involve.A1)).toContain("機車");
    expect(Object.keys(d.involve.A1)).toContain("行人");
    expect(Object.keys(d.involve.A1)).not.toContain("人");
  });
  it("年齡分組：加總不超過 A1／A2 事故數", () => {
    for (const cls of ["A1", "A2"] as const) {
      const n = d.ages[cls].counts.flat().reduce((s, v) => s + v, 0);
      expect(n).toBeLessThanOrEqual(periodTotals(d, all)[cls === "A1" ? "a1" : "a2"]);
      expect(d.ages[cls].labels).toHaveLength(d.ages[cls].counts.length);
    }
  });
});

describe("coreBox（市區放大範圍）", () => {
  const box = coreBox(d);
  const [vx, vy, vw, vh] = d.geo.vb;
  it("長寬比跟整張地圖一樣（圓點才不會變橢圓）", () => {
    expect(box[2] / box[3]).toBeCloseTo(vw / vh, 6);
  });
  it("比整張地圖小很多、而且在整張地圖的範圍內有交集", () => {
    expect(box[2]).toBeLessThan(vw * 0.6);
    expect(box[0] + box[2]).toBeGreaterThan(vx);
    expect(box[0]).toBeLessThan(vx + vw);
    expect(box[1] + box[3]).toBeGreaterThan(vy);
    expect(box[1]).toBeLessThan(vy + vh);
  });
});
