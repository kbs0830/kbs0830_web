import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("@/features/airports/lib/airport-board", () => ({ getBoards: async () => null }));
vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));

import { GET } from "@/app/api/v1/radar/route";
import { GET as legacy } from "@/app/api/radar/route";
import { GET as liveGet } from "@/app/api/radar/live/route";
import { openapi, schemas } from "@/features/developers/lib/openapi";
import { TOOLS } from "@/features/developers/lib/mcp";
import { apiRadar } from "@/features/radar/lib/radar-api";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-v1-"));
const file = path.join(dir, "radar.json");
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

const date = (ms: number) => new Date(ms + 8 * 3600_000).toISOString().slice(0, 10); // 台灣日期
const write = (now: number) =>
  fs.writeFileSync(
    file,
    JSON.stringify({
      since: "2026-11-21",
      // 刻意塞滿「不能出現」的欄位，確認公開版真的不會帶出去
      status: { checkedAt: now, reachable: true, rxConnected: true, shutdown: false, lastOkAt: now, aircraftNow: 3, lastAircraftAt: now - 60_000, lat: 22.57, lon: 120.35, host: "192.168.1.50",
        flightsNow: [{ icao24: "8990ab", callsign: "CAL123", lat: 22.6, lon: 120.3, distKm: 12 }] },
      days: { [date(now)]: { polls: 100, online: 99, peak: 6, unique: 41, airlines: { CAL: 9, EVA: 4 }, hourPeak: [], types: {} } },
      today: { date: date(now), seen: { "8990ab": 1 } },
    }),
  );

beforeEach(() => vi.stubEnv("RADAR_FILE", file));

describe("GET /api/v1/radar", () => {
  it("沒有雷達資料 → configured: false（200，不是錯誤）", async () => {
    vi.stubEnv("RADAR_FILE", path.join(dir, "missing.json"));
    const r = await GET();
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({ configured: false });
  });

  it("回統計、CORS、快取 60 秒，欄位對得上 openapi 的 required", async () => {
    write(Date.now());
    const r = await GET();
    expect(r.status).toBe(200);
    expect(r.headers.get("access-control-allow-origin")).toBe("*");
    expect(r.headers.get("cache-control")).toBe("public, max-age=60");
    const body = await r.json();
    expect(body).toMatchObject({ configured: true, online: true, aircraftNow: 3 });
    expect(body.today).toMatchObject({ unique: 41, flights: 13, peak: 6 }); // flights＝airlines 加總（CAL 9＋EVA 4）
    expect(body.today.airlines[0]).toEqual({ code: "CAL", name: expect.any(String), aircraft: 9 });
    expect(body.week).toMatchObject({ unique: 41, uptimePercent: 99 });
    expect(typeof body.lastAircraftAt).toBe("string");
    for (const k of (schemas.Radar as { required: readonly string[] }).required) expect(body).toHaveProperty(k);
    expect(openapi.paths["/radar"].get.operationId).toBe("getRadar");
  });

  it("隱私：沒有座標、距離、icao24、內網 IP、呼號", async () => {
    write(Date.now());
    const text = JSON.stringify(await (await GET()).json());
    expect(text).not.toMatch(/lat|lon|dist|icao|8990ab|192\.168|callsign|CAL123|flightsNow|host/i);
  });

  it("MCP 的 radar_stats 跟 API 是同一份", () => {
    write(Date.now());
    const tool = TOOLS.find((t) => t.name === "radar_stats");
    expect(tool).toBeTruthy();
    expect(tool!.run({})).toEqual(apiRadar());
  });

  it("同一份 state：/api/radar、/api/radar/live、/api/v1/radar 的 today.unique／flights 一樣", async () => {
    write(Date.now());
    const site = (await (await legacy(new Request("https://kbs0830.com/api/radar"))).json()).today;
    const pub = (await (await GET()).json()).today;
    const live = (await (await liveGet(new Request("https://kbs0830.com/api/radar/live"))).json()).today;
    expect(site).toMatchObject({ unique: 41, flights: 13 });
    for (const t of [pub, live]) expect([t.unique, t.flights]).toEqual([site.unique, site.flights]);
  });

  it("/api/radar（網站自用）照舊可用", async () => {
    write(Date.now());
    const body = await (await legacy(new Request("https://kbs0830.com/api/radar"))).json();
    expect(body).toMatchObject({ configured: true, aircraftNow: 3 });
  });
});
