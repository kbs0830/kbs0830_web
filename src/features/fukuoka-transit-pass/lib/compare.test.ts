import { describe, expect, it } from "vitest";
import { compare, emptyTrip, ftcpSaving, subwayFare, verdict, type Trip } from "@/features/fukuoka-transit-pass/lib/compare";

const trip = (p: Partial<Trip>): Trip => ({ ...emptyTrip(), ...p });
const ids = (t: Trip) => compare(t).options.map((o) => o.id);
const total = (t: Trip, id: string) => compare(t).options.find((o) => o.id === id)?.total;

describe("地下鉄單買車資（官方普通券 210／260／300／340）", () => {
  it("各區間相加", () => {
    expect(subwayFare([2, 1, 0, 1])).toBe(2 * 210 + 260 + 340);
    expect(subwayFare([0, 0, 0, 0])).toBe(0);
  });
});

describe("觸碰支付 1 日上限 640", () => {
  it("沒到上限：跟單買一樣（單買排前面，建議單買）", () => {
    const c = compare(trip({ zones: [2, 0, 0, 0] })); // 420
    expect(c.baseline).toBe(420);
    expect(total(trip({ zones: [2, 0, 0, 0] }), "touch")).toBe(420);
    expect(c.best.id).toBe("single");
    expect(c.tiedWith?.id).toBe("touch");
    expect(c.toCap).toBe(220);
    expect(verdict(c, trip({ zones: [2, 0, 0, 0] }))).toContain("剛好");
  });
  it("剛好 640（3区＋4区）：跟觸碰封頂、一日券全部打平，建議單買", () => {
    const t = trip({ zones: [0, 0, 1, 1], tourist: false });
    const c = compare(t);
    expect(c.baseline).toBe(640);
    expect(total(t, "touch")).toBe(640);
    expect(total(trip({ zones: [0, 0, 1, 1], tourist: false, touch: false }), "subway-day")).toBe(640);
    expect(c.best.id).toBe("single");
    expect(c.tiedWith).not.toBeNull();
    expect(c.toCap).toBe(0);
    expect(c.overCap).toBe(0);
  });
  it("多 10 円（641 以上）：觸碰封頂 640 就贏單買", () => {
    const t = trip({ zones: [1, 1, 1, 0], tourist: false }); // 770
    const c = compare(t);
    expect(c.baseline).toBe(770);
    expect(c.best.id).toBe("touch");
    expect(c.best.total).toBe(640);
    expect(c.best.diff).toBe(-130);
    expect(c.overCap).toBe(130);
    expect(verdict(c, t)).toContain("省 130 日圓");
  });
  it("超過上限很多趟（30 趟 4区）：封頂仍 640", () => {
    const t = trip({ zones: [0, 0, 0, 30], tourist: false });
    expect(total(t, "touch")).toBe(640);
    expect(compare(t).baseline).toBe(30 * 340);
  });
  it("不能用觸碰支付：沒有觸碰選項，改買一日券", () => {
    const t = trip({ zones: [1, 1, 1, 0], touch: false, tourist: false });
    expect(ids(t)).not.toContain("touch");
    expect(compare(t).best.id).toBe("subway-day");
  });
});

describe("地下鉄一日券 640", () => {
  it("沒搭地下鉄就不列一日券、觸碰", () => {
    const t = trip({ busRides: 2, busFare: 230, tourist: false });
    expect(ids(t)).toEqual(["single", "bus-day"]);
    expect(ids(t)).not.toContain("subway-day");
    expect(ids(t)).not.toContain("touch");
  });
  it("有觸碰支付時一日券仍然列出（為一日券搜尋進來的人要看得到），並附「不必買」說明", () => {
    const c = compare(trip({ zones: [0, 0, 0, 3], tourist: false }));
    const o = c.options.find((x) => x.id === "subway-day");
    expect(o?.total).toBe(640);
    expect(o?.note).toContain("不必買");
    expect(c.options.find((x) => x.id === "touch")?.total).toBe(640);
    const light = compare(trip({ zones: [2, 0, 0, 0], tourist: false })); // 420：沒搭滿，觸碰比一日券便宜
    expect(light.best.id).not.toBe("subway-day");
    expect(light.options.find((x) => x.id === "subway-day")?.diff).toBe(640 - 420);
  });
  it("預設行程（2 趟 1 区＋2 趟 2 区、有觸碰）就看得到一日券，且最便宜仍是觸碰或單買、不是一日券", () => {
    const c = compare(trip({ zones: [2, 2, 0, 0] }));
    expect(c.options.map((x) => x.id)).toContain("subway-day");
    expect(c.best.id).not.toBe("subway-day");
  });
  it("沒有觸碰支付時一日券不附「不必買」說明", () => {
    const o = compare(trip({ zones: [1, 1, 1, 0], touch: false, tourist: false })).options.find((x) => x.id === "subway-day");
    expect(o?.note).toBeUndefined();
  });
  it("巴士券搭配地下鉄封頂：1,200 ＋ 640", () => {
    const t = trip({ zones: [4, 4, 0, 0], busRides: 8, busFare: 240, tourist: false });
    expect(total(t, "bus-day")).toBe(1200 + 640);
  });
  it("一日券加上單買的巴士", () => {
    const t = trip({ zones: [0, 0, 0, 3], busRides: 1, busFare: 200, touch: false, tourist: false });
    expect(total(t, "subway-day")).toBe(640 + 200);
  });
});

describe("西鐵市內巴士 1 日券 1,200", () => {
  it("搭 5 趟 × 240 剛好 1,200：打平，建議單買", () => {
    const t = trip({ busRides: 5, busFare: 240, tourist: false });
    const c = compare(t);
    expect(c.baseline).toBe(1200);
    expect(total(t, "bus-day")).toBe(1200);
    expect(c.best.id).toBe("single");
    expect(c.tiedWith?.id).toBe("bus-day");
  });
  it("6 趟 × 240：巴士券比單買省 240", () => {
    const t = trip({ busRides: 6, busFare: 240, tourist: false });
    const c = compare(t);
    expect(c.best.id).toBe("bus-day");
    expect(c.best.diff).toBe(-240);
  });
  it("巴士券不含地下鉄：地下鉄車資照單買", () => {
    const t = trip({ zones: [2, 0, 0, 0], busRides: 8, busFare: 240, tourist: false, touch: false });
    expect(total(t, "bus-day")).toBe(1200 + 420);
    expect(total(t, "subway-day")).toBe(640 + 1920);
  });
  it("每趟票價填超過上限會被夾住（2,000）", () => {
    expect(compare(trip({ busRides: 1, busFare: 99999, tourist: false })).baseline).toBe(2000);
  });
});

describe("FUKUOKA TOURIST CITY PASS（2,500／含太宰府 2,800）", () => {
  it("一般市區行程：地下鉄觸碰封頂就比 2,500 便宜很多，不買", () => {
    const t = trip({ zones: [4, 4, 0, 0] }); // 1880
    const c = compare(t);
    expect(c.best.id).toBe("touch");
    expect(total(t, "ftcp")).toBe(2500);
    expect(c.options.find((o) => o.id === "ftcp")!.diff).toBe(2500 - 1880);
  });
  it("地鐵＋大量巴士＋太宰府＋福岡塔：含太宰府版加設施折扣才贏", () => {
    const t = trip({ zones: [4, 4, 0, 0], busRides: 10, busFare: 230, dazaifu: true, touch: false, facilities: ["tower"] });
    // 單買 1880 + 2300 + 960 = 5140；巴士券＋地下鉄一日券 1200 + 640 + 960 = 2800；FTCP 2800 − 80 = 2720
    const c = compare(t);
    expect(c.baseline).toBe(5140);
    expect(c.best.id).toBe("ftcp");
    expect(c.best.total).toBe(2720);
    expect(c.best.name).toContain("含太宰府");
  });
  it("沒有設施折扣時，FTCP 跟「巴士券＋地下鉄封頂＋太宰府單買」剛好同價 2,800：排在後面", () => {
    const t = trip({ zones: [4, 4, 0, 0], busRides: 10, busFare: 230, dazaifu: true, touch: false });
    const c = compare(t);
    expect(total(t, "bus-day")).toBe(2800);
    expect(total(t, "ftcp")).toBe(2800);
    expect(c.best.id).toBe("bus-day");
  });
  it("去太宰府但沒有觸碰：用含太宰府那張（2,800），不是市內版", () => {
    expect(total(trip({ zones: [1, 0, 0, 0], dazaifu: true }), "ftcp")).toBe(2800);
  });
  it("設施折扣從 FTCP 價格扣掉（福岡塔 80＋博物館 50）", () => {
    expect(ftcpSaving(["tower", "museum"])).toBe(130);
    expect(ftcpSaving(["tower", "tower"])).toBe(80);
    expect(total(trip({ zones: [1, 0, 0, 0], facilities: ["tower", "museum"] }), "ftcp")).toBe(2500 - 130);
  });
  it("不是外國觀光客就不列 FTCP", () => {
    expect(ids(trip({ zones: [4, 4, 0, 0], tourist: false }))).not.toContain("ftcp");
  });
});

describe("邊界", () => {
  it("什麼都沒選：沒有基準、給提示", () => {
    const c = compare(emptyTrip());
    expect(c.baseline).toBe(0);
    expect(c.options.map((o) => o.id)).toEqual(["single"]);
    expect(verdict(c, emptyTrip())).toContain("先選");
  });
  it("負數與小數被修正、超過 30 趟被夾住", () => {
    const c = compare(trip({ zones: [-3, 1.4, 99, 0], tourist: false }));
    expect(c.baseline).toBe(260 * 1 + 300 * 30);
  });
  it("排序：同價時單買在最前面", () => {
    const c = compare(trip({ zones: [0, 0, 1, 1], tourist: false }));
    expect(c.options[0].id).toBe("single");
  });
});
