import { describe, expect, it } from "vitest";
import { compare, PRESETS, type Compare } from "@/features/jr-pass/lib/calc";
import { jrPassKlook } from "@/features/jr-pass/lib/klook";
import { SEGMENTS } from "@/features/jr-pass/lib/segments";

// 測試用連結只放在這裡（設定檔 shared/site/klook.ts 是真連結，這裡用注入的參數測）
const TEST = { nationwide: "https://example.test/jrp-all", "kyushu-north": "https://example.test/kyushu-north", hokkaido: "https://example.test/hokkaido" };
const run = (id: string) => {
  const p = PRESETS.find((x) => x.id === id)!;
  return compare(SEGMENTS, p.picks, { days: p.days, nozomi: false });
};
// 現有常見行程沒有「全國 JR Pass 最便宜」的，借真的結果改成全國券最便宜
const nationwide = (): Compare => ({ ...run("golden"), best: "jrp" });

describe("JR Pass 的 Klook 聯盟連結", () => {
  it("設定檔空 → 不渲染（三種結論都是 null）", () => {
    expect(jrPassKlook(run("west"), {})).toBeNull();
    expect(jrPassKlook(run("kyushu"), {})).toBeNull();
    expect(jrPassKlook(nationwide(), {})).toBeNull();
    // 填了不是 https:// 的（貼錯）也當成沒有
    expect(jrPassKlook(nationwide(), { nationwide: "klook.com/abc" })).toBeNull();
  });
  it("有連結＋結論是買 Pass 划算 → 出現（全國券、地區券各用自己的連結）", () => {
    expect(run("kyushu").best).toBe("regional");
    const k = jrPassKlook(run("kyushu"), TEST);
    expect(k?.url).toBe(TEST["kyushu-north"]);
    expect(k?.name).toMatch(/日）$/);
    expect(jrPassKlook(run("hokkaido"), TEST)?.url).toBe(TEST.hokkaido);
    expect(jrPassKlook(nationwide(), TEST)).toEqual({ url: TEST.nationwide, name: "全國 JR Pass（7 日）" });
  });
  it("有連結＋單買最便宜（不划算）→ 不渲染", () => {
    for (const id of ["west", "golden", "long"]) {
      expect(run(id).best).toBe("single");
      expect(jrPassKlook(run(id), TEST)).toBeNull();
    }
  });
  it("沒選任何區段 → 不渲染；地區券組合裡沒有任何一張填了連結 → 不渲染", () => {
    expect(jrPassKlook(compare(SEGMENTS, {}, { days: 7, nozomi: false }), TEST)).toBeNull();
    expect(jrPassKlook(run("kyushu"), { nationwide: TEST.nationwide })).toBeNull();
  });
});
