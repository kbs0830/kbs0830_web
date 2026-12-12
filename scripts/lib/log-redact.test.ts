import { afterEach, describe, expect, it } from "vitest";
import { redactPath, redactText } from "./log-redact.js";
import { hostStats, recentErrors, parseDuration } from "./logs-query.js";

const saved = { ...process.env };
afterEach(() => {
  for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
});

describe("log-redact：金鑰、token、密碼、查詢字串不進 log", () => {
  it("redactPath 去掉查詢字串與 #", () => {
    expect(redactPath("/v1/forecast?latitude=22.6&apikey=abc#x")).toBe("/v1/forecast");
    expect(redactPath(undefined)).toBe("");
  });

  it("redactPath 遮掉像金鑰的路徑段，一般路徑不動", () => {
    expect(redactPath("/bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/sendMessage")).toBe("/:secret/sendMessage");
    expect(redactPath("/v1/keys/sk3f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4/info")).toBe("/v1/keys/:secret/info");
    expect(redactPath("/v1/me/player/currently-playing")).toBe("/v1/me/player/currently-playing");
    expect(redactPath("/api/basic/v2/Rail/THSR/AvailableSeatStatusList/1000")).toBe("/api/basic/v2/Rail/THSR/AvailableSeatStatusList/1000");
    expect(redactPath("/v1beta/models/gemini-2.5-flash:generateContent")).toBe("/v1beta/models/gemini-2.5-flash:generateContent");
  });

  it("環境變數裡的機密值出現在任何地方都換成 ***", () => {
    process.env.TEST_API_KEY = "abcSECRETvalue42";
    process.env.TDX_CLIENT_SECRET = "zzz-client-secret-zzz";
    process.env.HARMLESS_NAME = "public-value-123"; // 名稱不像機密：不遮
    expect(redactPath("/x/abcSECRETvalue42/y")).toBe("/x/***/y");
    const t = redactText("failed for zzz-client-secret-zzz and public-value-123");
    expect(t).toBe("failed for *** and public-value-123");
  });

  it("redactText 遮 Bearer、key=、password=，網址查詢字串砍掉", () => {
    const t = redactText(
      "GET https://api.example.com/v1/x?api_key=SEKRET1&q=2 failed; Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.payload.sig password=hunter2hunter token=tok_abcdefgh",
    );
    for (const bad of ["SEKRET1", "eyJhbGciOiJIUzI1NiJ9", "hunter2hunter", "tok_abcdefgh"]) expect(t).not.toContain(bad);
    expect(t).toContain("https://api.example.com/v1/x?…");
    // 錯誤碼這類診斷資訊要留著
    expect(redactText("connect ECONNREFUSED 127.0.0.1:11434 code: ECONNREFUSED")).toContain("code: ECONNREFUSED");
  });

  it("redactText 有長度上限", () => {
    expect(redactText("a".repeat(5000), 100)).toHaveLength(101);
  });
});

describe("logs-query", () => {
  const T = "2026-12-13T05:00:00.000Z";
  it("hostStats：次數、失敗率、p95、錯誤類型", () => {
    const lines = [
      ...Array.from({ length: 18 }, (_, i) => ({ t: T, host: "api.open-meteo.com", path: "/v1/forecast", m: "GET", st: 200, ms: 100 + i, bytes: 1000 })),
      { t: T, host: "api.open-meteo.com", path: "/v1/forecast", m: "GET", st: 429, ms: 50, bytes: 80, err: "http4xx" },
      { t: T, host: "api.open-meteo.com", path: "/v1/forecast", m: "GET", st: 0, ms: 10000, bytes: 0, err: "timeout" },
      { t: T, host: "tdx.transportdata.tw", path: "/x", m: "GET", st: 200, ms: 300, bytes: 5 },
      { t: T, ev: "fallback", key: "weather", stale: true },
    ];
    const [om, tdx] = hostStats(lines);
    expect(om).toMatchObject({ host: "api.open-meteo.com", n: 20, fails: 2, failRate: 0.1, p50: 108, p95: 117, max: 10000, errs: { http4xx: 1, timeout: 1 }, st: { 200: 18, 429: 1, 0: 1 } });
    expect(tdx).toMatchObject({ n: 1, fails: 0 });
  });

  it("recentErrors 合併各來源、依時間排序", () => {
    const list = recentErrors(
      {
        outbound: [{ t: "2026-12-13T05:00:02Z", host: "a.com", path: "/p", m: "GET", st: 0, ms: 5, err: "dns", code: "ENOTFOUND" }],
        requests: [{ t: "2026-12-13T05:00:01Z", ev: "req", m: "GET", route: "/x", st: 502, ms: 3, vid: "v" }],
        health: [{ t: "2026-12-13T05:00:00Z", ev: "start", role: "frontdoor", pid: 2, prev: { pid: 1, clean: false, lastSeen: "2026-12-13T04:59:00Z" } }],
        errors: [{ t: "2026-12-13T05:00:03Z", method: "GET", path: "/y", kind: "render", message: "boom" }],
      },
      10,
    );
    expect(list.map((e) => e.src)).toEqual(["health", "request", "outbound", "errors.log"]);
    expect(list[2].text).toContain("dns(ENOTFOUND)");
  });

  it("parseDuration", () => {
    expect(parseDuration("30m", 0)).toBe(1_800_000);
    expect(parseDuration("2d", 0)).toBe(172_800_000);
    expect(parseDuration("abc", 7)).toBe(7);
  });
});
