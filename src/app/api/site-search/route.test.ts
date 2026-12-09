import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// POST /api/site-search：Ctrl+K 搜尋字紀錄。重點是「瀏覽器 sendBeacon 送字串時的真實樣子」：
// Content-Type 是 text/plain;charset=UTF-8，header 只有 cf-ipcountry／cf-connecting-ip／UA，沒有 JSON 的 content-type。
describe("POST /api/site-search（sendBeacon 形狀）", () => {
  let file: string;
  beforeEach(() => {
    file = path.join(os.tmpdir(), `site-search-route-${process.pid}-${Math.random().toString(36).slice(2)}.json`);
    vi.stubEnv("SITE_SEARCHES_FILE", file);
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(file, { force: true });
  });

  const beacon = (body: unknown, opts: { cf?: boolean; ua?: string } = {}) =>
    new NextRequest("http://localhost/api/site-search", {
      method: "POST",
      headers: {
        "content-type": "text/plain;charset=UTF-8",
        "user-agent": opts.ua ?? "Mozilla/5.0 (Linux; Android 10; SM-A217F) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36",
        ...(opts.cf === false ? {} : { "cf-ipcountry": "TW", "cf-connecting-ip": "1.2.3.4" }),
      },
      body: JSON.stringify(body),
    });
  const stored = () => (fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null);
  const today = (s: { days: Record<string, Record<string, unknown>> }) => Object.values(s.days)[0];

  it("真人（text/plain 的 beacon）→ 記一筆，點擊累計在同一個字底下", async () => {
    const { POST } = await import("./route");
    expect((await POST(beacon({ q: "福岡 天氣", hit: true }))).status).toBe(204);
    expect((await POST(beacon({ q: "福岡 天氣", href: "/tools/fukuoka-weather" }))).status).toBe(204);
    expect(today(stored())).toEqual({ "福岡 天氣": { n: 1, miss: 0, clicks: { "/tools/fukuoka-weather": 1 } } });
  });

  it("本機（沒有 cf-ipcountry）、爬蟲 UA → 204 但不寫檔", async () => {
    const { POST } = await import("./route");
    expect((await POST(beacon({ q: "福岡 天氣", hit: true }, { cf: false }))).status).toBe(204);
    expect((await POST(beacon({ q: "福岡 天氣", hit: true }, { ua: "Googlebot/2.1" }))).status).toBe(204);
    expect(stored()).toBeNull();
  });

  it("格式錯回 400；不合格的字（email）回 204 但不寫檔", async () => {
    const { POST } = await import("./route");
    expect((await POST(beacon({ q: 5, hit: true }))).status).toBe(400);
    expect((await POST(beacon({ q: "福岡" }))).status).toBe(400);
    expect((await POST(beacon({ q: "me@example.com", hit: true }))).status).toBe(204);
    expect(stored()).toBeNull();
  });
});
