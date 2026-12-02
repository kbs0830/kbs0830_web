import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { TownGeo } from "@/lib/election/types";
import { buildWaterMap, CLASSES, classify, COUNTIES, countyRange, DATA, LIMIT_MG_L, lookup, summary, townsOf, unionViewBox } from "./hardness";
// scripts/*.js 是 CommonJS
import gen from "../../../scripts/gen-water-hardness.js";

const geo = JSON.parse(readFileSync("public/election/geo-town.json", "utf8")) as TownGeo;

describe("classify（USGS 分級：≤60 軟、≤120 中等、≤180 硬、其餘很硬）", () => {
  it.each([
    [22.8, "soft"], [60, "soft"], [60.4, "moderate"], [120, "moderate"], [121, "hard"], [180, "hard"], [180.1, "very-hard"], [293, "very-hard"],
  ])("%s → %s", (v, id) => expect(classify(v).id).toBe(id));
  it("四級、門檻遞增、色階遞增", () => {
    expect(CLASSES.map((c) => c.id)).toEqual(["soft", "moderate", "hard", "very-hard"]);
    expect(CLASSES.map((c) => c.max)).toEqual([...CLASSES.map((c) => c.max)].toSorted((a, b) => a - b));
    expect(CLASSES.map((c) => c.k)).toEqual([...CLASSES.map((c) => c.k)].toSorted((a, b) => a - b));
  });
});

describe("資料檔", () => {
  it("每個縣市都是已知縣市、每個鄉鎮鍵都在底圖裡、數值是合理的正數且不超過標準上限", () => {
    for (const [c, towns] of Object.entries(DATA.towns)) {
      expect(COUNTIES).toContain(c);
      for (const [k, [v, name]] of Object.entries(towns)) {
        expect(geo.town[c]?.t[k], `${c}${k}`).toBeDefined();
        expect(name.length).toBeGreaterThan(1);
        expect(v).toBeGreaterThan(0);
        expect(v).toBeLessThanOrEqual(LIMIT_MG_L);
      }
    }
  });
  it("涵蓋範圍：台水公布的 19 縣市、341 個鄉鎮市區；台北、金門、連江沒有行政區數值", () => {
    const s = summary();
    expect(s.n).toBe(341);
    expect(s.counties).toBe(19);
    for (const c of ["台北市", "金門縣", "連江縣"]) expect(DATA.towns[c]).toBeUndefined();
    expect(countyRange("台北市")).toBeNull();
  });
  it("北水只有淨水場數值（3 座）、標準上限 300", () => {
    expect(DATA.taipei.plants).toHaveLength(3);
    expect(DATA.taipei.limit).toBe(LIMIT_MG_L);
  });
  it("lookup／townsOf：2018 年後的新名稱對到 2010 年底圖的鍵", () => {
    expect(lookup("桃園市", "桃園")?.name).toBe("桃園區");
    expect(lookup("苗栗縣", "頭份")?.name).toBe("頭份市");
    expect(townsOf("澎湖縣").map((t) => t.value)).toEqual(townsOf("澎湖縣").map((t) => t.value).toSorted((a, b) => a - b));
  });
});

describe("buildWaterMap", () => {
  it("全台：每個底圖鄉鎮一個單位，有數值的 341 個上色、其餘灰色且寫「沒有資料」", () => {
    const v = buildWaterMap(null, geo)!;
    const total = Object.values(geo.town).reduce((a, c) => a + Object.keys(c.t).length, 0);
    expect(v.units).toHaveLength(total);
    expect(v.units.filter((u) => !u.nodata)).toHaveLength(341);
    expect(v.nodata).toBe(total - 341);
    expect(v.units.find((u) => u.k === "台北市/大安")?.tip).toContain("沒有資料");
    expect(v.units.find((u) => u.k === "台北市/大安")?.nodata).toBe(true);
  });
  it("單一縣市用該縣市的視窗；不存在的縣市回 null；英文提示沒有「沒有資料」", () => {
    expect(buildWaterMap("台南市", geo)!.vb).toEqual(geo.town["台南市"].vb);
    expect(buildWaterMap("火星市", geo)).toBeNull();
    expect(buildWaterMap("台北市", geo, "en")!.units[0].tip).toContain("no data");
  });
  it("全台視窗：給了縣市界視窗就用它（不被金門、連江的真實位置拉大）", () => {
    const vb: [number, number, number, number] = [108.803, -25.6, 2.832, 3.9];
    expect(buildWaterMap(null, geo, "zh-Hant", DATA, vb)!.vb).toEqual(vb);
    expect(buildWaterMap("澎湖縣", geo, "zh-Hant", DATA, vb)!.vb).toEqual(geo.town["澎湖縣"].vb);
  });
  it("全台視窗涵蓋每個縣市的視窗", () => {
    const [x, y, w, h] = unionViewBox(geo);
    for (const c of Object.values(geo.town)) {
      expect(c.vb[0]).toBeGreaterThanOrEqual(x);
      expect(c.vb[1]).toBeGreaterThanOrEqual(y);
      expect(c.vb[0] + c.vb[2]).toBeLessThanOrEqual(x + w + 1e-9);
      expect(c.vb[1] + c.vb[3]).toBeLessThanOrEqual(y + h + 1e-9);
    }
  });
});

describe("scripts/gen-water-hardness.js build()", () => {
  const TW = "檢驗項目,縣市別,鄉鎮市區別,檢驗數值,單位\n總硬度,桃園市,桃園區,92.9,毫克/公升\n總硬度,臺南市,安平區,100,毫克/公升\n";
  const TP = "項次,檢驗項目,單位,水質標準限值,方法偵測極限數值,直潭淨水場數值,長興淨水場數值,公館淨水場數值\n15,總硬度,mg/L,300,0.679,26.8,26.2,26.3\n";
  it("臺→台、新舊鄉鎮名對到底圖鍵、讀出北水三座淨水場", () => {
    const b = gen.build(TW, TP, geo) as { towns: Record<string, Record<string, [number, string]>>; taipei: { plants: { value: number }[] } };
    expect(b.towns["桃園市"]["桃園"]).toEqual([92.9, "桃園區"]);
    expect(b.towns["台南市"]["安平"][0]).toBe(100);
    expect(b.taipei.plants.map((p) => p.value)).toEqual([26.8, 26.2, 26.3]);
  });
  it("對不到底圖的鄉鎮、不是總硬度、單位不對、數值不合法都直接失敗（不猜）", () => {
    expect(() => gen.build(TW.replace("安平區", "火星區"), TP, geo)).toThrow(/對不到/);
    expect(() => gen.build(TW.replace("總硬度,桃園", "濁度,桃園"), TP, geo)).toThrow(/檢驗項目/);
    expect(() => gen.build(TW.replace("毫克/公升", "度"), TP, geo)).toThrow(/單位/);
    expect(() => gen.build(TW.replace("92.9", "abc"), TP, geo)).toThrow(/數值/);
  });
});
