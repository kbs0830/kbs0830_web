import { describe, expect, it } from "vitest";
import { cheapestCashBanks } from "@/features/jpy/lib/cheapest";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";

const bank = (name: string, cashSell: number | null) => ({ name, cashSell }) as JpyRate["banks"][number];

describe("cheapestCashBanks", () => {
  it("同價並列時全部列出（台灣銀行、兆豐同為 0.2084）", () => {
    const r = cheapestCashBanks([bank("台灣銀行", 0.2084), bank("玉山銀行", 0.2091), bank("兆豐銀行", 0.2084)]);
    expect(r?.banks.map((b) => b.name)).toEqual(["台灣銀行", "兆豐銀行"]);
    expect(r?.rate).toBe(0.2084);
  });
  it("只有一家最低時只回一家", () => {
    expect(cheapestCashBanks([bank("甲", 0.21), bank("乙", 0.2084)])?.banks.map((b) => b.name)).toEqual(["乙"]);
  });
  it("沒有現鈔牌價回 null", () => {
    expect(cheapestCashBanks([bank("甲", null)])).toBeNull();
    expect(cheapestCashBanks([])).toBeNull();
  });
});
