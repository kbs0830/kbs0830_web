import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SKI_RESORTS } from "@/features/ski-weather/lib/ski-resorts";

// 滑雪場天氣讀不到的行為（2026-12-13，UX 審查 A-02）：429／逾時時有舊資料就給舊資料＋時間、完全沒有才回 null；外部請求 1 小時最多一次

const fetchJson = vi.fn();
vi.mock("@/shared/server/live-cache", async (orig) => ({ ...(await orig<typeof import("@/shared/server/live-cache")>()), fetchJson: (...a: unknown[]) => fetchJson(...a) }));

const day = (i: number) => `2026-12-${String(13 + i).padStart(2, "0")}`;
const rawOne = (temp: number) => ({
  current: { temperature_2m: temp, apparent_temperature: temp - 3, weather_code: 71 },
  daily: { time: [0, 1, 2, 3].map(day), temperature_2m_max: [1, 1, 1, 1], temperature_2m_min: [-5, -5, -5, -5], snowfall_sum: [3, 2, 1, 0], rain_sum: [0, 0, 0, 0], weather_code: [71, 71, 3, 3] },
});
const rawAll = (temp: number) => SKI_RESORTS.map(() => rawOne(temp));

let dir: string;
let file: string;
const writeSnap = (at: number, temp: number) => {
  const value = Object.fromEntries(SKI_RESORTS.map((r) => [r.id, { now: { temp, feels: temp, code: 71, label: "雪" }, days: [0, 1, 2, 3].map((i) => ({ date: day(i), max: 1, min: -5, snow: 1, rain: 0, code: 71, label: "雪" })) }]));
  fs.writeFileSync(file, JSON.stringify({ at, value }));
};

async function load() {
  vi.resetModules();
  (globalThis as { __kbsLiveCache?: Map<string, unknown> }).__kbsLiveCache?.clear();
  return import("@/features/ski-weather/lib/ski-weather");
}

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "ski-"));
  file = path.join(dir, "ski-weather.json");
  process.env.SKI_WEATHER_FILE = file;
  fetchJson.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  delete process.env.SKI_WEATHER_FILE;
  fs.rmSync(dir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

describe("getAllSki 失敗時的退路", () => {
  it("429 且有舊資料：給舊值、stale、時間是舊的那次", async () => {
    const old = Date.now() - 3 * 3600_000;
    writeSnap(old, -7);
    fetchJson.mockRejectedValue(new Error("429 https://api.open-meteo.com/v1/forecast"));
    const { getAllSki } = await load();
    const r = await getAllSki();
    expect(r).not.toBeNull();
    expect(r!.stale).toBe(true);
    expect(r!.at).toBe(old);
    expect(r!.value.niseko.now.temp).toBe(-7);
    expect(fetchJson).toHaveBeenCalledTimes(1);
  });

  it("逾時（AbortError）且有舊資料：同樣給舊值", async () => {
    writeSnap(Date.now() - 2 * 3600_000, -4);
    fetchJson.mockRejectedValue(new DOMException("The operation was aborted due to timeout", "TimeoutError"));
    const { getAllSki } = await load();
    const r = await getAllSki();
    expect(r?.stale).toBe(true);
    expect(r?.value.hakuba.now.temp).toBe(-4);
  });

  it("沒有舊資料：回 null（頁面顯示重試＋官網連結）", async () => {
    fetchJson.mockRejectedValue(new Error("429 x"));
    const { getAllSki } = await load();
    expect(await getAllSki()).toBeNull();
  });

  it("失敗後 5 分鐘內再問不會再打外部 API", async () => {
    fetchJson.mockRejectedValue(new Error("429 x"));
    const { getAllSki } = await load();
    await getAllSki();
    await getAllSki();
    await getAllSki();
    expect(fetchJson).toHaveBeenCalledTimes(1);
  });

  it("磁碟快照不到 1 小時：不打外部 API，不算 stale", async () => {
    writeSnap(Date.now() - 20 * 60_000, -2);
    const { getAllSki } = await load();
    const r = await getAllSki();
    expect(r?.stale).toBe(false);
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it("成功：回新值並寫下快照；之後 429 就用這份", async () => {
    fetchJson.mockResolvedValueOnce(rawAll(-9));
    const { getAllSki } = await load();
    const ok = await getAllSki();
    expect(ok?.stale).toBe(false);
    expect(ok?.value.zao.now.temp).toBe(-9);
    expect(JSON.parse(fs.readFileSync(file, "utf8")).value.zao.now.temp).toBe(-9);
  });

  it("回應缺一個雪場：整批當失敗，不覆蓋舊快照", async () => {
    const old = Date.now() - 2 * 3600_000;
    writeSnap(old, -6);
    fetchJson.mockResolvedValue(rawAll(-9).slice(0, 3));
    const { getAllSki } = await load();
    const r = await getAllSki();
    expect(r?.stale).toBe(true);
    expect(r?.value.niseko.now.temp).toBe(-6);
    expect(JSON.parse(fs.readFileSync(file, "utf8")).at).toBe(old);
  });
});

describe("OPEN_METEO_OFFLINE=1（測試站）", () => {
  it("有快照就用（再舊也不算 stale）、永遠不連網路；沒有快照回 null", async () => {
    vi.stubEnv("OPEN_METEO_OFFLINE", "1");
    try {
      const { getAllSki } = await load();
      expect(await getAllSki()).toBeNull();
      writeSnap(Date.now() - 9 * 3600_000, -3);
      const r = await getAllSki();
      expect(r?.value.niseko.now.temp).toBe(-3);
      expect(r?.stale).toBe(false);
      expect(fetchJson).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
