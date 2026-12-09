import { afterEach, describe, expect, it, vi } from "vitest";
import { isOwnerPath, isOwnerRequest } from "@/features/stats/lib/owner";

describe("isOwnerPath", () => {
  it("/admin、/login 與底下的頁面算站長專用", () => {
    for (const p of ["/admin", "/admin/", "/admin/todo", "/login", "/login/", "/ADMIN/Todo", "/admin/todo?x=1"]) expect(isOwnerPath(p), p).toBe(true);
  });
  it("公開頁（含 /demo/admin、長得像的）不算", () => {
    for (const p of ["/", "/blog", "/demo/admin", "/administrator", "/loginx", "/tools/admin", undefined, 5]) expect(isOwnerPath(p), String(p)).toBe(false);
  });
});

describe("isOwnerRequest", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("家裡 IP 白名單（Cloudflare 帶的 cf-connecting-ip）算站長", async () => {
    vi.stubEnv("ADMIN_ALLOW_IPS", "198.51.100.7");
    expect(await isOwnerRequest(new Headers({ "cf-connecting-ip": "198.51.100.7", "cf-ipcountry": "TW" }))).toBe(true);
  });
  it("一般訪客（別的 IP、沒登入 cookie）不算", async () => {
    vi.stubEnv("ADMIN_ALLOW_IPS", "198.51.100.7");
    expect(await isOwnerRequest(new Headers({ "cf-connecting-ip": "203.0.113.9", "cf-ipcountry": "JP" }))).toBe(false);
  });
  it("CF_Authorization cookie 是假的（驗不過）不算", async () => {
    vi.stubEnv("ADMIN_ALLOW_IPS", "");
    vi.stubEnv("CF_ACCESS_TEAM", "example");
    vi.stubEnv("CF_ACCESS_AUD", "aud-1");
    vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
    const h = new Headers({ "cf-connecting-ip": "203.0.113.9", "cf-ipcountry": "JP", cookie: "a=1; CF_Authorization=aaa.bbb.ccc" });
    expect(await isOwnerRequest(h)).toBe(false);
  });
});
