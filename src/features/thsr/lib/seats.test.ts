import { describe, expect, it } from "vitest";
import { seatsTo, STATION_IDS } from "@/features/thsr/lib/seats";
import { STATIONS } from "@/features/thsr/lib/timetable";

// 2026-12-03 從 TDX AvailableSeatStatusList/1000（台北）實際回應截短
const RAW = {
  UpdateTime: "2026-12-03T12:35:12+08:00",
  AvailableSeats: [
    { TrainNo: "1241", DepartureTime: "16:51", StopStations: [{ StationID: "1070", StandardSeatStatus: "L", BusinessSeatStatus: "O" }, { StationID: "1060", StandardSeatStatus: "O", BusinessSeatStatus: "O" }] },
    { TrainNo: "1202", DepartureTime: "08:07", StopStations: [{ StationID: "0990", StandardSeatStatus: "O", BusinessSeatStatus: "O" }] },
    { TrainNo: "1245", DepartureTime: "09:51", StopStations: [{ StationID: "1070", StandardSeatStatus: "X", BusinessSeatStatus: "L" }] },
    { TrainNo: "x", DepartureTime: "09:51", StopStations: [{ StationID: "1070", StandardSeatStatus: "X", BusinessSeatStatus: "L" }] },
    { TrainNo: "1250", DepartureTime: "10:51", StopStations: [{ StationID: "1070", StandardSeatStatus: "?", BusinessSeatStatus: "L" }] },
  ],
};

describe("seatsTo", () => {
  it("只留到得了訖站的班次、依出發時間排序，壞格式的班次略過", () => {
    const a = seatsTo(RAW, "1070");
    expect(a.updated).toBe("2026-12-03T12:35:12+08:00");
    expect(a.trains).toEqual([
      { no: 1245, dep: "09:51", std: "X", biz: "L" },
      { no: 1241, dep: "16:51", std: "L", biz: "O" },
    ]);
    expect(seatsTo(RAW, "0990").trains.map((t) => t.no)).toEqual([1202]);
  });
  it("整份格式不對就丟例外（不要當成『沒有班次』）", () => {
    expect(() => seatsTo({}, "1070")).toThrow();
    expect(() => seatsTo(null, "1070")).toThrow();
  });
  it("站 ID 跟時刻表的 12 站一一對應", () => {
    expect(STATION_IDS).toHaveLength(STATIONS.length);
  });
});
