import { describe, expect, it } from "vitest";
import type { Flight } from "@/features/airports/lib/airport-board";
import { boardIndex, boardRoute, iataFlight, radarDone, staleRow } from "./board-match";

const fl = (o: Partial<Flight>): Flight => ({
  code: "DA7025", codeshares: [], airline: "德安航空", place: "七美", placeCode: "CMJ", dir: "dep", intl: false,
  sched: "11:10", changed: null, status: "準時", kind: "scheduled", gate: null, aircraft: null, note: null, ...o,
});
const seen = (code: string, hm: string, al: number | null, sp: number | null = 150) => new Map([[code, { f: code, t: 0, al, sp, hm }]]);

describe("iataFlight", () => {
  it("ICAO 三碼換成時刻表的兩碼、去掉前面的 0", () => {
    expect(iataFlight("CAL126")).toBe("CI126");
    expect(iataFlight("UIA8911")).toBe("B78911");
    expect(iataFlight("MDA0307")).toBe("AE307");
  });
  it("兩碼呼號（德安）原樣；對照表沒有的、不像班號的回 null", () => {
    expect(iataFlight("DA7027")).toBe("DA7027");
    expect(iataFlight("ZZZ123")).toBeNull();
    expect(iataFlight("B18888")).toBeNull();
  });
});

describe("radarDone", () => {
  it("起飛：表定前後在空中看到就算飛了；只在地面看到不算", () => {
    expect(radarDone({ t: "11:10", code: "DA7025" }, "dep", seen("DA7025", "11:13", 2300))).toBe(true);
    expect(radarDone({ t: "11:10", code: "DA7025" }, "dep", seen("DA7025", "11:02", 0, 10))).toBe(false);
  });
  it("降落：地面附近低速才算落地；還在進場的不算", () => {
    expect(radarDone({ t: "14:20", code: "CI126" }, "arr", seen("CI126", "14:19", 0, 2))).toBe(true);
    expect(radarDone({ t: "14:20", code: "CI126" }, "arr", seen("CI126", "14:15", 1800, 150))).toBe(false);
  });
  it("起飛：高度沒收到時看地速", () => {
    expect(radarDone({ t: "14:00", code: "B78707" }, "dep", seen("B78707", "14:03", null, 181))).toBe(true);
    expect(radarDone({ t: "14:00", code: "B78707" }, "dep", seen("B78707", "13:50", null, 15))).toBe(false);
  });
  it("表定 90 分鐘以前的紀錄是更早一趟，不算", () => {
    expect(radarDone({ t: "15:00", code: "DA7025" }, "dep", seen("DA7025", "11:13", 2300))).toBe(false);
  });
});

describe("staleRow", () => {
  it("過了 1 小時還寫準時＝機場網站沒更新；延誤、1 小時內的不算", () => {
    expect(staleRow(fl({ sched: "11:10" }), "14:27")).toBe(true);
    expect(staleRow(fl({ sched: "13:40" }), "14:27")).toBe(false);
    expect(staleRow(fl({ sched: "11:10", kind: "delayed" }), "14:27")).toBe(false);
    expect(staleRow(fl({ sched: "11:10", changed: "14:00" }), "14:27")).toBe(false);
  });
});

describe("boardRoute / boardIndex", () => {
  it("出發：小港 → 對方；國內線標台灣", () => {
    const r = boardRoute(fl({}));
    expect(r).toEqual({ fi: "DA7025", o: { i: "KHH", n: "高雄", kn: "台灣" }, d: { i: "CMJ", n: "七美", kn: "台灣" } });
  });
  it("抵達反過來；國際線對方不標國家", () => {
    const r = boardRoute(fl({ code: "CI127", dir: "arr", intl: true, place: "福岡", placeCode: "FUK" }));
    expect(r.o).toEqual({ i: "FUK", n: "福岡" });
    expect(r.d.i).toBe("KHH");
  });
  it("聯營班號也查得到", () => {
    const idx = boardIndex([fl({ code: "CI110", codeshares: ["JL5001"] })]);
    expect(idx.get("JL5001")?.code).toBe("CI110");
  });
});
