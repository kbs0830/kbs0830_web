import { describe, expect, it } from "vitest";
import { QUIZ, TRAIN_TYPES } from "./train-types";

describe("台鐵車種", () => {
  it("決策流程：每個選項不是有下一題就是有結果、下一題存在、結果存在", () => {
    for (const q of Object.values(QUIZ)) for (const o of q.options) {
      expect(Boolean(o.next) !== Boolean(o.result)).toBe(true);
      if (o.next) expect(QUIZ[o.next]).toBeDefined();
      if (o.result) expect(TRAIN_TYPES.some((t) => t.id === o.result)).toBe(true);
    }
  });
  it("每個流程最後都走得到結果（沒有迴圈）", () => {
    const seen = new Set<string>();
    const walk = (id: string, path: string[]) => {
      expect(path).not.toContain(id);
      seen.add(id);
      for (const o of QUIZ[id].options) if (o.next) walk(o.next, [...path, id]);
    };
    walk("start", []);
    expect(seen.size).toBe(Object.keys(QUIZ).length);
  });
  it("英文欄位沒有漢字", () => {
    for (const t of TRAIN_TYPES) expect(JSON.stringify([t.en, t.oneEn, t.lookEn, t.seatEn, t.stopsEn, t.numberEn, t.noteEn])).not.toMatch(/\p{Script=Han}/u);
    for (const q of Object.values(QUIZ)) expect(JSON.stringify([q.qEn, q.options.map((o) => o.en)])).not.toMatch(/\p{Script=Han}/u);
  });
});
