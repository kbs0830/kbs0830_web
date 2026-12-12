import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// 回報類 API 的每 IP 頻率限制（健檢 §5.4-E）。route 的 GET 會呼叫 connection()，測試直接呼叫、換成不做事
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), connection: async () => {} }));

const UA = "Mozilla/5.0 (Windows NT 10.0) Chrome/120";
const req = (url: string, body: unknown, ip: string) =>
  new NextRequest(`http://localhost${url}`, { method: "POST", body: JSON.stringify(body), headers: { "cf-ipcountry": "TW", "cf-connecting-ip": ip, "user-agent": UA } });

describe("回報 API 的頻率限制", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "report-limits-"));
    vi.stubEnv("WEB_VITALS_FILE", path.join(dir, "v.json"));
    vi.stubEnv("WEB_VITALS_TARGETS_FILE", path.join(dir, "t.json"));
    vi.stubEnv("CSP_REPORT_FILE", path.join(dir, "c.json"));
    vi.stubEnv("HERO_STATS_FILE", path.join(dir, "h.json"));
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("/api/web-vitals：每 IP 每分鐘 60 筆，超過 429；別的 IP 與一般量照過", async () => {
    const { POST } = await import("./web-vitals/route");
    const m = { name: "LCP", value: 1200, page: "/" };
    for (let i = 0; i < 60; i++) expect((await POST(req("/api/web-vitals", m, "198.51.100.1"))).status).toBe(204);
    expect((await POST(req("/api/web-vitals", m, "198.51.100.1"))).status).toBe(429);
    expect((await POST(req("/api/web-vitals", m, "198.51.100.2"))).status).toBe(204);
  });

  it("/api/csp-report：每 IP 每分鐘 30 筆，超過 429", async () => {
    const { POST } = await import("./csp-report/route");
    const r = { "csp-report": { "document-uri": "https://kbs0830.com/", "violated-directive": "img-src", "blocked-uri": "https://x.example/a.png" } };
    for (let i = 0; i < 30; i++) expect((await POST(req("/api/csp-report", r, "198.51.100.1"))).status).toBe(204);
    expect((await POST(req("/api/csp-report", r, "198.51.100.1"))).status).toBe(429);
    expect((await POST(req("/api/csp-report", r, "198.51.100.2"))).status).toBe(204);
  });

  it("/api/hero-stats：每 IP 每分鐘 10 筆，超過 429", async () => {
    const { POST } = await import("./hero-stats/route");
    for (let i = 0; i < 10; i++) expect((await POST(req("/api/hero-stats", { variant: "webgl" }, "198.51.100.1"))).status).toBe(204);
    expect((await POST(req("/api/hero-stats", { variant: "webgl" }, "198.51.100.1"))).status).toBe(429);
    expect((await POST(req("/api/hero-stats", { variant: "webgl" }, "198.51.100.2"))).status).toBe(204);
  });

  it("/api/presence：每 IP 每分鐘 20 次，超過的不計入人數但照回目前人數", async () => {
    const { POST } = await import("./presence/route");
    const body = (n: number) => ({ id: `visitor-${String(n).padStart(4, "0")}` });
    let last = 0;
    for (let i = 0; i < 20; i++) last = (await (await POST(req("/api/presence", body(i), "198.51.100.1"))).json()).count;
    expect(last).toBe(20);
    const over = await POST(req("/api/presence", body(99), "198.51.100.1"));
    expect(over.status).toBe(200);
    expect((await over.json()).count).toBe(20);
    expect((await (await POST(req("/api/presence", body(100), "198.51.100.2"))).json()).count).toBe(21);
  });
});
