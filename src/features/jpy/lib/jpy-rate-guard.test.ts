import { describe, expect, it } from "vitest";
import { isJpyRate } from "./jpy-rate-guard";
import { usableJpyRate } from "@/features/jpy/components/JpyRateLive";

const bank = { id: "bot", name: "台銀", cashBuy: 0.2, cashSell: 0.21, spotBuy: 0.2, spotSell: 0.21, at: 1, stale: false };

describe("isJpyRate", () => {
  it("接受 banks、trend 都是陣列", () => {
    expect(isJpyRate({ banks: [], trend: [] })).toBe(true);
    expect(isJpyRate({ banks: [bank], trend: [] })).toBe(true);
  });
  it.each([null, undefined, 0, "x", [], {}, { banks: [] }, { trend: [] }, { banks: {}, trend: [] }, { banks: [], trend: "x" }])("拒絕 %j", (x) => {
    expect(isJpyRate(x)).toBe(false);
  });
});

describe("usableJpyRate", () => {
  it("載入中與失敗照舊", () => {
    expect(usableJpyRate(null)).toBeNull();
    expect(usableJpyRate("error")).toBe("error");
  });
  it("形狀不對（沒有 banks）算失敗，不丟例外", () => {
    expect(usableJpyRate({} as never)).toBe("error");
    expect(usableJpyRate({ trend: [] } as never)).toBe("error");
  });
  it("牌價、走勢都空算失敗；有資料就原樣回", () => {
    expect(usableJpyRate({ banks: [], trend: [] })).toBe("error");
    const ok = { banks: [bank], trend: [] } as never;
    expect(usableJpyRate(ok)).toBe(ok);
  });
});
