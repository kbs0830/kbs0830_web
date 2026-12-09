import { describe, expect, it } from "vitest";
import { incidents } from "./incidents";
import { incidentsEn } from "./incidents-en";

// 事故報告的英文版：每一筆都要有、七個欄位都有字、沒有漢字（英文頁看得到）
describe("incidentsEn", () => {
  it("跟中文那份同一組 id", () => {
    expect(Object.keys(incidentsEn).toSorted()).toEqual(incidents.map((i) => i.id).toSorted());
  });
  it("每個欄位都有內容、沒有漢字", () => {
    for (const [id, e] of Object.entries(incidentsEn)) {
      for (const [k, v] of Object.entries(e)) {
        expect(v, `${id}.${k}`).not.toBe("");
        expect(v, `${id}.${k}`).not.toMatch(/\p{Script=Han}/u);
      }
    }
  });
});
