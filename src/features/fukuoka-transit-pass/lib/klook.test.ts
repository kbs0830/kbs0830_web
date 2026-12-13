import { describe, expect, it } from "vitest";
import { compare, emptyTrip, type Trip } from "@/features/fukuoka-transit-pass/lib/compare";
import { transitKlook } from "@/features/fukuoka-transit-pass/lib/klook";

// 測試用連結只放在這裡（設定檔 shared/site/klook.ts 是真連結，這裡用注入的參數測）
const TEST = { subwayDay: "https://example.test/subway-day", touristPass: "https://example.test/ftcp" };
const trip = (p: Partial<Trip>): Trip => ({ ...emptyTrip(), ...p });
const run = (p: Partial<Trip>) => compare(trip(p));

describe("福岡交通票券的 Klook 聯盟連結", () => {
  it("設定檔空 → 不渲染（就算結論是一日券）", () => {
    const c = run({ zones: [0, 3, 3, 0], touch: false }); // 6 趟 1,560 → 一日券 640 最划算
    expect(c.best.id).toBe("subway-day");
    expect(transitKlook(c, {})).toBeNull();
    expect(transitKlook(c, { subwayDay: "   " })).toBeNull();
  });
  it("有連結＋建議買地下鐵一日券 → 出現", () => {
    const c = run({ zones: [0, 3, 3, 0], touch: false });
    expect(transitKlook(c, TEST)).toEqual({ url: TEST.subwayDay, name: "地下鐵 1 日乘車券" });
  });
  it("有連結＋建議買 FUKUOKA TOURIST CITY PASS → 出現觀光通票的連結", () => {
    // 現行票價下幾乎湊不出「觀光通票最便宜」的行程，借真的結果把最佳選項換成它
    const c = run({ zones: [0, 3, 3, 0], touch: false });
    const ftcp = { ...c, best: { ...c.best, id: "ftcp" as const } };
    expect(transitKlook(ftcp, TEST)).toEqual({ url: TEST.touristPass, name: "FUKUOKA TOURIST CITY PASS" });
    expect(transitKlook(ftcp, { subwayDay: TEST.subwayDay })).toBeNull(); // 只填了地下鐵券的連結：通票不借用
  });
  it("有連結＋不划算（單買、觸碰封頂、打平）→ 不渲染", () => {
    const single = run({ zones: [1, 0, 0, 0] });
    expect(single.best.id).toBe("single");
    expect(transitKlook(single, TEST)).toBeNull();
    const touch = run({ zones: [0, 3, 3, 0], touch: true }); // 有觸碰封頂 640：不必買一日券
    expect(touch.best.id).toBe("touch");
    expect(transitKlook(touch, TEST)).toBeNull();
    const tied = run({ zones: [0, 0, 1, 1] }); // 剛好 640，全部打平，建議單買
    expect(tied.tiedWith).not.toBeNull();
    expect(transitKlook(tied, TEST)).toBeNull();
    expect(transitKlook(run({}), TEST)).toBeNull(); // 還沒選任何一趟
  });
  it("巴士一日券最划算 → 不渲染（Klook 沒有對應商品）", () => {
    const c = run({ zones: [0, 0, 0, 0], busRides: 8, busFare: 260, touch: false });
    expect(c.best.id).toBe("bus-day");
    expect(transitKlook(c, TEST)).toBeNull();
  });
});
