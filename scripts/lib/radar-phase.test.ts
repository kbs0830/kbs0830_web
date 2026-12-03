import { describe, expect, it } from "vitest";
import { classifyPhase, emergencyOf, inferRunway, khhOperation, meanHeading } from "./radar-phase.js";

// 一個架次累積的欄位（跟 radar-flights.js 的 recordFlights 一樣）
const vec = (deg: number, n = 5) => ({ X: Math.sin((deg * Math.PI) / 180) * n, Y: Math.cos((deg * Math.PI) / 180) * n, N: n });
const seg = (o: Record<string, unknown> = {}) => ({ alt0: 0, alt1: 0, altMin: 0, altMax: 0, vrMax: 0, vrMin: 0, ...o });
const low = (deg: number) => ({ lowX: vec(deg).X, lowY: vec(deg).Y, lowN: 5 });

describe("飛行階段 classifyPhase", () => {
  it("沒有高度資料 → 空", () => expect(classifyPhase({ altMax: null })).toBe(""));
  it("最高 ≤ 100 ft → ground（滑行）", () => expect(classifyPhase(seg({ altMax: 75 }))).toBe("ground"));
  it("起點低、淨爬升 ≥ 1000 → takeoff", () => expect(classifyPhase(seg({ alt0: 200, alt1: 3500, altMin: 200, altMax: 3500, vrMax: 2200 }))).toBe("takeoff"));
  it("起點低、爬升率大但淨爬升不到 1000 也算 takeoff", () => expect(classifyPhase(seg({ alt0: 300, alt1: 900, altMin: 300, altMax: 900, vrMax: 1800 }))).toBe("takeoff"));
  it("最低 ≤ 1500 且往下 → landing", () => expect(classifyPhase(seg({ alt0: 3000, alt1: 100, altMin: 100, altMax: 3000, vrMin: -900 }))).toBe("landing"));
  it("降到 1500 以下、下降率 ≤ −300 即使淨降不到 1000 → landing", () => expect(classifyPhase(seg({ alt0: 1400, alt1: 800, altMin: 800, altMax: 1400, vrMin: -500 }))).toBe("landing"));
  it("下降 ≥ 1500 ft 但沒降到 1500 以下 → approach", () => expect(classifyPhase(seg({ alt0: 9000, alt1: 6000, altMin: 6000, altMax: 9000, vrMin: -1200 }))).toBe("approach"));
  it("高空平飛 → cruise", () => expect(classifyPhase(seg({ alt0: 35000, alt1: 35000, altMin: 35000, altMax: 35025 }))).toBe("cruise"));
  it("中高度平飛、低空小飛機繞一圈 → overflight", () => {
    expect(classifyPhase(seg({ alt0: 12000, alt1: 12000, altMin: 12000, altMax: 12000 }))).toBe("overflight");
    expect(classifyPhase(seg({ alt0: 2500, alt1: 2600, altMin: 2400, altMax: 2700 }))).toBe("overflight");
  });
  it("離場爬升的優先序高於 cruise（爬到高空也只被收到爬升段）", () => expect(classifyPhase(seg({ alt0: 1000, alt1: 26000, altMin: 1000, altMax: 26000, vrMax: 2500 }))).toBe("takeoff"));
});

describe("跑道 inferRunway", () => {
  it("landing／takeoff 且低空航向對得上 → 09／27", () => {
    expect(inferRunway(low(92), "landing")).toBe("09");
    expect(inferRunway(low(268), "landing")).toBe("27");
    expect(inferRunway(low(85), "takeoff")).toBe("09");
    expect(inferRunway(low(275), "takeoff")).toBe("27");
  });
  it("航向差太多（南北向）→ 空，不亂猜", () => {
    expect(inferRunway(low(180), "landing")).toBe("");
    expect(inferRunway(low(10), "takeoff")).toBe("");
  });
  it("不是起降階段、沒有低空航向樣本、樣本太少 → 空", () => {
    expect(inferRunway(low(90), "cruise")).toBe("");
    expect(inferRunway({}, "landing")).toBe("");
    expect(inferRunway({ ...low(90), lowN: 1 }, "landing")).toBe("");
  });
  it("航向 0 附近跨 360 的環狀平均（350 與 10 平均是 0 不是 180）", () => {
    const x = Math.sin((350 * Math.PI) / 180) + Math.sin((10 * Math.PI) / 180);
    const y = Math.cos((350 * Math.PI) / 180) + Math.cos((10 * Math.PI) / 180);
    expect(meanHeading(x, y, 2)).toBe(0);
    expect(meanHeading(0, 0, 0)).toBeNull();
  });
});

describe("小港起降 khhOperation", () => {
  it("沒航線：landing＋跑道 → arrival，takeoff＋跑道 → departure", () => {
    expect(khhOperation(seg({ altMin: 100 }), "landing", "27", null)).toBe("arrival");
    expect(khhOperation(seg({ altMin: 100 }), "takeoff", "09", null)).toBe("departure");
  });
  it("沒航線、推不出跑道 → 空", () => expect(khhOperation(seg({ altMin: 100 }), "landing", "", null)).toBe(""));
  it("航線一端是 RCKH 且有低空證據 → 用航線決定", () => {
    expect(khhOperation(seg({ altMin: 300 }), "landing", "", { o: "RCTP", d: "RCKH" })).toBe("arrival");
    expect(khhOperation(seg({ altMin: 0 }), "takeoff", "", { o: "RCKH", d: "RJFF" })).toBe("departure");
  });
  it("航線是 RCKH 但全程高空（路過／只收到巡航）→ 空", () => expect(khhOperation(seg({ altMin: 30000, altMax: 35000 }), "cruise", "", { o: "RCTP", d: "RCKH" })).toBe(""));
  it("跟小港無關的低空（沒跑道、非起降）→ 空", () => expect(khhOperation(seg({ altMin: 800 }), "overflight", "", null)).toBe(""));
});

describe("緊急代碼", () => {
  it("只認 7500／7600／7700", () => {
    expect(emergencyOf(["1200", "7700"])).toBe("7700");
    expect(emergencyOf(["7500", "7600"])).toBe("7500 7600");
    expect(emergencyOf(["1234"])).toBe("");
  });
});
