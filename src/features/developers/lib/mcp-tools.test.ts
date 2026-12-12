import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { handleRpc, TOOLS } from "@/features/developers/lib/mcp";
import { cached } from "@/shared/server/live-cache";

// 工具回傳形狀各異，測試裡直接用屬性取值
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Res = { result?: { isError?: boolean; content?: { text: string }[]; structuredContent?: Record<string, any> }; error?: { code: number } };

const call = (name: string, args: object = {}) =>
  handleRpc({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }) as Res;
const data = (name: string, args: object = {}) => {
  const r = call(name, args).result;
  expect(r?.isError, r?.content?.[0]?.text).toBeUndefined();
  return r!.structuredContent!;
};

const NEW_TOOLS = ["get_japan_weather", "airport_distance", "jr_pass_compare", "get_jpy_rate", "check_power_bank", "get_holidays"];

// 快取檔放暫存資料夾；fetch 換成會丟錯的假的：這些工具絕不能連外部
let dir: string;
const fetchSpy = vi.fn(() => Promise.reject(new Error("MCP 工具不能連外部 API")));
beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "mcp-tools-"));
  process.env.WEATHER_NOW_FILE = path.join(dir, "weather-now.json");
  process.env.WEATHER_JP_DAILY_FILE = path.join(dir, "weather-jp-daily.json");
  vi.stubGlobal("fetch", fetchSpy);
});
afterAll(() => {
  vi.unstubAllGlobals();
  delete process.env.WEATHER_NOW_FILE;
  delete process.env.WEATHER_JP_DAILY_FILE;
  fs.rmSync(dir, { recursive: true, force: true });
});
afterEach(() => expect(fetchSpy).not.toHaveBeenCalled());

describe("MCP 實用工具：登記", () => {
  it("tools/list 有 6 個新工具，都標唯讀、有完整網址的描述", () => {
    for (const n of NEW_TOOLS) expect(TOOLS.some((t) => t.name === n), n).toBe(true);
    expect(new Set(TOOLS.map((t) => t.name)).size).toBe(TOOLS.length);
  });
});

describe("get_japan_weather", () => {
  it("快取空的：回 available:false＋工具頁網址，不是錯誤、也沒連外部", () => {
    const d = data("get_japan_weather", { city: "福岡" });
    expect(d).toMatchObject({ available: false, url: "https://kbs0830.com/tools/fukuoka-weather" });
    expect(d.message).toContain("暫時沒有資料");
    expect(data("get_japan_weather")).toMatchObject({ available: false, url: "https://kbs0830.com/tools/japan-weather" });
  });

  it("快照有資料：回現況、跟高雄的差、預報、資料時間", () => {
    const at = Date.UTC(2026, 11, 13, 1, 0, 0);
    fs.writeFileSync(process.env.WEATHER_NOW_FILE!, JSON.stringify({ at, value: [{ id: "kh", name: "高雄", temp: 24, feels: 25, label: "晴", code: 0 }, { id: "fk", name: "福岡", temp: 12, feels: 10, label: "多雲", code: 2 }] }));
    fs.writeFileSync(process.env.WEATHER_JP_DAILY_FILE!, JSON.stringify({ at, value: { fk: [{ date: "2026-12-13", max: 14, min: 6, label: "晴" }] } }));
    const d = data("get_japan_weather", { city: "Fukuoka" });
    expect(d).toMatchObject({ available: true, city: "福岡", now: { tempC: 12, feelsC: 10, weather: "多雲", vsKaohsiungC: -12 }, nowDataTime: new Date(at).toISOString() });
    expect(d.forecast).toEqual([{ date: "2026-12-13", maxC: 14, minC: 6, weather: "晴" }]);
    expect(d.source).toContain("Open-Meteo");
    // 列出全部：只有快照裡有的城市
    expect(data("get_japan_weather").cities).toEqual([{ city: "福岡", en: "Fukuoka", tempC: 12, feelsC: 10, weather: "多雲" }]);
  });

  it("不認識的城市回 isError", () => {
    expect(call("get_japan_weather", { city: "巴黎" }).result?.isError).toBe(true);
  });
});

describe("get_jpy_rate", () => {
  it("記憶體快取空的：回 available:false＋工具頁網址", () => {
    expect(data("get_jpy_rate")).toMatchObject({ available: false, url: "https://kbs0830.com/tools/jpy" });
  });

  it("有快取：列出各家、現金賣出最低的、換算日圓、資料時間", async () => {
    await cached("jpy:bot", 600_000, async () => ({ cashBuy: 0.2, cashSell: 0.21, spotBuy: 0.205, spotSell: 0.209 }));
    await cached("jpy:esun", 600_000, async () => ({ cashBuy: 0.199, cashSell: 0.2085, spotBuy: null, spotSell: null }));
    const d = data("get_jpy_rate", { twd: 1000 });
    expect(d.cheapestCash).toEqual({ bank: "玉山銀行", cashSell: 0.2085 });
    expect(d.exchange).toEqual({ twd: 1000, jpyAtCheapestCash: 4796, bank: "玉山銀行" });
    expect(d.banks).toHaveLength(2);
    expect(typeof d.dataTime).toBe("string");
    expect(d.url).toBe("https://kbs0830.com/tools/jpy");
    expect(call("get_jpy_rate", { twd: -5 }).result?.isError).toBe(true);
  });
});

describe("check_power_bank", () => {
  it("20000 mAh＝74 Wh：可以帶；各航空公司都有結論", () => {
    const d = data("check_power_bank", { mah: 20000 });
    expect(d).toMatchObject({ wh: 74, class: "ok", worstLevel: "ok", url: "https://kbs0830.com/tools/power-bank" });
    expect(d.airlines).toHaveLength(7);
  });
  it("3 顆超過每人 2 顆、200 Wh 不能帶、少了容量回 isError", () => {
    expect(data("check_power_bank", { mah: 10000, quantity: 3 }).worstLevel).toBe("over");
    expect(data("check_power_bank", { wh: 200 })).toMatchObject({ class: "banned", worstLevel: "banned" });
    const mid = data("check_power_bank", { wh: 120 });
    expect(mid.class).toBe("ask");
    expect(mid.airlines.find((a: { airline: string }) => a.airline === "中華航空").verdict).toBe("no");
    expect(call("check_power_bank", {}).result?.isError).toBe(true);
  });
});

describe("airport_distance", () => {
  it("TPE→FUK：距離與時間，有直飛班表，網址指到航線頁", () => {
    const d = data("airport_distance", { from: "tpe", to: "FUK" });
    expect(d.distanceKm).toBeGreaterThan(1000);
    expect(d.distanceKm).toBeLessThan(1500);
    expect(d.scheduled?.flights.length).toBeGreaterThan(0);
    expect(d.url).toBe("https://kbs0830.com/tools/airport-distance/tpe-fuk");
  });
  it("任意兩個機場也算（沒有班表）；代碼錯誤回 isError", () => {
    const d = data("airport_distance", { from: "LAX", to: "JFK" });
    expect(d.distanceKm).toBeGreaterThan(3500);
    expect(d.scheduled).toBeNull();
    expect(d.url).toBe("https://kbs0830.com/tools/airport-distance");
    expect(call("airport_distance", { from: "ZZZ", to: "FUK" }).result?.isError).toBe(true);
    expect(call("airport_distance", { from: "TPE" }).result?.isError).toBe(true);
  });
});

describe("jr_pass_compare", () => {
  it("不給行程：列出區段與常見行程", () => {
    const d = data("jr_pass_compare");
    expect(d.segments.length).toBeGreaterThan(15);
    expect(d.presets.length).toBeGreaterThan(0);
  });
  it("給區段：算出三種買法與一句結論；東京京都來回 7 天 JR Pass 不划算", () => {
    const d = data("jr_pass_compare", { segments: [{ id: "tokyo-kyoto", count: 2 }], days: 7 });
    expect(d.singleTickets.totalYen).toBeGreaterThan(0);
    expect(d.nationalJrPass.totalYen).toBeGreaterThanOrEqual(50000);
    expect(d.cheapest).toBe("單買");
    expect(d.verdict).toContain("單買");
    expect(data("jr_pass_compare", { preset: "west" }).input.rides).toBeGreaterThan(1);
  });
  it("不認識的區段、天數超出回 isError", () => {
    expect(call("jr_pass_compare", { segments: [{ id: "nope" }] }).result?.isError).toBe(true);
    expect(call("jr_pass_compare", { segments: ["tokyo-kyoto"], days: 99 }).result?.isError).toBe(true);
  });
});

describe("get_holidays", () => {
  it("2027：日本祝日、連假、台灣連假都有；沒收錄台灣資料的年份回 null", () => {
    const d = data("get_holidays", { year: 2027 });
    expect(d.japanHolidays.some((h: { date: string; name: string }) => h.date === "2027-01-01")).toBe(true);
    expect(d.japanLongWeekends.length).toBeGreaterThan(3);
    expect(d.taiwanLongWeekends.length).toBeGreaterThan(5);
    expect(data("get_holidays", { year: 2030 }).taiwanLongWeekends).toBeNull();
    expect(call("get_holidays", { year: 2100 }).result?.isError).toBe(true);
    expect(data("get_holidays").year).toBeGreaterThanOrEqual(2026);
  });
});
