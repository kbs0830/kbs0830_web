import { describe, expect, it } from "vitest";
import { computeDay, coverageWindows, isDomestic, missedFlights, parseCsv } from "./radar-capture.js";

const D = "2026-12-03";
const at = (hm: string) => Date.parse(`${D}T${hm}:00+08:00`);
// 每小時 CSV 的一列（只放用得到的欄位）
const hr = (h: number, polls: number, uptime: string) => ({ hour_start: `${D}T${String(h).padStart(2, "0")}:00:00+08:00`, polls: String(polls), uptime_pct: uptime });
// 記錄器 11:26 才上線：11 點只有 ~34 分鐘（1003 輪詢）、之後整點都有
const hourly = [hr(10, 0, ""), hr(11, 1003, "100"), hr(12, 1790, "100"), hr(13, 1774, "100")];
const board = (rows: [string, "dep" | "arr", string, string, string?][]) =>
  Object.fromEntries(rows.map(([code, dir, place, sched, changed]) => [`${code}|${dir}|${sched}`, { code, dir, place, sched, changed: changed ?? null, kind: "done" }]));
const seen = (callsign: string, from: string, to: string, op = "") => ({ callsign, flight_no: "", first_seen: `${D}T${from}:00+08:00`, last_seen: `${D}T${to}:00+08:00`, khh_op: op });

describe("coverageWindows", () => {
  it("記錄器中途才上線：從『小時結束 − 輪詢數×2 秒』開始算", () => {
    const w = coverageWindows(hourly, at("14:00"));
    expect(w).toHaveLength(1);
    expect(w[0][0]).toBe(at("12:00") - 1003 * 2000);
    expect(w[0][1]).toBe(at("14:00"));
  });
  it("進行中的小時用 now 當結尾", () => {
    const w = coverageWindows([hr(13, 900, "100")], at("13:30"));
    expect(w).toEqual([[at("13:00"), at("13:30")]]);
  });
  it("在線率不足的整小時扣掉，前後各成一段", () => {
    const w = coverageWindows([hr(11, 1790, "100"), hr(12, 1790, "70"), hr(13, 1790, "100")], at("14:00"));
    expect(w).toEqual([[at("11:00"), at("12:00")], [at("13:00"), at("14:00")]]);
  });
  it("輪詢數不足的整點（記錄器中途斷）扣掉", () => {
    expect(coverageWindows([hr(11, 1790, "100"), hr(12, 300, "100")], at("13:00"))).toEqual([[at("11:00"), at("12:00")]]);
  });
});

describe("missedFlights", () => {
  const base = { date: D, hourly, nowMs: at("14:00") };
  it("收到的算捕捉、沒收到的列進漏接，起飛／抵達、國內／國際分開算", () => {
    const r = missedFlights({
      ...base,
      board: board([["BR146", "dep", "首爾/仁川", "12:30"], ["B78698", "arr", "澎湖", "13:35"], ["CI102", "dep", "東京/成田", "13:00", "13:10"]]),
      flights: [seen("EVA146", "12:31", "12:40", "departure"), seen("CAL102", "13:09", "13:20", "departure")] as never,
    });
    expect(r.n).toBe(3);
    expect(r.got).toBe(2);
    expect(r.missed).toEqual([{ code: "B78698", dir: "arr", place: "澎湖", time: "13:35", domestic: true }]);
    expect(r.split.dep).toEqual({ n: 2, got: 2 });
    expect(r.split.arr).toEqual({ n: 1, got: 0 });
    expect(r.split.dom).toEqual({ n: 1, got: 0 });
    expect(r.split.intl).toEqual({ n: 2, got: 2 });
  });
  it("邊界前後 5 分鐘不計入（B7 8697／8916 的假漏接）", () => {
    const start = at("12:00") - 1003 * 2000; // 11:26:33 左右
    const hm = (ms: number) => new Date(ms + 8 * 3600_000).toISOString().slice(11, 16);
    const r = missedFlights({
      ...base,
      board: board([
        ["B78697", "dep", "金門", hm(start - 60_000)], // 記錄開始前 1 分鐘
        ["B78916", "arr", "金門", hm(start + 3 * 60_000)], // 開始後 3 分鐘：還在 5 分鐘邊界內
        ["B78920", "arr", "金門", hm(start + 8 * 60_000)], // 開始後 8 分鐘：算
      ]),
      flights: [],
    });
    expect(r.n).toBe(1);
    expect(r.missed.map((m) => m.code)).toEqual(["B78920"]);
  });
  it("離線的整小時不計入", () => {
    const r = missedFlights({
      date: D,
      hourly: [hr(11, 1790, "100"), hr(12, 1790, "60"), hr(13, 1790, "100")],
      nowMs: at("14:00"),
      board: board([["BR1", "dep", "香港", "12:30"], ["BR2", "dep", "香港", "13:30"]]),
      flights: [],
    });
    expect(r.missed.map((m) => m.code)).toEqual(["BR2"]);
  });
  it("還沒飛走的班次、時間差太遠的同班號都不算收到", () => {
    const r = missedFlights({
      ...base,
      board: { "BR9|dep|x": { code: "BR9", dir: "dep", place: "香港", sched: "12:30", changed: null, kind: "scheduled" }, ...board([["BR146", "dep", "首爾/仁川", "12:30"]]) },
      flights: [seen("EVA146", "07:00", "07:10")] as never,
    });
    expect(r.n).toBe(1);
    expect(r.got).toBe(0);
  });
  it("khh_op 方向不符不算（同班號去程回程）", () => {
    const r = missedFlights({ ...base, board: board([["BR146", "arr", "首爾/仁川", "12:30"]]), flights: [seen("EVA146", "12:20", "12:35", "departure")] as never });
    expect(r.got).toBe(0);
    const r2 = missedFlights({ ...base, board: board([["BR146", "arr", "首爾/仁川", "12:30"]]), flights: [seen("EVA146", "12:20", "12:35", "overflight")] as never });
    expect(r2.got).toBe(1);
  });
});

describe("computeDay", () => {
  it("停機與沒呼號比例來自 radar.json 的當天紀錄", () => {
    const r = computeDay({ date: D, board: {}, flights: [], hourly, nowMs: at("14:00"), radarDay: { polls: 1000, online: 990, unique: 100, airlines: { EVA: 30, CAL: 20 } } });
    expect(r.downtimePct).toBe(1);
    expect(r.noCallsign).toBe(50);
    expect(r.noCallsignPct).toBe(50);
    expect(r.capturePct).toBeNull();
  });
});

describe("其他", () => {
  it("國內航點", () => {
    expect(isDomestic("澎湖")).toBe(true);
    expect(isDomestic("東京/成田")).toBe(false);
  });
  it("parseCsv 讀 BOM 與引號", () => {
    expect(parseCsv('\ufeffa,b\n1,"x,y"\n')).toEqual([{ a: "1", b: "x,y" }]);
  });
});
