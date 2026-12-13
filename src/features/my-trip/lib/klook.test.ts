import { describe, expect, it } from "vitest";
import { tripKlook } from "@/features/my-trip/lib/klook";

// 測試用連結只放在這裡（設定檔 shared/site/klook.ts 是真連結，這裡用注入的參數測）
const TEST = { esim: "https://example.test/esim", attractions: { fk: "https://example.test/fukuoka", osaka: "https://example.test/osaka" } };
const EMPTY = { esim: "", attractions: {} };

describe("我的旅程的 Klook 聯盟連結", () => {
  it("設定檔空 → 不渲染", () => {
    expect(tripKlook({ cities: ["fk", "tokyo"] }, EMPTY)).toBeNull();
    expect(tripKlook({ cities: [] }, EMPTY)).toBeNull();
  });
  it("有 eSIM 連結 → 出現，沒有景點", () => {
    expect(tripKlook({ cities: ["tokyo"] }, { esim: TEST.esim, attractions: {} })).toEqual({ esim: TEST.esim, attraction: null });
  });
  it("景點只放行程城市：行程有福岡才出現福岡的；兩個城市都有連結只取行程裡的第一個", () => {
    expect(tripKlook({ cities: ["tokyo"] }, TEST)).toEqual({ esim: TEST.esim, attraction: null });
    expect(tripKlook({ cities: ["tokyo", "osaka", "fk"] }, TEST)?.attraction).toEqual({ url: TEST.attractions.osaka, city: "大阪" });
    expect(tripKlook({ cities: ["fk"] }, { esim: "", attractions: TEST.attractions })).toEqual({ esim: null, attraction: { url: TEST.attractions.fk, city: "福岡" } });
  });
  it("連結不是 https:// → 當成沒有", () => {
    expect(tripKlook({ cities: ["fk"] }, { esim: "javascript:alert(1)", attractions: { fk: "http://example.test/x" } })).toBeNull();
  });
});
