import { describe, expect, it } from "vitest";
import { parseQuote } from "@/features/home/lib/market-quotes";

// 形狀照 2026-12-14 實測的 Yahoo Finance chart JSON（range=5d&interval=1d）
const twii = {
  chart: {
    result: [
      {
        meta: { regularMarketPrice: 37128.14, regularMarketTime: 1797224700, gmtoffset: 28800, currentTradingPeriod: { regular: { start: 1797210000, end: 1797226200 } } },
        timestamp: [1796864400, 1796950800, 1797210000],
        indicators: { quote: [{ close: [38880.12, 36814.39, 37128.14] }] },
      },
    ],
  },
};
const at = (sec: number) => sec * 1000;

describe("parseQuote：Yahoo chart → 現價、漲跌%、盤中／收盤", () => {
  it("盤中：現在在 regular 時段裡、現價時間已進到這一盤", () => {
    const q = parseQuote(twii, "taiex", at(1797225907))!;
    expect(q.open).toBe(true);
    expect(q.close).toBe(37128.14);
    expect(q.date).toBe("2026-12-14");
    expect(q.changePct).toBeCloseTo(((37128.14 - 36814.39) / 36814.39) * 100, 1); // 跟前一個交易日比，不是 chartPreviousClose
  });
  it("收盤後：現在超過 regular.end → open false", () => {
    expect(parseQuote(twii, "taiex", at(1797227000))!.open).toBe(false);
  });
  it("休市日：時段是今天的、但現價時間還是上個交易日 → 不算盤中", () => {
    const j = structuredClone(twii);
    j.chart.result[0].meta.regularMarketTime = 1796950800 + 3600;
    j.chart.result[0].timestamp = [1796864400, 1796950800];
    j.chart.result[0].indicators.quote[0].close = [38880.12, 36814.39];
    const q = parseQuote(j, "taiex", at(1797225907))!;
    expect(q.open).toBe(false);
    expect(q.date).toBe("2026-12-11");
  });
  it("格式不對回 null", () => {
    expect(parseQuote({}, "taiex", 0)).toBeNull();
    expect(parseQuote({ chart: { result: [{ meta: { regularMarketPrice: 1, regularMarketTime: 1 }, timestamp: [1], indicators: { quote: [{ close: [1] }] } }] } }, "taiex", 0)).toBeNull();
  });
});
