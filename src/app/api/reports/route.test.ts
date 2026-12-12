import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { GET } from "./route";

afterEach(() => vi.unstubAllEnvs());

const req = (headers: Record<string, string>) => new NextRequest("http://localhost/api/reports?period=day&format=text", { headers });

describe("/api/reports 只給桌機自己（2026-12-04 資安檢查：區網直連也擋）", () => {
  it("區網對端、經過 Cloudflare 的 → 404", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(GET(req({ "x-kbs-peer": "192.168.50.99" })).status).toBe(404);
    expect(GET(req({ "x-kbs-peer": "127.0.0.1", "cf-ipcountry": "TW" })).status).toBe(404);
    expect(GET(req({ "x-kbs-peer": "127.0.0.1", "cf-connecting-ip": "203.0.113.1" })).status).toBe(404);
  });

  it("本機（127.0.0.1）→ 200", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(GET(req({ "x-kbs-peer": "127.0.0.1", host: "localhost:3000" })).status).toBe(200);
    expect(GET(req({ "x-kbs-peer": "127.0.0.1", host: "evil.example:3000" })).status).toBe(404); // DNS rebinding：Host 不是自己人的名字
  });
});
