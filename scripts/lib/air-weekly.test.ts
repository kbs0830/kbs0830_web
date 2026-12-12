import { describe, expect, it } from "vitest";
import { coverage, dayFlights, pickOperator, weeklyCounts } from "./air-weekly.js";

const ALL = { Monday: true, Tuesday: true, Wednesday: true, Thursday: true, Friday: true, Saturday: true, Sunday: true };
const row = (f: string, route: string, start: string, end: string, extra: Record<string, unknown> = {}) => {
  const [dep, arr] = route.split("-");
  return {
    AirlineID: f.slice(0, 2),
    FlightNumber: f,
    DepartureAirportID: dep,
    ArrivalAirportID: arr,
    DepartureTime: "10:00",
    ArrivalTime: "13:30",
    ScheduleStartDate: start,
    ScheduleEndDate: end,
    CodeShare: [],
    ...ALL,
    ...extra,
  };
};
const isTW = (c: string) => ["TPE", "KHH", "RMQ", "TSA", "TNN"].includes(c);

describe("air-weekly", () => {
  it("營運班號：OPERATORS 優先、位數少的優先", () => {
    expect(pickOperator(["NH5809", "BR196"])).toBe("BR196");
    expect(pickOperator(["TG6297", "NZ4947"])).toBe("NZ4947");
  });

  it("同一天同航線同起降時間的列合併成一班（共掛另外一列也只算一次）", () => {
    const rows = [row("BR120", "KHH-FUK", "2026-12-14", "2026-12-20"), row("NH5821", "KHH-FUK", "2026-12-14", "2026-12-20")];
    const f = dayFlights(rows, "2026-12-15");
    expect(f).toHaveLength(1);
    expect(f[0].op).toBe("BR120");
    expect([...f[0].codes].toSorted()).toEqual(["BR120", "NH5821"]);
  });

  it("coverage：資料排到哪天取各航空公司最後一天的眾數；提早結束的航空公司、台灣機場另外列", () => {
    const rows = [
      row("BR106", "TPE-FUK", "2027-03-21", "2027-03-27"),
      row("CI110", "TPE-FUK", "2027-03-21", "2027-03-27"),
      row("JL802", "TPE-NRT", "2027-03-21", "2027-03-27"),
      row("ZG024", "TPE-NRT", "2027-02-08", "2027-02-11"),
      row("IT270", "KHH-FUK", "2027-02-22", "2027-02-28"),
      row("IT240", "TPE-FUK", "2027-03-21", "2027-03-27"),
    ];
    expect(coverage(rows, isTW)).toEqual({ coverTo: "2027-03-27", airlineTo: { ZG: "2027-02-11" }, airportTo: { KHH: "2027-02-28" } });
  });

  it("weeklyCounts：建置日不是週一就從下週一算、只算整週；資料提早結束的週寫 null", () => {
    const rows = [
      row("BR106", "TPE-FUK", "2026-12-07", "2027-01-17", { Saturday: false, Sunday: false }),
      row("IT270", "KHH-FUK", "2026-12-07", "2026-12-31", { Monday: false, Wednesday: false, Thursday: false, Saturday: false, Sunday: false }),
    ];
    const w = weeklyCounts(rows, { today: "2026-12-12", coverTo: "2027-01-17", airlineTo: {}, airportTo: { KHH: "2026-12-31" } });
    expect(w.weeks).toEqual(["2026-12-14", "2026-12-21", "2026-12-28", "2027-01-04", "2027-01-11"]);
    expect(w.routes["TPE-FUK"].BR106).toEqual([5, 5, 5, 5, 5]);
    // 12/28 那週到 1/3 才結束，超過 KHH 資料的 12/31 → null
    expect(w.routes["KHH-FUK"].IT270).toEqual([2, 2, null, null, null]);
    // 週一建置：當週就算
    expect(weeklyCounts(rows, { today: "2026-12-14", coverTo: "2027-01-17", airlineTo: {}, airportTo: {} }).weeks[0]).toBe("2026-12-14");
  });

  it("weeklyCounts：最後一週沒排滿 coverTo 的不算", () => {
    const rows = [row("BR106", "TPE-FUK", "2026-12-14", "2027-01-02")];
    expect(weeklyCounts(rows, { today: "2026-12-14", coverTo: "2027-01-02", airlineTo: {}, airportTo: {} }).weeks).toEqual(["2026-12-14", "2026-12-21"]);
  });
});
