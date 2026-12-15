import { describe, expect, it, vi } from "vitest";
import { buildCompareCities } from "@/features/japan-compare/lib/data";
import { extreme, japanCrowd, parseCities, parseDate, parseDays, spansMonths, totalFlights, tripEnd, tripMonth } from "@/features/japan-compare/lib/compare";

vi.mock("server-only", () => ({}));

describe("網址參數", () => {
  it("日期要是真的有這天", () => {
    expect(parseDate("2027-02-04")).toBe("2027-02-04");
    expect(parseDate("2027-02-30")).toBeNull();
    expect(parseDate("2027-2-4")).toBeNull();
    expect(parseDate("1999-01-01")).toBeNull();
    expect(parseDate(null)).toBeNull();
  });
  it("天數 2～14", () => {
    expect(parseDays("7")).toBe(7);
    expect(parseDays("1")).toBeNull();
    expect(parseDays("15")).toBeNull();
    expect(parseDays("abc")).toBeNull();
  });
  it("城市：去重、最多 3 個、不到 2 個當沒帶", () => {
    expect(parseCities("fk,sapporo,osaka")).toEqual(["fk", "sapporo", "osaka"]);
    expect(parseCities("fk,fk,tokyo,naha,kyoto")).toEqual(["fk", "tokyo", "naha"]);
    expect(parseCities("fk,nowhere")).toBeNull();
    expect(parseCities("")).toBeNull();
  });
});

describe("行程月份與日本人潮", () => {
  it("228 連假 2/27～3/1 取正中間那天（2/28）的月份，並標跨月", () => {
    expect(tripEnd("2027-02-27", 3)).toBe("2027-03-01");
    expect(tripMonth("2027-02-27", 3)).toBe(2);
    expect(spansMonths("2027-02-27", 3)).toBe(true);
    expect(tripMonth("2027-02-04", 7)).toBe(2);
    expect(spansMonths("2027-02-04", 7)).toBe(false);
  });
  it("春節 2027-02-04～02-10 日本沒有連假：推薦", () => {
    const c = japanCrowd("2027-02-04", 7);
    expect(c.rating).toBe("go");
    expect(c.peakDays).toBe(0);
  });
  it("黃金週 2027-04-29 起 5 天：避開，重疊 5 天", () => {
    const c = japanCrowd("2027-04-29", 5);
    expect(c.rating).toBe("avoid");
    expect(c.peakDays).toBe(5);
  });
  it("跨年的年末年始也算人潮期", () => {
    expect(japanCrowd("2027-12-30", 4).rating).toBe("avoid");
  });
});

describe("extreme", () => {
  const mk = (id: string, v: number) => ({ id, v }) as never;
  it("並列第一不硬選", () => {
    const list = [mk("a", 3), mk("b", 3), mk("c", 1)];
    const val = (c: { v: number }) => c.v;
    expect(extreme(list, val as never, "max")).toBeNull();
    expect((extreme(list, val as never, "min") as unknown as { id: string }).id).toBe("c");
  });
});

describe("20 城資料（跟站上現有資料一致）", () => {
  const cities = buildCompareCities();
  it("20 個城市、每個 12 個月", () => {
    expect(cities).toHaveLength(20);
    for (const c of cities) expect(c.months).toHaveLength(12);
  });
  it("2 月數字對得上氣候檔：福岡 10.2／3.4、札幌 0.4／-6.2、雪日數 25.3", () => {
    const fk = cities.find((c) => c.id === "fk")!.months[1];
    expect([fk.high, fk.low]).toEqual([10.2, 3.4]);
    const sp = cities.find((c) => c.id === "sapporo")!.months[1];
    expect([sp.high, sp.low, sp.snowDays]).toEqual([0.4, -6.2, 25.3]);
  });
  it("福岡、札幌、大阪從高雄都有直飛；班次是正整數或 0", () => {
    for (const id of ["fk", "sapporo", "osaka"] as const) expect(cities.find((c) => c.id === id)!.flights.KHH).toBeGreaterThan(0);
    for (const c of cities) {
      expect(totalFlights(c)).toBeGreaterThanOrEqual(0);
      for (const n of Object.values(c.flights)) expect(Number.isInteger(n)).toBe(true);
    }
  });
});
