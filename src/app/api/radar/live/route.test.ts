import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

vi.mock("next/server", async (orig) => ({ ...(await orig<typeof import("next/server")>()), connection: async () => {} }));
vi.mock("@/features/airports/lib/airport-board", () => ({ getBoards: async () => null }));

import { GET } from "@/app/api/radar/live/route";

// 直播座標 API 的延遲規則（2026-12-03）：沒金鑰／錯的金鑰＝延遲版（不報錯），對的金鑰＝即時
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-live-"));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
const KEY = "test-live-key-0123456789";
const get = (headers: Record<string, string> = {}) => GET(new Request("https://kbs0830.com/api/radar/live", { headers }));
const ac = (lat: number) => [{ h: "ab12cd", f: "EVA145", la: lat, lo: 120.44, al: 1200, sp: 150, tr: 270, vr: 0 }];

beforeEach(() => {
  vi.stubEnv("RADAR_FILE", path.join(dir, "radar.json"));
  vi.stubEnv("RADAR_LIVE_KEY", KEY);
  vi.stubEnv("RADAR_LIVE_DELAY_MIN", "");
  const now = Date.now();
  // 7 分鐘前、90 秒前各一筆
  fs.writeFileSync(path.join(dir, "radar-track.json"), JSON.stringify({ samples: [{ t: now - 7 * 60_000, ok: true, ac: ac(22.5) }, { t: now - 90_000, ok: true, ac: ac(22.6) }], recent: {}, flights: { date: "x", h: {} } }));
});

describe("GET /api/radar/live 的延遲", () => {
  it("沒金鑰 → 延遲 5 分鐘，只有 7 分鐘前那筆", async () => {
    const f = await (await get()).json();
    expect(f.delayMs).toBe(5 * 60_000);
    expect(f.samples).toHaveLength(1);
  });
  it("錯的金鑰（含長度不同、空字串）→ 一樣是延遲版，狀態碼 200", async () => {
    for (const k of ["wrong", `${KEY}x`, KEY.slice(1), ""]) {
      const r = await get({ "x-radar-live-key": k });
      expect(r.status).toBe(200);
      expect((await r.json()).delayMs).toBe(5 * 60_000);
    }
  });
  it("對的金鑰 → 延遲 0，兩筆都在", async () => {
    const f = await (await get({ "x-radar-live-key": KEY })).json();
    expect(f.delayMs).toBe(0);
    expect(f.samples).toHaveLength(2);
  });
  it("伺服器沒設金鑰：帶什麼都是延遲版", async () => {
    vi.stubEnv("RADAR_LIVE_KEY", "");
    for (const k of ["", "anything"]) expect((await (await get({ "x-radar-live-key": k })).json()).delayMs).toBe(5 * 60_000);
  });
  it("RADAR_LIVE_DELAY_MIN 可調（1 分鐘：90 秒前那筆也在）", async () => {
    vi.stubEnv("RADAR_LIVE_DELAY_MIN", "1");
    const f = await (await get()).json();
    expect(f.delayMs).toBe(60_000);
    expect(f.samples).toHaveLength(2);
  });
  it("快取 no-store、回應沒有金鑰", async () => {
    const r = await get({ "x-radar-live-key": KEY });
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(JSON.stringify(await r.json())).not.toContain(KEY);
  });
});
