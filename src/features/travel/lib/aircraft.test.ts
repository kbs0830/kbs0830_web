import { afterEach, describe, expect, it } from "vitest";
import { AIRCRAFT_CHECKED, aircraftByFlight, formatFlightCode } from "@/features/travel/lib/aircraft";
import { FLIGHTS } from "@/features/travel/lib/flights";

// formatFlightCode 內部讀的是 module-scope 的 aircraftByFlight（可變物件），所以暫時塞一筆不存在的班號再清掉，
// 不用 mock 整個 module。⚠️ 用假的班號：2026-12-01 以前這裡借用 BR112，對照表有了真的 BR112 之後 afterEach 會把它刪掉
const FAKE = "ZZ0001";

describe("formatFlightCode", () => {
  afterEach(() => {
    delete aircraftByFlight[FAKE];
  });

  it("查得到機型時回傳「代碼(機型)」", () => {
    aircraftByFlight[FAKE] = "A330-300";
    expect(formatFlightCode(FAKE)).toBe(`${FAKE}(A330-300)`);
  });

  it("查不到機型（還沒填或打錯字）時照原樣回傳代碼，不噴錯", () => {
    expect(formatFlightCode("XX999")).toBe("XX999");
  });
});

// 對照表本身（2026-12-01 填了 36 個「通常機型」）
describe("aircraftByFlight", () => {
  const codes = new Set(FLIGHTS.map(([code]) => code));

  it("每個班號都是飛行紀錄裡有的（打錯字不會報錯、只是網站上不顯示，所以這裡擋）", () => {
    for (const code of Object.keys(aircraftByFlight)) expect(codes.has(code), code).toBe(true);
  });

  it("機型不是空的，也不各自掛「通常」（/flights 頁統一說明一次）", () => {
    for (const [code, type] of Object.entries(aircraftByFlight)) {
      expect(type.trim().length, code).toBeGreaterThan(2);
      expect(type, code).not.toContain("通常");
    }
  });

  it("查的日期是 YYYY-MM-DD（頁面說明用它顯示年月）", () => {
    expect(AIRCRAFT_CHECKED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
