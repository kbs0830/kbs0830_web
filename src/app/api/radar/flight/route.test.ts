import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));

import { GET } from "@/app/api/radar/flight/route";

// 航班號查詢 API（2026-12-09）：只回日期與天數；看不懂的班號 400；沒有索引時 0 天
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-flight-"));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
const file = path.join(dir, "radar-callsigns.json");
let ip = 0;
const get = (q: string) => GET(new Request(`https://kbs0830.com/api/radar/flight?q=${encodeURIComponent(q)}`, { headers: { "cf-connecting-ip": `10.0.0.${++ip}` } }));

beforeEach(() => {
  vi.stubEnv("RADAR_CALLSIGNS_FILE", file);
  fs.writeFileSync(file, JSON.stringify({ v: 1, since: "2026-12-03", days: { "2026-12-03": ["CAL0104", "EVA2195"], "2026-12-04": [], "2026-12-05": ["CAL104"] } }));
});

describe("GET /api/radar/flight", () => {
  it("收到過：N 天中 M 天、最近一次；不快取", async () => {
    const r = await get("ci 104");
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(await r.json()).toEqual({ flight: "CI104", days: 3, hits: 2, last: "2026-12-05", from: "2026-12-03", to: "2026-12-05", dates: ["2026-12-03", "2026-12-05"] });
  });
  it("沒收到過：hits 0", async () => {
    expect(await (await get("JX800")).json()).toMatchObject({ days: 3, hits: 0, last: null });
  });
  it("看不懂的班號 → 400", async () => {
    expect((await get("hello")).status).toBe(400);
    expect((await get("")).status).toBe(400);
  });
  it("還沒有索引檔：0 天、不報錯", async () => {
    fs.rmSync(file);
    expect(await (await get("CI104")).json()).toMatchObject({ days: 0, hits: 0, from: null });
  });
  it("同一個 IP 一分鐘超過 30 次 → 429", async () => {
    const one = () => GET(new Request("https://kbs0830.com/api/radar/flight?q=CI104", { headers: { "cf-connecting-ip": "10.9.9.9" } }));
    for (let i = 0; i < 30; i++) expect((await one()).status).toBe(200);
    expect((await one()).status).toBe(429);
  });
});
