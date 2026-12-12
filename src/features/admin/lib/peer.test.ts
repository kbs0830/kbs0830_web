import { afterEach, describe, expect, it, vi } from "vitest";
import { isTrustedHost, isTrustedLocalPeer, isTrustedPeer } from "@/features/admin/lib/peer";
import { isAdmin, isLocalRequest, isSameOriginWrite, whoIsAdmin } from "@/features/admin/lib/auth";
import { whoCanReadRadarData } from "@/features/radar-data/lib/access";

afterEach(() => vi.unstubAllEnvs());

const peer = (ip: string, extra: Record<string, string> = {}) => new Headers({ "x-kbs-peer": ip, host: "localhost:3000", ...extra });

describe("isTrustedPeer：只信 loopback、Tailscale，區網與外網不信（2026-12-04 資安檢查）", () => {
  it.each(["127.0.0.1", "127.8.9.10", "::1", "::ffff:127.0.0.1", "100.64.0.1", "100.101.102.103", "100.127.255.254", "::ffff:100.100.1.1", "fd7a:115c:a1e0::1", "FD7A:115C:A1E0:ab12::2"])("%s → 信任", (ip) => {
    expect(isTrustedPeer(ip, "")).toBe(true);
  });

  it.each(["192.168.50.20", "192.168.0.1", "10.0.0.5", "172.16.1.1", "100.63.255.255", "100.128.0.1", "8.8.8.8", "::ffff:192.168.50.20", "fe80::1", "fd7a:115c:a1e1::1", "2001:db8::1", "", "garbage", "127.0.0.1.evil", "999.1.1.1", "::ffff:"])("%s → 不信任", (ip) => {
    expect(isTrustedPeer(ip, "")).toBe(false);
  });

  it("ADMIN_LOCAL_NETS：單一 IP 或 IPv4 CIDR 才額外放行，壞掉的項目忽略", () => {
    const nets = " 192.168.50.20 , 192.168.60.0/28 , bad , 10.0.0.0/99 ";
    expect(isTrustedPeer("192.168.50.20", nets)).toBe(true);
    expect(isTrustedPeer("192.168.50.21", nets)).toBe(false);
    expect(isTrustedPeer("192.168.60.15", nets)).toBe(true);
    expect(isTrustedPeer("192.168.60.16", nets)).toBe(false);
    expect(isTrustedPeer("10.0.0.1", nets)).toBe(false);
  });
});

describe("isTrustedLocalPeer：前門沒蓋標頭時的行為", () => {
  it("正式站沒有標頭 → 不信任（fail closed）；開發／測試沒前門 → 照舊當本機", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isTrustedLocalPeer(new Headers())).toBe(false);
    vi.stubEnv("NODE_ENV", "test");
    expect(isTrustedLocalPeer(new Headers())).toBe(true);
    vi.stubEnv("NODE_ENV", "development");
    expect(isTrustedLocalPeer(new Headers())).toBe(true);
  });
});

describe("後台門禁：區網直連（沒有 Cloudflare 標頭、對端是 192.168.x）不是站長", () => {
  it("重現：區網裝置打 :3000/admin 以前會放行，現在不行", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const lan = peer("192.168.50.99");
    expect(isLocalRequest(lan)).toBe(false);
    expect(await isAdmin(lan)).toBe(false);
    expect(await whoIsAdmin(lan)).toBeNull();
    expect(await whoCanReadRadarData(lan, null)).toBeNull();
    expect(isSameOriginWrite(peer("192.168.50.99", { origin: "http://localhost:3000", "sec-fetch-site": "same-origin" }))).toBe(false);
  });

  it("桌機自己（127.0.0.1／::1）與 Tailscale 照樣是本機", async () => {
    vi.stubEnv("NODE_ENV", "production");
    for (const ip of ["127.0.0.1", "::1", "::ffff:127.0.0.1", "100.90.80.70", "fd7a:115c:a1e0::5"]) {
      expect(await whoIsAdmin(peer(ip))).toEqual({ via: "local" });
      expect(await whoCanReadRadarData(peer(ip), null)).toEqual({ via: "local" });
    }
    expect(isSameOriginWrite(peer("127.0.0.1", { origin: "http://localhost:3000", "sec-fetch-site": "same-origin" }))).toBe(true);
  });

  it("有 Cloudflare 標頭的永遠不是本機，就算對端是 127.0.0.1（cloudflared 從本機連進來）", async () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(await isAdmin(peer("127.0.0.1", { "cf-connecting-ip": "203.0.113.9" }))).toBe(false);
    expect(await isAdmin(peer("127.0.0.1", { "cf-ipcountry": "US" }))).toBe(false);
  });

  it("ADMIN_LOCAL_NETS 指名的區網裝置可以進", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ADMIN_LOCAL_NETS", "192.168.50.20");
    expect(await isAdmin(peer("192.168.50.20"))).toBe(true);
    expect(await isAdmin(peer("192.168.50.21"))).toBe(false);
  });
});

describe("Host 檢查：擋 DNS rebinding（外面的網域被改指到 127.0.0.1）", () => {
  it.each(["localhost:3000", "127.0.0.1:3000", "[::1]:3000", "localhost", "100.90.80.70:3000", "desktop-pc:3000", "desktop.tail1234.ts.net:3000", "app.localhost"])("%s → 放行", (host) => {
    expect(isTrustedHost(host, "")).toBe(true);
  });

  it.each(["evil.example:3000", "evil.example", "localhost.evil.example", "127.0.0.1.evil.example", "kbs0830.com", "a@b", "", "x y", "evil.example.:3000"])("%s → 擋", (host) => {
    expect(isTrustedHost(host, "")).toBe(false);
  });

  it("ADMIN_LOCAL_HOSTS 指名的完整主機名才額外放行", () => {
    expect(isTrustedHost("box.lan.example:3000", " box.lan.example ")).toBe(true);
    expect(isTrustedHost("other.lan.example", " box.lan.example ")).toBe(false);
  });

  it("沒有 Host：正式站不信任，開發／測試維持原行為", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(isTrustedHost(null, "")).toBe(false);
    vi.stubEnv("NODE_ENV", "test");
    expect(isTrustedHost(null, "")).toBe(true);
  });

  it("重現：對端是 127.0.0.1、Host 是假網域 → 以前被當站長，現在後台、報表、雷達資料都擋；正常 Host 照過", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const rebound = peer("127.0.0.1", { host: "evil.example:3000" });
    expect(isLocalRequest(rebound)).toBe(false);
    expect(await isAdmin(rebound)).toBe(false);
    expect(await whoCanReadRadarData(rebound, null)).toBeNull();
    expect(isSameOriginWrite(peer("127.0.0.1", { host: "evil.example:3000", origin: "http://localhost:3000", "sec-fetch-site": "same-origin" }))).toBe(false);
    expect(await isAdmin(peer("127.0.0.1"))).toBe(true);
    expect(await isAdmin(peer("100.90.80.70", { host: "100.90.80.70:3000" }))).toBe(true);
    expect(await isAdmin(peer("127.0.0.1", { host: "" }))).toBe(false);
  });
});
