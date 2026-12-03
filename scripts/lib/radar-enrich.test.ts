import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { matchBoard, mergeBoard, metaFromRow, parseBoardRows, parseCsvLine, parseMetar, pickMetar, scanAircraftDb } from "./radar-enrich.js";
import { iataFlight } from "./airline-codes.js";

const T = (s: string) => Date.parse(`${s}+08:00`);

describe("呼號 → 時刻表班號", () => {
  it("ICAO 三碼轉 IATA、去前導 0；兩碼（德安）照舊", () => {
    expect(iataFlight("CAL0126")).toBe("CI126");
    expect(iataFlight("UIA8911")).toBe("B78911");
    expect(iataFlight("DA7027")).toBe("DA7027");
    expect(iataFlight("ZZZ12")).toBeNull();
    expect(iataFlight("")).toBeNull();
  });
});

describe("看板配對 matchBoard", () => {
  const rows = (dir: "dep" | "arr", list: [string, string, string, string][]) =>
    parseBoardRows(list.map(([n, e, r, st]) => ({ airLineNum: n, expectTime: e, realTime: r, airFlyStatus: st })), dir);
  const board = () => {
    const b = { v: 1, days: {} as Record<string, Record<string, { r: string | null }>> };
    mergeBoard(b, "2026-12-03", [
      ...rows("arr", [["CI126", "10:00", "10:12", "抵達"], ["CI126", "18:00", "18:00", "準時"], ["BR108", "09:30", "09:25", "抵達"]]),
      ...rows("dep", [["CI127", "11:00", "11:40", "延誤"], ["DA7027", "23:50", "00:10", "離站"]]),
    ]);
    return b;
  };
  it("CAL126 落地 10:05 左右 → CI126 的 10:00 班；延誤 12 分、實際時間（已抵達）有填", () => {
    const m = matchBoard(board(), "CAL0126", "arrival", T("2026-12-03T10:05:00"))!;
    expect(m).toMatchObject({ flight_no: "CI126", scheduled_time: "2026-12-03T10:00+08:00", actual_time: "2026-12-03T10:12+08:00", delay_min: 12 });
  });
  it("同班號有早晚兩班：取表定離架次最近的", () => {
    expect(matchBoard(board(), "CAL126", "arrival", T("2026-12-03T17:40:00"))!.scheduled_time).toBe("2026-12-03T18:00+08:00");
  });
  it("延誤中（還沒起飛）：delay_min 用預計時間算，但 actual_time 空（預計不是實際）", () => {
    const m = matchBoard(board(), "CAL127", "departure", T("2026-12-03T11:45:00"))!;
    expect(m.delay_min).toBe(40);
    expect(m.actual_time).toBe("");
  });
  it("跨午夜延誤：23:50 表定、00:10 實際 → +20 分、實際時間是隔天", () => {
    const m = matchBoard(board(), "DA7027", "departure", T("2026-12-03T23:55:00"))!;
    expect(m.delay_min).toBe(20);
    expect(m.actual_time).toBe("2026-12-04T00:10+08:00");
  });
  it("方向不符、時間差超過 4 小時、沒有這班號、沒有當天看板 → null", () => {
    expect(matchBoard(board(), "CAL126", "departure", T("2026-12-03T10:05:00"))).toBeNull();
    expect(matchBoard(board(), "CAL127", "departure", T("2026-12-03T20:00:00"))).toBeNull();
    expect(matchBoard(board(), "CAL999", "", T("2026-12-03T10:00:00"))).toBeNull();
    expect(matchBoard(board(), "CAL126", "arrival", T("2026-12-05T10:05:00"))).toBeNull();
    expect(matchBoard(board(), "", "", T("2026-12-03T10:05:00"))).toBeNull();
  });
  it("khh_op 空白時兩個方向都找", () => expect(matchBoard(board(), "EVA108", "", T("2026-12-03T09:35:00"))!.flight_no).toBe("BR108"));
  it("mergeBoard 只留最近 3 天；同一列新值覆蓋", () => {
    const b = { v: 1, days: {} as Record<string, Record<string, { r: string | null }>> };
    for (const d of ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]) mergeBoard(b, d, rows("arr", [["CI1", "10:00", "", "準時"]]));
    expect(Object.keys(b.days)).toEqual(["2026-12-02", "2026-12-03", "2026-12-04"]);
    mergeBoard(b, "2026-12-04", rows("arr", [["CI1", "10:00", "10:30", "抵達"]]));
    expect(b.days["2026-12-04"]["CI1|arr|10:00"].r).toBe("10:30");
  });
});

describe("METAR", () => {
  const now = T("2026-12-03T12:30:00");
  it("RCKH 實際電報：風、能見度、溫度、QNH", () => {
    const m = parseMetar("METAR RCKH 030400Z 24006KT 210V280 9999 SCT100 28/18 Q1019 NOSIG RMK 22006KT/R09 A3010", now)!;
    expect(m).toMatchObject({ wind_dir: 240, wind_kt: 6, visibility_m: 9999, temp_c: 28, qnh: 1019, t: Date.UTC(2026, 11, 3, 4, 0) });
  });
  it("VRB 風向留空、靜風、CAVOK、負溫度、SPECI、inHg 換 hPa", () => {
    expect(parseMetar("METAR RCKH 030300Z VRB03KT 9000 FEW025 28/18 Q1020 NOSIG", now)).toMatchObject({ wind_dir: null, wind_kt: 3, visibility_m: 9000 });
    expect(parseMetar("METAR RCKH 030300Z 00000KT CAVOK M02/M05 Q1030", now)).toMatchObject({ wind_dir: null, wind_kt: 0, visibility_m: 9999, temp_c: -2 });
    expect(parseMetar("SPECI RCKH 030229Z 25004G15KT 3000 RA 27/18 A3013", now)).toMatchObject({ wind_kt: 4, visibility_m: 3000, qnh: 1020 });
  });
  it("不是電報 → null；日期不合理（31 日但這個月與上個月都不對）→ null；跨月（現在 12/01、電報 11/30）取上個月", () => {
    expect(parseMetar("garbage", now)).toBeNull();
    expect(parseMetar("METAR RCKH 310000Z 24006KT 9999 28/18 Q1019", T("2026-12-01T09:00:00"))).toBeNull();
    expect(parseMetar("METAR RCKH 300000Z 24006KT 9999 28/18 Q1019", T("2026-12-01T09:00:00"))!.t).toBe(Date.UTC(2026, 10, 30, 0, 0));
  });
  it("pickMetar：發布時間在 [整點前 1 小時, 整點後 1 小時) 內最晚的一份（整點後的小時內有就用小時內的）", () => {
    const rs = [10, 40, 70, 100, 130].map((min) => ({ t: T("2026-12-03T08:00:00") + min * 60_000, raw: String(min) })); // 08:10 08:40 09:10 09:40 10:10
    expect(pickMetar(rs, T("2026-12-03T09:00:00"))!.raw).toBe("100"); // 09:00 這一小時 → 09:40
    expect(pickMetar(rs, T("2026-12-03T08:00:00"))!.raw).toBe("40"); // 08:00 這一小時 → 08:40（09:10 已經是下一小時）
    expect(pickMetar(rs, T("2026-12-03T14:00:00"))).toBeNull(); // 太舊
    expect(pickMetar([], 0)).toBeNull();
  });
});

describe("飛機資料庫", () => {
  it("CSV 一列的引號與逗號", () => expect(parseCsvLine('"aa","x, y","he ""said""",')).toEqual(["aa", "x, y", 'he "said"', ""]));
  it("metaFromRow：廠牌（沒有名稱用 ICAO）、型號、出廠年、擁有者；全空回 null", () => {
    const h = ["icao24", "manufacturericao", "manufacturername", "model", "operator", "owner", "built"];
    expect(metaFromRow(h, ["a", "AIRBUS", "Airbus", "A321-231", "", "China Airlines", "2016-03-01"])).toEqual({ m: "Airbus", mo: "A321-231", y: 2016, o: "China Airlines" });
    expect(metaFromRow(h, ["a", "BOEING", "", "", "", "", ""])).toEqual({ m: "BOEING" });
    expect(metaFromRow(h, ["a", "", "", "", "", "", "0001-01-01"])).toBeNull();
  });
  it("串流掃檔：只取要的 icao24，找不到是 null", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "oskydb-"));
    const f = path.join(dir, "db.csv");
    fs.writeFileSync(f, ['"icao24","registration","manufacturericao","manufacturername","model","owner","built"', '"","","","","","",""', '"899123","B-18901","AIRBUS","Airbus","A330-302","Cathay","2010-05-05"', '"899124","B-1","BOEING","Boeing","737","",""', '"aa0001","N1","","","","","1990-01-01"'].join("\n"));
    const r = await scanAircraftDb(f, new Set(["899123", "zzzzzz"]));
    expect(r).toEqual({ "899123": { m: "Airbus", mo: "A330-302", y: 2010, o: "Cathay" }, zzzzzz: null });
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
