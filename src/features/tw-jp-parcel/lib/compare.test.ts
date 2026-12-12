import { describe, expect, it } from "vitest";
import { airTwd, billedKgOf, clampKg, compare, emsTwd, epacketTwd, quotes, seaTwd, verdict, volumeKg, weightPhrase, within } from "@/features/tw-jp-parcel/lib/compare";
import { TW_JP_PARCEL_FAQ } from "@/features/tw-jp-parcel/lib/faq";

// 對照點全是 2026-12-12 在中華郵政官網讀到的原文數字（見 data/rates.ts）
describe("EMS（亞洲其他、商品價）逐點對照官網", () => {
  it.each([
    [0.5, 450], [1, 530], [1.5, 610], [2, 690], [2.5, 770], [3, 850], [3.5, 920], [5, 1130], [10, 1830],
    [10.5, 1890], [15, 2430], [20, 3030], [20.5, 3080], [25, 3530], [30, 4030],
  ])("%s 公斤 = %s", (kg, twd) => expect(emsTwd(kg)).toBe(twd));
});

describe("航空包裹：起重 0.5 公斤 425、每續重 0.5 公斤 55", () => {
  it.each([[0.5, 425], [1, 480], [2, 590], [5, 920], [30, 3670]])("%s 公斤 = %s", (kg, twd) => expect(airTwd(kg)).toBe(twd));
});

describe("水陸包裹：官網 1～20 公斤逐點、整公斤計", () => {
  it.each([[1, 400], [2, 470], [5, 680], [10, 1030], [15, 1380], [20, 1730], [30, 2430]])("%s 公斤 = %s", (kg, twd) => expect(seaTwd(kg)).toBe(twd));
  it("1.5 公斤以 2 公斤計", () => expect(seaTwd(1.5)).toBe(470));
});

describe("國際 e 小包：100 公克 100、每續重 100 公克 20（官網 200g=120、500g=180、1000g=280、2000g=480）", () => {
  it.each([[0.1, 100], [0.2, 120], [0.5, 180], [1, 280], [1.5, 380], [2, 480]])("%s 公斤 = %s", (kg, twd) => expect(epacketTwd(kg)).toBe(twd));
  it("不足 100 公克以 100 公克計", () => expect(epacketTwd(0.15)).toBe(120));
});

describe("重量與材積", () => {
  it("clampKg 0.5 刻度、上下限", () => {
    expect(clampKg(0)).toBe(0.5);
    expect(clampKg(1.3)).toBe(1.5);
    expect(clampKg(99)).toBe(30);
    expect(clampKg(Number.NaN)).toBe(0.5);
  });
  it("材積重量＝長×寬×高÷6000，取較重者進位到 0.5", () => {
    expect(volumeKg({ lengthCm: 60, widthCm: 40, heightCm: 30 })).toBe(12);
    expect(billedKgOf({ kg: 3, dims: { lengthCm: 60, widthCm: 40, heightCm: 30 } })).toBe(12);
    expect(billedKgOf({ kg: 3, dims: { lengthCm: 20, widthCm: 20, heightCm: 20 } })).toBe(3);
    expect(billedKgOf({ kg: 2, dims: { lengthCm: 30, widthCm: 20, heightCm: 21 } })).toBe(2.5);
    expect(billedKgOf({ kg: 2 })).toBe(2);
  });
});

describe("compare", () => {
  it("1 公斤：e 小包最便宜、EMS 最快", () => {
    const c = compare({ kg: 1 });
    expect(c.cheapest?.id).toBe("epacket");
    expect(c.cheapest?.twd).toBe(280);
    expect(c.fastest?.id).toBe("ems");
    expect(c.same).toBe(false);
  });
  it("5 公斤：e 小包不能用，水陸最便宜", () => {
    const c = compare({ kg: 5 });
    expect(quotes({ kg: 5 }).find((q) => q.id === "epacket")?.blocked).toContain("2 公斤");
    expect(c.cheapest?.id).toBe("sea");
    expect(c.cheapest?.twd).toBe(680);
    expect(c.fastest?.twd).toBe(1130);
  });
  it("材積把大箱子推到更高級距，也可能讓 e 小包失效", () => {
    const big = { kg: 1, dims: { lengthCm: 50, widthCm: 40, heightCm: 40 } };
    expect(quotes(big).find((q) => q.id === "epacket")?.blocked).toContain("尺寸");
    expect(billedKgOf(big)).toBe(13.5);
    expect(compare(big).cheapest?.id).toBe("sea");
  });
  it("超過 30 公斤計費重量：全部不能用", () => {
    const c = compare({ kg: 2, dims: { lengthCm: 100, widthCm: 60, heightCm: 40 } });
    expect(c.usable).toHaveLength(0);
    expect(verdict(c, { kg: 2 })).toContain("30 公斤");
  });
  it("預算與時限篩選", () => {
    const c = compare({ kg: 5 });
    expect(within(c, { budget: 1000 }).map((q) => q.id).sort()).toEqual(["air", "sea"]);
    expect(within(c, { maxDays: 3 }).map((q) => q.id)).toEqual(["ems"]);
    expect(within(c, { budget: 500, maxDays: 3 })).toHaveLength(0);
    expect(verdict(c, { kg: 5 }, { budget: 500, maxDays: 3 })).toContain("沒有任何方式");
    expect(verdict(c, { kg: 5 }, { budget: 1000 })).toContain("國際水陸");
  });
  it("白話結論有最便宜、最快與差額", () => {
    const v = verdict(compare({ kg: 5 }), { kg: 5 });
    expect(v).toContain("NT$ 680");
    expect(v).toContain("NT$ 1,130");
    expect(v).toContain("多付 NT$ 450");
  });
});

describe("結論的重量用計費重量", () => {
  const big = { kg: 5, dims: { lengthCm: 60, widthCm: 40, heightCm: 40 } }; // 材積 16 公斤
  it("沒有尺寸或材積較小：照實重", () => {
    expect(weightPhrase(compare({ kg: 5 }), { kg: 5 })).toMatchObject({ volumetric: false, text: "5 公斤" });
    const small = { kg: 5, dims: { lengthCm: 30, widthCm: 20, heightCm: 20 } };
    expect(weightPhrase(compare(small), small).volumetric).toBe(false);
    expect(verdict(compare(small), small)).toContain("5 公斤寄日本");
  });
  it("大箱子：結論寫材積重與實重，不再只寫 5 公斤", () => {
    const w = weightPhrase(compare(big), big);
    expect(w).toMatchObject({ volumetric: true, mixed: false, billedKg: 16 });
    const v = verdict(compare(big), big);
    expect(v).toContain("以材積重 16 公斤計費（實重 5 公斤）");
    expect(v).not.toMatch(/^5 公斤/);
    expect(v).toContain("NT$ 1,"); // 材積重 16 公斤的價格（最快的 EMS 超過一千）
  });
  it("e 小包只看實重：e 小包能用但其他被材積加價時，不暗示同一個重量", () => {
    const mid = { kg: 1, dims: { lengthCm: 40, widthCm: 30, heightCm: 20 } }; // 材積 4 公斤，e 小包尺寸可用
    const c = compare(mid);
    expect(c.quotes.find((q) => q.id === "epacket")?.twd).not.toBeNull();
    const w = weightPhrase(c, mid);
    expect(w.mixed).toBe(true);
    expect(w.text).toContain("實重 1 公斤");
    expect(w.text).toContain("材積重 4 公斤");
    expect(w.text).toContain("e 小包只看實重");
  });
  it("有預算限制時結論也帶計費重量", () => {
    expect(verdict(compare(big), big, { budget: 9999 })).toContain("以材積重 16 公斤計費");
  });
  it("全部不能寄時照舊", () => {
    const c = compare({ kg: 2, dims: { lengthCm: 100, widthCm: 60, heightCm: 40 } });
    expect(weightPhrase(c, { kg: 2 }).volumetric).toBe(false);
  });
});

describe("FAQ 數字與計算一致", () => {
  it("每題都有出處", () => {
    expect(TW_JP_PARCEL_FAQ.length).toBeGreaterThanOrEqual(2);
    for (const f of TW_JP_PARCEL_FAQ) expect(f.source?.url).toMatch(/^https:\/\//);
  });
  it("第一題的數字", () => {
    expect(TW_JP_PARCEL_FAQ[0].a).toContain("NT$ 280");
    expect(TW_JP_PARCEL_FAQ[0].a).toContain("NT$ 1,130");
  });
});
