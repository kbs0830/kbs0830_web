import { afterEach, describe, expect, it, vi } from "vitest";
import { KEEP_ON, __resetSessionCache, getSessionDuration, setSessionDuration } from "@/features/admin/lib/cf-access";

const app = {
  id: "app1", aud: "aud-123", name: "kbs0830 站長後台", type: "self_hosted", domain: "kbs0830.com/admin",
  destinations: [{ type: "public", uri: "kbs0830.com/admin" }], session_duration: "168h",
  allowed_idps: ["g", "otp"], auto_redirect_to_identity: false, app_launcher_visible: false,
  policies: [{ id: "p1", precedence: 1, name: "只放行站長" }],
};

function mockCf() {
  const calls: { url: string; method: string; body?: unknown }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
    calls.push({ url, method: init?.method ?? "GET", body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const result = url.includes("/zones") ? [{ account: { id: "acc" } }]
      : init?.method === "PUT" ? { ...app, session_duration: (JSON.parse(String(init.body)) as { session_duration: string }).session_duration }
      : [app, { ...app, id: "other", aud: "zzz" }];
    return new Response(JSON.stringify({ success: true, result }));
  }));
  return calls;
}

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); __resetSessionCache(); });

describe("cf-access（維持登入）", () => {
  it("用 CF_ACCESS_AUD 找到後台的 app，讀登入有效期", async () => {
    vi.stubEnv("CLOUDFLARE_CONFIG_TOKEN", "t");
    vi.stubEnv("CF_ACCESS_AUD", "aud-123");
    mockCf();
    expect(await getSessionDuration()).toBe("168h");
  });

  it("改有效期：原本的登入方式、規則、網址原樣送回，只換 session_duration", async () => {
    vi.stubEnv("CLOUDFLARE_CONFIG_TOKEN", "t");
    vi.stubEnv("CF_ACCESS_AUD", "aud-123");
    const calls = mockCf();
    expect(await setSessionDuration(KEEP_ON)).toBe("720h");
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.url).toContain("/access/apps/app1");
    expect(put.body).toMatchObject({
      session_duration: "720h", allowed_idps: ["g", "otp"], auto_redirect_to_identity: false,
      destinations: app.destinations, policies: [{ id: "p1", precedence: 1 }],
    });
  });

  it("沒有金鑰 → 丟錯（API 回 502，不會亂改）", async () => {
    vi.stubEnv("CLOUDFLARE_CONFIG_TOKEN", "");
    vi.stubEnv("CF_ACCESS_AUD", "aud-123");
    await expect(getSessionDuration()).rejects.toThrow("CLOUDFLARE_CONFIG_TOKEN");
  });
});

describe("cf-access：過期後先回舊值、背景更新（2026-12-03）", () => {
  it("10 分鐘內只打一次 Cloudflare；過期後立刻回舊值（不等），背景換成新值；同時的請求共用一次呼叫", async () => {
    vi.stubEnv("CLOUDFLARE_CONFIG_TOKEN", "t");
    vi.stubEnv("CF_ACCESS_AUD", "aud-123");
    let duration = "168h";
    let releaseApps: () => void = () => {};
    let gate: Promise<void> | null = null;
    let appsCalls = 0;
    vi.stubGlobal("fetch", vi.fn(async (url: string) => {
      if (url.includes("/zones")) return new Response(JSON.stringify({ success: true, result: [{ account: { id: "acc" } }] }));
      appsCalls++;
      if (gate) await gate;
      return new Response(JSON.stringify({ success: true, result: [{ ...app, session_duration: duration }] }));
    }));
    const t0 = 1_000_000;
    expect(await getSessionDuration(t0)).toBe("168h");
    expect(await getSessionDuration(t0 + 5 * 60_000)).toBe("168h");
    expect(appsCalls).toBe(1);

    duration = "720h";
    gate = new Promise<void>((r) => { releaseApps = r; });
    // 過期了：慢的 Cloudflare 還在等，但呼叫端馬上拿到舊值；兩個同時進來只會有一次 apps 請求
    const [a, b] = await Promise.all([getSessionDuration(t0 + 11 * 60_000), getSessionDuration(t0 + 11 * 60_000)]);
    expect([a, b]).toEqual(["168h", "168h"]);
    releaseApps();
    await vi.waitFor(async () => expect(appsCalls).toBe(2));
    await vi.waitFor(async () => expect(await getSessionDuration(t0 + 12 * 60_000)).toBe("720h"));
  });

  it("背景更新失敗：照樣回舊值、不丟例外", async () => {
    vi.stubEnv("CLOUDFLARE_CONFIG_TOKEN", "t");
    vi.stubEnv("CF_ACCESS_AUD", "aud-123");
    mockCf();
    const t0 = 2_000_000;
    expect(await getSessionDuration(t0)).toBe("168h");
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    expect(await getSessionDuration(t0 + 11 * 60_000)).toBe("168h");
  });
});
