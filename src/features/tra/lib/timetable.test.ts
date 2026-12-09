import { describe, expect, it } from "vitest";
import { parseTimetable } from "./timetable";
import { carClass } from "./car-class";
import { answerCrossing } from "./crossing-answer";
import { expandTrain } from "./crossing";

const info = (Train: string, stops: [string, string, string][], extra = {}) => ({
  Train,
  CarClass: "1131",
  LineDir: "1",
  Line: "0",
  TimeInfos: stops.map(([Station, ARRTime, DEPTime], i) => ({ Station, Order: String(i + 1), ARRTime, DEPTime })),
  ...extra,
});

describe("parseTimetable", () => {
  it("時間轉成分鐘（含秒）、依 Order 排序", () => {
    const d = parseTimetable({ UpdateTime: "2026-11-24 13:51:48", TrainInfos: [{ ...info("1", [["1210", "10:00:00", "10:00:30"], ["1220", "10:05:30", "10:06:00"]]), TimeInfos: [{ Station: "1220", Order: "2", ARRTime: "10:05:30", DEPTime: "10:06:00" }, { Station: "1210", Order: "1", ARRTime: "10:00:00", DEPTime: "10:00:30" }] }] }, "2026-12-02");
    expect(d.updated).toBe("2026-11-24 13:51:48");
    expect(d.trains[0].stops).toEqual([["1210", 600, 600.5], ["1220", 605.5, 606]]);
  });
  it("跨午夜：時間回到 00:xx 就加 1440 分鐘", () => {
    const d = parseTimetable({ TrainInfos: [info("2", [["1210", "23:50:00", "23:55:00"], ["1220", "00:05:00", "00:06:00"], ["1230", "00:15:00", "00:15:00"]])] }, "2026-12-02");
    expect(d.trains[0].stops.map((s) => s[1])).toEqual([1430, 1445, 1455]);
    expect(d.trains[0].stops[1][2]).toBe(1446);
  });
  it("到站 23:59、離站 00:01 這種站內跨午夜也接得起來", () => {
    const d = parseTimetable({ TrainInfos: [info("3", [["1210", "23:30:00", "23:30:00"], ["1220", "23:59:00", "00:01:00"], ["1230", "00:10:00", "00:10:00"]])] }, "2026-12-02");
    expect(d.trains[0].stops.map((s) => s[2])).toEqual([1410, 1441, 1450]);
  });
  it("壞掉的班次（時間格式錯、停靠站少於 2）略過，不整份丟掉", () => {
    const d = parseTimetable({ TrainInfos: [info("4", [["1210", "xx", "10:00:00"], ["1220", "10:05:00", "10:05:00"]]), info("5", [["1210", "10:00:00", "10:00:00"]]), info("6", [["1210", "10:00:00", "10:00:00"], ["1220", "10:05:00", "10:05:00"]])] }, "2026-12-02");
    expect(d.trains.map((t) => t.no)).toEqual(["6"]);
  });
  it("沒有 TrainInfos 直接丟錯（讓上層改用上次成功的資料）", () => {
    expect(() => parseTimetable({ foo: 1 }, "2026-12-02")).toThrow();
  });
});

describe("carClass", () => {
  it("官方代碼表：1131 區間車、1132 區間快、110G EMU3000", () => {
    expect(carClass("1131").zh).toBe("區間車");
    expect(carClass("1132").zh).toBe("區間快");
    expect(carClass("110G").zh).toContain("EMU3000");
  });
  it("對照表沒有的代碼（110K）照實寫代碼，不亂猜", () => {
    expect(carClass("110K").zh).toBe("代碼 110K");
  });
});

describe("answerCrossing", () => {
  it("回傳站名、車種，找不到車次回 null", () => {
    const d = parseTimetable({ TrainInfos: [info("10", [["1210", "10:00:00", "10:00:00"], ["1230", "10:16:00", "10:16:00"]]), info("11", [["1230", "10:00:00", "10:00:00"], ["1210", "10:16:00", "10:16:00"]], { LineDir: "2" })] }, "2026-12-02");
    const models = d.trains.map((t) => expandTrain(t)!);
    const a = answerCrossing(models, "10")!;
    expect(a.train.origin.zh).toBe("新竹");
    expect(a.train.dest.zh).toBe("香山");
    expect(a.events).toHaveLength(1);
    expect(a.events[0].between?.[0].zh).toBe("新竹");
    expect(a.events[0].other.clsName.zh).toBe("區間車");
    expect(answerCrossing(models, "999")).toBeNull();
  });
});
