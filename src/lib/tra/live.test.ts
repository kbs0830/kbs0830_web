import { describe, expect, it } from "vitest";
import { buildPool, eventsFor, expandTrain, type RawTrain } from "./crossing";
import { applyLive, parseLiveBoard } from "./live-model";
import { runningTrains, stationBoard, trainLive } from "./live-answer";

// 1000 臺北 → 1020 板橋（相鄰站）。A 往南（北→南）、B 對向。表定 A: 1000 發 08:00、1020 到 08:20；B: 1020 發 08:00、1000 到 08:20 → 中點 08:10 交會
const raw = (no: string, stops: [string, number, number][]): RawTrain => ({ no, cls: "1131", dir: 1, line: 0, stops });
const A = expandTrain(raw("A1", [["1000", 480, 480], ["1020", 500, 500]]))!;
const B = expandTrain(raw("B1", [["1020", 480, 480], ["1000", 500, 500]]))!;

const board = (rows: object[]) =>
  parseLiveBoard({ UpdateTime: "2026-12-03T08:00:00+08:00", SrcUpdateTime: "2026-12-03T08:00:00+08:00", SrcUpdateInterval: 60, TrainLiveBoards: rows });

describe("parseLiveBoard", () => {
  it("解析車次、站、狀態、誤點", () => {
    const b = board([{ TrainNo: "0117", StationID: "3350", TrainStationStatus: 2, DelayTime: 2, UpdateTime: "2026-12-03T07:59:58+08:00" }, { TrainNo: "", StationID: "1" }]);
    expect(b.byNo.size).toBe(1);
    expect(b.byNo.get("117")).toMatchObject({ station: "3350", status: 2, delay: 2 });
  });
  it("格式不對丟例外", () => {
    expect(() => parseLiveBoard({})).toThrow();
  });
});

describe("applyLive 與交會", () => {
  it("表定：兩車在中間（08:10）交會", () => {
    const ev = eventsFor(A, buildPool([A, B], A));
    expect(ev.find((e) => e.kind === "cross")!.time).toBeCloseTo(490, 0);
  });
  it("對向車 B 誤點 10 分（在 1020 還沒離站）：交會時間往後", () => {
    const b = board([{ TrainNo: "B1", StationID: "1020", TrainStationStatus: 1, DelayTime: 10 }]);
    const { models, applied } = applyLive([A, B], b, 478);
    expect(applied).toBe(1);
    const a2 = models.find((m) => m.no === "A1")!;
    const ev = eventsFor(a2, buildPool(models, a2)).find((e) => e.kind === "cross")!;
    expect(ev.time).toBeGreaterThan(490);
    expect(ev.other.delay).toBe(10);
  });
  it("看板上位置對不上的站、或時間差太多的班次不套用", () => {
    const b = board([{ TrainNo: "B1", StationID: "9999", TrainStationStatus: 2, DelayTime: 5 }, { TrainNo: "A1", StationID: "1000", TrainStationStatus: 1, DelayTime: 5 }]);
    expect(applyLive([A, B], b, 478).applied).toBe(1);
    expect(applyLive([A, B], b, 900).applied).toBe(0);
  });
});

describe("live-answer", () => {
  const b = board([{ TrainNo: "A1", StationID: "1000", TrainStationStatus: 2, DelayTime: 7 }]);
  it("runningTrains：下一站與預計到站含誤點", () => {
    const [t] = runningTrains([A, B], b, 481);
    expect(t.delay).toBe(7);
    expect(t.next!.eta).toBeCloseTo(507, 0);
  });
  it("trainLive：已離站的站標 passed、預計＝表定＋誤點", () => {
    const r = trainLive(A, b, 481);
    expect(r.stops[0].passed).toBe(true);
    expect(r.stops[1].est - r.stops[1].sched).toBe(7);
  });
  it("沒有看板資料就照表定", () => {
    const r = trainLive(A, null, 481);
    expect(r.running).toBeNull();
    expect(r.stops[1].est).toBe(r.stops[1].sched);
  });
  it("stationBoard：板橋站接下來的車；誤點的預計時間往後，終點站用到站時間", () => {
    const rows = stationBoard([A, B], b, "1020", 479);
    expect(rows.map((r) => r.no)).toEqual(["B1", "A1"]);
    const a = rows.find((r) => r.no === "A1")!;
    expect(a.terminal).toBe(true);
    expect(a.est).toBeCloseTo(507, 0);
    expect(a.delay).toBe(7);
  });
});
