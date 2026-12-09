import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { __resetKeyCache, isAdmin, whoIsAdmin } from "@/features/admin/lib/auth";
import { isNkustEmail, whoCanReadRadarData, type RadarDataConfig } from "@/features/radar-data/lib/access";

const cfg: RadarDataConfig = { team: "example", aud: "aud-radar", adminEmail: "owner@example.com" };
const NOW = 1_800_000_000_000;
let priv: CryptoKey;
let jwk: JsonWebKey;
const enc = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");

async function sign(claims: Record<string, unknown>) {
  const head = `${enc({ alg: "RS256", kid: "k1" })}.${enc(claims)}`;
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", priv, new TextEncoder().encode(head));
  return `${head}.${Buffer.from(sig).toString("base64url")}`;
}
const claims = (over: Record<string, unknown> = {}) => ({
  iss: "https://example.cloudflareaccess.com", aud: ["aud-radar"], email: "student@nkust.edu.tw", sub: "u1",
  exp: NOW / 1000 + 600, nbf: NOW / 1000 - 10, ...over,
});
// 經過 Cloudflare 的請求一定帶 cf-connecting-ip；本機請求沒有
const viaCf = (token?: string) => new Headers({ "cf-connecting-ip": "1.2.3.4", ...(token ? { "cf-access-jwt-assertion": token } : {}) });

beforeAll(async () => {
  const pair = await crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]);
  priv = pair.privateKey;
  jwk = { ...(await crypto.subtle.exportKey("jwk", pair.publicKey)), kid: "k1" } as JsonWebKey;
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); __resetKeyCache(); });
const mockCerts = () => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ keys: [jwk] }))));

describe("isNkustEmail：完整網域比對", () => {
  it.each(["a@nkust.edu.tw", "A.B@NKUST.EDU.TW", " x@nkust.edu.tw "])("%s → true", (e) => expect(isNkustEmail(e)).toBe(true));
  it.each([
    "a@evil-nkust.edu.tw", "a@nkust.edu.tw.evil.com", "a@mail.nkust.edu.tw", "a@xnkust.edu.tw", "nkust.edu.tw", "@nkust.edu.tw",
    "a@b@nkust.edu.tw", "a@nkust.edu.tw@evil.com", "a b@nkust.edu.tw", "", "a@gmail.com",
  ])("%s → false", (e) => expect(isNkustEmail(e)).toBe(false));
  it("不是字串 → false", () => { expect(isNkustEmail(undefined)).toBe(false); expect(isNkustEmail(123)).toBe(false); });
});

describe("whoCanReadRadarData", () => {
  it("nkust 帳號＋對的 aud → 放行", async () => {
    mockCerts();
    expect(await whoCanReadRadarData(viaCf(await sign(claims())), cfg, NOW)).toEqual({ via: "nkust", email: "student@nkust.edu.tw" });
  });
  it("站長本人（雷達 app 的 JWT）→ 放行", async () => {
    mockCerts();
    expect(await whoCanReadRadarData(viaCf(await sign(claims({ email: "Owner@Example.com" }))), cfg, NOW)).toEqual({ via: "owner", email: "owner@example.com" });
  });
  it.each([
    ["@evil-nkust.edu.tw", { email: "a@evil-nkust.edu.tw" }],
    ["nkust.edu.tw.evil.com", { email: "a@nkust.edu.tw.evil.com" }],
    ["別的網域", { email: "a@gmail.com" }],
    ["aud 不對（例如後台 app 的 JWT）", { aud: ["aud-admin"] }],
    ["過期", { exp: NOW / 1000 - 1 }],
    ["iss 不對", { iss: "https://evil.cloudflareaccess.com" }],
  ])("%s → null", async (_, patch) => {
    mockCerts();
    expect(await whoCanReadRadarData(viaCf(await sign(claims(patch))), cfg, NOW)).toBeNull();
  });
  it("沒帶 JWT、竄改內容、沒設定 → null；本機請求（沒有 cf 標頭）→ 放行", async () => {
    mockCerts();
    expect(await whoCanReadRadarData(viaCf(), cfg, NOW)).toBeNull();
    const [h, , s] = (await sign(claims())).split(".");
    expect(await whoCanReadRadarData(viaCf(`${h}.${enc(claims({ email: "x@nkust.edu.tw" }))}.${s}`), cfg, NOW)).toBeNull();
    expect(await whoCanReadRadarData(viaCf(await sign(claims())), null, NOW)).toBeNull();
    expect(await whoCanReadRadarData(new Headers(), cfg, NOW)).toEqual({ via: "local" });
  });
});

describe("這個身分打不進後台", () => {
  it("nkust 的雷達 JWT（aud＝雷達 app、email＝@nkust）→ whoIsAdmin／isAdmin 都是否", async () => {
    mockCerts();
    vi.stubEnv("CF_ACCESS_TEAM", "example");
    vi.stubEnv("CF_ACCESS_AUD", "aud-admin");
    vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
    vi.stubEnv("ADMIN_ALLOW_IPS", "");
    const h = viaCf(await sign(claims({ exp: Date.now() / 1000 + 600, nbf: Date.now() / 1000 - 10 })));
    expect(await whoIsAdmin(h)).toBeNull();
    expect(await isAdmin(h)).toBe(false);
  });
  it("站長在雷達 app 簽的 JWT（email 對、aud 是雷達的）也進不了後台", async () => {
    mockCerts();
    vi.stubEnv("CF_ACCESS_TEAM", "example");
    vi.stubEnv("CF_ACCESS_AUD", "aud-admin");
    vi.stubEnv("ADMIN_EMAIL", "owner@example.com");
    vi.stubEnv("ADMIN_ALLOW_IPS", "");
    const h = viaCf(await sign(claims({ email: "owner@example.com", exp: Date.now() / 1000 + 600, nbf: Date.now() / 1000 - 10 })));
    expect(await isAdmin(h)).toBe(false);
  });
});
