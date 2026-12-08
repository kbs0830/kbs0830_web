import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// route 用 connection()（Cache Components）；測試直接呼叫 POST、不在 Next 的請求範圍內，換成不做事
vi.mock("next/server", async (importOriginal) => ({ ...(await importOriginal<typeof import("next/server")>()), connection: async () => {} }));

describe("POST /api/events（匿名使用數據）", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "events-route-"));
    vi.stubEnv("USAGE_EVENTS_DIR", dir);
    vi.resetModules();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const post = (body: unknown, opts: { cf?: boolean; ua?: string; ip?: string; raw?: string } = {}) =>
    new NextRequest("http://localhost/api/events", {
      method: "POST",
      headers: { "user-agent": opts.ua ?? "Mozilla/5.0 (Windows NT 10.0) Chrome/120", ...(opts.cf === false ? {} : { "cf-ipcountry": "TW", "cf-connecting-ip": opts.ip ?? "1.2.3.4" }) },
      body: opts.raw ?? JSON.stringify(body),
    });
  const files = () => fs.readdirSync(dir);
  const day = () => JSON.parse(fs.readFileSync(path.join(dir, files()[0]), "utf8"));

  it("真人從 Cloudflare 進來 → 記起來（204）；本機、CI、爬蟲不記（204 但不寫檔）", async () => {
    const { POST } = await import("./route");
    const body = { e: [["s", "/blog/x", 50], ["c", "/tools", "tool-fav"]] };
    expect((await POST(post(body, { cf: false }))).status).toBe(204);
    expect((await POST(post(body, { ua: "Googlebot/2.1" }))).status).toBe(204);
    expect(files()).toEqual([]);
    expect((await POST(post(body))).status).toBe(204);
    expect(day()).toMatchObject({ scroll: { "/blog/x|50": 1 }, click: { "/tools|tool-fav": 1 } });
  });

  it("不合法的路徑、型別、欄位：壞的那筆丟掉、好的照收；全壞就不寫檔", async () => {
    const { POST } = await import("./route");
    expect((await POST(post({ e: [["s", "/admin", 50], ["s", "/blog?x=1", 50], ["zzz", "/blog", 1], ["c", "/blog", "Has Space"]] }))).status).toBe(204);
    expect(files()).toEqual([]);
    await POST(post({ e: [["s", "/admin", 50], ["s", "/blog", 25]] }));
    expect(day().scroll).toEqual({ "/blog|25": 1 });
  });

  it("站長的家裡 IP（ADMIN_ALLOW_IPS）送來的使用數據不記（204、不寫檔）", async () => {
    vi.stubEnv("ADMIN_ALLOW_IPS", "198.51.100.7");
    const { POST } = await import("./route");
    const body = { e: [["s", "/blog/x", 50]] };
    expect((await POST(post(body, { ip: "198.51.100.7" }))).status).toBe(204);
    expect(files()).toEqual([]);
    await POST(post(body, { ip: "203.0.113.5" }));
    expect(day().scroll).toEqual({ "/blog/x|50": 1 });
  });

  it("格式錯：不是 JSON、沒有 e、空的、太多筆 → 400", async () => {
    const { POST } = await import("./route");
    for (const bad of [{ raw: "not json" }, { raw: "" }]) expect((await POST(post(null, bad))).status).toBe(400);
    for (const body of [{}, { e: "x" }, { e: [] }, { e: Array(31).fill(["s", "/blog", 25]) }, [["s", "/blog", 25]]]) {
      expect((await POST(post(body))).status, JSON.stringify(body)).toBe(400);
    }
    expect(files()).toEqual([]);
  });

  it("body 超過 4KB → 400，不寫檔", async () => {
    const { POST } = await import("./route");
    const big = { e: [["x", "/now", "m", "", "c"]], pad: "x".repeat(5000) };
    expect((await POST(post(big))).status).toBe(400);
    expect(files()).toEqual([]);
  });

  it("同一個 IP 每分鐘最多 20 批，超過回 429；別的 IP 不受影響", async () => {
    const { POST } = await import("./route");
    const body = { e: [["s", "/blog", 25]] };
    const codes: number[] = [];
    for (let i = 0; i < 22; i++) codes.push((await POST(post(body, { ip: "9.9.9.9" }))).status);
    expect(codes.filter((c) => c === 204)).toHaveLength(20);
    expect(codes.filter((c) => c === 429)).toHaveLength(2);
    expect((await POST(post(body, { ip: "8.8.8.8" }))).status).toBe(204);
  });

  it("回應沒有 Set-Cookie", async () => {
    const { POST } = await import("./route");
    const res = await POST(post({ e: [["s", "/blog", 25]] }));
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});
