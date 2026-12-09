import { describe, expect, it } from "vitest";
import { BOTTLES, EMPTY, QUICK, SRC, bottlesMl, checkCustoms, worstLevel, type CustomsInput } from "./rules";

const run = (p: Partial<CustomsInput>) => checkCustoms({ ...EMPTY, ...p });
const one = (p: Partial<CustomsInput>) => {
  const r = run(p);
  expect(r).toHaveLength(1);
  return r[0];
};

describe("taiwan-customs 酒", () => {
  it("兩瓶四合瓶＝1.44 公升，免稅", () => {
    expect(one({ alcoholMl: bottlesMl({ yongo: 2 }) }).level).toBe("ok");
  });
  it("剛好 1.5 公升還是免稅；多 1ml 就要申報", () => {
    expect(one({ alcoholMl: 1500 }).level).toBe("ok");
    expect(one({ alcoholMl: 1501 }).level).toBe("declare");
  });
  it("一升瓶一支＝1.8 公升，超過 0.3 公升", () => {
    const f = one({ alcoholMl: bottlesMl({ issho: 1 }) });
    expect(f.level).toBe("declare");
    expect(f.zh).toContain("0.3 公升");
  });
  it("超過 5 公升＝超過旅客上限", () => {
    expect(one({ alcoholMl: 5000 }).level).toBe("declare");
    expect(one({ alcoholMl: 5001 }).level).toBe("over");
  });
  it("未滿 18 歲不能帶酒；18、19 歲可以", () => {
    expect(one({ alcoholMl: 350, age: "u18" }).level).toBe("banned");
    expect(one({ alcoholMl: 350, age: "u20" }).level).toBe("ok");
  });
  it("加總沒有浮點尾巴", () => {
    expect(one({ alcoholMl: bottlesMl({ can: 1, yongo: 1 }) }).zh).toContain("1.07 公升");
  });
});

describe("taiwan-customs 菸", () => {
  it("一條 200 支免稅，201 支要申報，1,001 支超過上限", () => {
    expect(one({ cigs: 200 }).level).toBe("ok");
    expect(one({ cigs: 201 }).level).toBe("declare");
    expect(one({ cigs: 1001 }).level).toBe("over");
  });
  it("雪茄 25 支免稅", () => {
    expect(one({ cigars: 25 }).level).toBe("ok");
    expect(one({ cigars: 26 }).level).toBe("declare");
  });
  it("未滿 20 歲不能帶菸", () => {
    expect(one({ cigs: 20, age: "u20" }).level).toBe("banned");
  });
  it("兩種菸一起帶：三選一，建議申報", () => {
    const f = one({ cigs: 100, cigars: 5 });
    expect(f.level).toBe("declare");
    expect(f.zh).toContain("三選一");
  });
  it("加熱菸在數量內也提醒只限指定菸品", () => {
    const f = one({ heated: 200 });
    expect(f.level).toBe("declare");
    expect(f.zh).toContain("指定菸品");
  });
  it("電子煙不能帶", () => {
    expect(one({ ecig: true }).level).toBe("banned");
  });
});

describe("taiwan-customs 其他", () => {
  it("其他物品 35,000 元內免稅", () => {
    expect(one({ goodsTwd: 35_000 }).level).toBe("ok");
    expect(one({ goodsTwd: 35_001 }).level).toBe("declare");
  });
  it("成藥每種 12、合計 36", () => {
    expect(one({ otcMax: 12, otcTotal: 36 }).level).toBe("ok");
    expect(one({ otcMax: 13, otcTotal: 13 }).level).toBe("over");
    expect(one({ otcMax: 10, otcTotal: 37 }).level).toBe("over");
  });
  it("合計小於最多那一種時，用最多那一種當合計", () => {
    expect(one({ suppMax: 5, suppTotal: 0 }).zh).toContain("共 5 盒");
  });
  it("隱形眼鏡同一度數 60 片", () => {
    expect(one({ lensMax: 60 }).level).toBe("ok");
    expect(one({ lensMax: 90 }).level).toBe("over");
  });
  it("茶葉 1 公斤內 ok，1.2 公斤超過；食品總重自動含茶葉", () => {
    const r = run({ teaKg: 1.2 });
    expect(r.find((f) => f.id === "farm")?.level).toBe("over");
    expect(r.find((f) => f.id === "food")?.level).toBe("ok");
  });
  it("食品 6 公斤內 ok、超過 over", () => {
    expect(one({ foodKg: 6 }).level).toBe("ok");
    expect(one({ foodKg: 6.5 }).level).toBe("over");
  });
  it("新臺幣現金 10 萬為限", () => {
    expect(one({ cashTwd: 100_000 }).level).toBe("ok");
    expect(one({ cashTwd: 100_001 }).level).toBe("declare");
  });
  it("什麼都沒填就沒有結果；最嚴重的那項決定整體", () => {
    expect(run({})).toEqual([]);
    expect(worstLevel(run({ alcoholMl: 2000, ecig: true }))).toBe("banned");
    expect(worstLevel(run({ alcoholMl: 2000 }))).toBe("declare");
    expect(worstLevel([])).toBe("ok");
  });
});

describe("taiwan-customs 資料", () => {
  it("品項速查每項都有中日文答案、出處存在", () => {
    for (const q of QUICK) {
      expect(q.ansZh.length).toBeGreaterThan(4);
      expect(q.ansJa.length).toBeGreaterThan(4);
      expect(SRC[q.src].url).toMatch(/^https:\/\/(web\.customs\.gov\.tw|www\.aphia\.gov\.tw|law\.moj\.gov\.tw)\//);
    }
    expect(new Set(QUICK.map((q) => q.id)).size).toBe(QUICK.length);
  });
  it("日文不能混進繁體專用字（臺、灣以外的常見錯字）", () => {
    for (const q of QUICK) expect(q.ansJa).not.toMatch(/[們這說檢證]/);
  });
  it("瓶子容量", () => {
    expect(BOTTLES.map((b) => b.ml)).toEqual([350, 720, 750, 1800]);
  });
});

// 英文版（2026-12-08）：英文頁看得到的字不能有漢字、日文假名；官方有英文頁的出處要連英文頁、沒有的要標 (Chinese)
describe("taiwan-customs 英文", () => {
  const CJK = /[぀-ヿ㐀-鿿]/;
  const allInputs: Partial<CustomsInput>[] = [
    { age: "u18", alcoholMl: 1000, cigs: 10 },
    { alcoholMl: 1200 }, { alcoholMl: 1800 }, { alcoholMl: 6000 },
    { cigs: 200 }, { cigs: 300 }, { cigs: 1500 }, { cigars: 30 }, { cigars: 10 }, { heated: 200 }, { heated: 400 }, { heated: 1200 },
    { cigs: 10, cigars: 5, heated: 20 }, { ecig: true },
    { goodsTwd: 20_000 }, { goodsTwd: 50_000 },
    { otcMax: 5, otcTotal: 10 }, { otcMax: 13, otcTotal: 13 }, { suppMax: 10, suppTotal: 40 }, { suppMax: 3, suppTotal: 3 },
    { lensMax: 60 }, { lensMax: 90 },
    { teaKg: 0.5, shiitakeKg: 1, riceKg: 0.5 }, { teaKg: 2, riceKg: 3 },
    { foodKg: 3 }, { foodKg: 7 },
    { cashTwd: 50_000 }, { cashTwd: 200_000 },
  ];
  it("每一種結果都有英文，沒有漢字、假名、未替換的 undefined", () => {
    for (const p of allInputs) {
      for (const f of run(p)) {
        expect(f.en.length, JSON.stringify(p)).toBeGreaterThan(10);
        expect(f.en, JSON.stringify(p)).not.toMatch(CJK);
        expect(f.en, JSON.stringify(p)).not.toMatch(/undefined|NaN/);
      }
    }
  });
  it("英文數字跟中文同一份規則：1.8 公升酒超過 0.3 公升、加熱菸會多一句提醒", () => {
    expect(one({ alcoholMl: 1800 }).en).toBe("Alcohol totals 1.8 L, which is 0.3 L over the 1.5 L duty-free allowance: use the red channel, declare it and pay tax on the excess.");
    expect(one({ heated: 200 }).en).toContain("designated products approved by Taiwan's Ministry of Health and Welfare");
  });
  it("品項速查、瓶子、出處都有英文，沒有漢字", () => {
    for (const q of QUICK) {
      expect(q.en + q.ansEn).not.toMatch(CJK);
      expect(q.ansEn.length).toBeGreaterThan(10);
    }
    for (const b of BOTTLES) expect(b.en).not.toMatch(CJK);
    for (const s of Object.values(SRC)) expect(s.en).not.toMatch(CJK);
  });
  it("官方有英文頁就連英文頁；沒有的標 (Chinese) 並連中文頁", () => {
    for (const s of Object.values(SRC)) {
      if (s.enUrl) {
        expect(s.enUrl).toMatch(/^https:\/\/(web\.customs\.gov\.tw\/etaipei\/|law\.moj\.gov\.tw\/ENG\/)/);
        expect(s.en).not.toContain("(Chinese)");
      } else {
        expect(s.en).toMatch(/\(Chinese\)$|^APHIA/);
      }
    }
    expect(SRC.cash.en).toContain("(Chinese)");
  });
});
