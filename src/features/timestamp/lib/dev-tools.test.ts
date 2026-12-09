import { describe, expect, it } from "vitest";
import { describeCron, nextRuns, parseCron } from "@/features/timestamp/lib/cron";
import { base64Decode, base64Encode, decodeJwt, urlDecode, urlEncode } from "@/features/timestamp/lib/encode";
import { SAMPLE_CONFIG, checkTunnelConfig, parseTunnelConfig } from "@/features/csp/lib/tunnel-config";

// 2026-11-30 新增的三個寫程式用小工具：Cron 解讀、Base64／URL／JWT、Cloudflare Tunnel 設定檢查

const TAIPEI = 480;
const at = (iso: string) => Date.parse(iso);
const fmt = (ms: number, off = TAIPEI) => new Date(ms + off * 60000).toISOString().slice(0, 16).replace("T", " ");

describe("cron 解析", () => {
  it("基本欄位、步進、範圍、清單", () => {
    const s = parseCron("*/15 9-17 1,15 * 1-5");
    expect(s.minutes).toEqual([0, 15, 30, 45]);
    expect(s.hours).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(s.dom).toEqual([1, 15]);
    expect(s.dow).toEqual([1, 2, 3, 4, 5]);
  });
  it("英文縮寫、週日 7 = 0、5/10 = 從 5 開始每 10", () => {
    expect(parseCron("0 0 * JAN,mar MON-WED").months).toEqual([1, 3]);
    expect(parseCron("0 0 * * 7").dow).toEqual([0]);
    expect(parseCron("5/20 * * * *").minutes).toEqual([5, 25, 45]);
  });
  it("巨集", () => {
    expect(parseCron("@daily").hours).toEqual([0]);
    expect(parseCron("@hourly").minutes).toEqual([0]);
    expect(() => parseCron("@reboot")).toThrow(/不支援/);
  });
  it("壞輸入有中文錯誤訊息", () => {
    expect(() => parseCron("")).toThrow(/請輸入/);
    expect(() => parseCron("* * * *")).toThrow(/5 個欄位/);
    expect(() => parseCron("60 * * * *")).toThrow(/分鐘.*超出範圍/);
    expect(() => parseCron("* 25 * * *")).toThrow(/小時/);
    expect(() => parseCron("* * 0 * *")).toThrow(/日/);
    expect(() => parseCron("5-1 * * * *")).toThrow(/前面比後面大/);
    expect(() => parseCron("*/0 * * * *")).toThrow(/步進/);
    expect(() => parseCron("abc * * * *")).toThrow(/分鐘/);
  });
});

describe("cron 下次執行時間", () => {
  it("每天 02:30（台北）：從 11/30 10:00 起，下一次是 12/1 02:30", () => {
    const r = nextRuns(parseCron("30 2 * * *"), at("2026-11-30T02:00:00Z"), TAIPEI, 3);
    expect(r.map((x) => fmt(x))).toEqual(["2026-12-01 02:30", "2026-12-02 02:30", "2026-12-03 02:30"]);
  });
  it("當下這一分鐘不算，要下一分鐘起", () => {
    const now = at("2026-11-30T00:00:00Z"); // 台北 08:00
    expect(nextRuns(parseCron("0 8 * * *"), now, TAIPEI, 1).map((x) => fmt(x))).toEqual(["2026-12-01 08:00"]);
    expect(nextRuns(parseCron("* * * * *"), now, TAIPEI, 1).map((x) => fmt(x))).toEqual(["2026-11-30 08:01"]);
  });
  it("平日 9 點：2026-11-28（週六）起算 → 週一 11/30、週二 12/1", () => {
    const r = nextRuns(parseCron("0 9 * * 1-5"), at("2026-11-28T00:00:00Z"), TAIPEI, 2);
    expect(r.map((x) => fmt(x))).toEqual(["2026-11-30 09:00", "2026-12-01 09:00"]);
  });
  it("2/30 永遠不會發生；2/29 只有閏年", () => {
    expect(nextRuns(parseCron("0 0 30 2 *"), at("2026-01-01T00:00:00Z"), 0, 1)).toEqual([]);
    expect(nextRuns(parseCron("0 0 29 2 *"), at("2026-01-01T00:00:00Z"), 0, 1).map((x) => fmt(x, 0))).toEqual(["2028-02-29 00:00"]);
  });
  it("日跟週都有限制：任一符合（Vixie cron）", () => {
    // 每月 1 號，或每週一
    const r = nextRuns(parseCron("0 0 1 * 1"), at("2026-11-30T12:00:00Z"), 0, 3).map((x) => fmt(x, 0));
    expect(r).toEqual(["2026-12-01 00:00", "2026-12-07 00:00", "2026-12-14 00:00"]);
  });
  it("時區：東京比台北快 1 小時", () => {
    // 23:59Z ＝ 東京 08:59，下一分鐘起算 → 東京 09:00 ＝ 台北 08:00
    const r = nextRuns(parseCron("0 9 * * *"), at("2026-11-29T23:59:00Z"), 540, 1);
    expect(fmt(r[0], 540)).toBe("2026-11-30 09:00");
    expect(fmt(r[0], 480)).toBe("2026-11-30 08:00");
    expect(r[0]).toBe(at("2026-11-30T00:00:00Z"));
  });
});

describe("cron 白話", () => {
  const d = (e: string) => describeCron(parseCron(e));
  it("常見寫法", () => {
    expect(d("* * * * *")).toBe("每分鐘");
    expect(d("*/5 * * * *")).toBe("每 5 分鐘");
    expect(d("0 * * * *")).toBe("每小時的第 0 分");
    expect(d("30 2 * * *")).toBe("每天 02:30");
    expect(d("0 9 * * 1-5")).toBe("週一至五 09:00");
    expect(d("0 0 1 * *")).toBe("每月 1 日 00:00");
    expect(d("0 0 1 1 *")).toBe("1 月 1 日 00:00");
    expect(d("0 */2 * * *")).toBe("每 2 小時（第 0 分）");
    expect(d("0 8,12,18 * * *")).toBe("每天 08:00、12:00、18:00");
    expect(d("@weekly")).toBe("週日 00:00");
  });
  it("日跟週都有限制時說明是「或」", () => {
    expect(d("0 0 1 * 1")).toContain("或");
  });
});

// 原生 toBase64／fromBase64（Node 26、新瀏覽器）跟舊的 btoa／atob（舊 Safari）兩條路都要對（2026-11-30）
describe.each([true, false])("encode（原生 base64：%s）", (native) => {
  it("Base64 中文（UTF-8）來回", () => {
    expect(base64Encode("你好", false, native)).toBe("5L2g5aW9");
    expect(base64Decode("5L2g5aW9", native)).toEqual({ ok: true, text: "你好" });
    expect(base64Encode("hello world", false, native)).toBe("aGVsbG8gd29ybGQ=");
  });
  it("URL-safe：沒有 + / =，解的時候有沒有補 = 都行", () => {
    const s = base64Encode("???>>>", true, native);
    expect(s).toBe("Pz8_Pj4-");
    expect(base64Encode("hi", true, native)).toBe("aGk");
    expect(base64Decode("Pz8_Pj4-", native)).toEqual({ ok: true, text: "???>>>" });
    expect(base64Decode("aGVsbG8", native)).toEqual({ ok: true, text: "hello" });
    expect(base64Decode("aGVsbG8=", native)).toEqual({ ok: true, text: "hello" });
  });
  it("壞的 Base64", () => {
    expect(base64Decode("", native)).toMatchObject({ ok: false });
    expect(base64Decode("hello!", native)).toMatchObject({ ok: false });
    expect(base64Decode("a", native)).toMatchObject({ ok: false });
    expect(base64Decode("/w==", native)).toMatchObject({ ok: false, error: expect.stringContaining("UTF-8") });
  });
  it("大的輸入（1 MB）兩條路結果一樣", () => {
    const text = "中文 Base64 ✓ ".repeat(70_000);
    const b64 = base64Encode(text, false, native);
    expect(b64).toBe(base64Encode(text, false, !native));
    expect(base64Decode(b64, native)).toEqual({ ok: true, text });
  });
});

describe("encode", () => {
  it("URL 編解碼", () => {
    expect(urlEncode("台灣 & 日本")).toBe("%E5%8F%B0%E7%81%A3%20%26%20%E6%97%A5%E6%9C%AC");
    expect(urlDecode("%E5%8F%B0%E7%81%A3+%26")).toEqual({ ok: true, text: "台灣 &" });
    expect(urlDecode("%E4%B8")).toMatchObject({ ok: false });
  });
});

describe("JWT", () => {
  const seg = (o: unknown) => base64Encode(JSON.stringify(o), true);
  const token = (payload: unknown) => `${seg({ alg: "HS256", typ: "JWT" })}.${seg(payload)}.c2ln`;
  const now = at("2026-11-30T00:00:00Z");
  it("解開 header／payload，exp 轉時間", () => {
    const r = decodeJwt(token({ sub: "u1", iat: 1700000000, exp: 1700003600 }), now);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.info.header).toEqual({ alg: "HS256", typ: "JWT" });
    expect(r.info.payload).toMatchObject({ sub: "u1" });
    expect(r.info.times.find((t) => t.claim === "exp")?.iso).toBe("2023-11-14T23:13:20.000Z");
    expect(r.info.status).toBe("expired");
    expect(r.info.hasSignature).toBe(true);
  });
  it("還沒到期／還沒生效／沒有 exp", () => {
    const f = (p: unknown) => {
      const r = decodeJwt(token(p), now);
      return r.ok ? r.info.status : "bad";
    };
    expect(f({ exp: now / 1000 + 60 })).toBe("valid");
    expect(f({ nbf: now / 1000 + 60, exp: now / 1000 + 120 })).toBe("not-yet");
    expect(f({ sub: "x" })).toBe("no-exp");
  });
  it("Bearer 前綴、壞格式", () => {
    expect(decodeJwt(`Bearer ${token({ a: 1 })}`, now).ok).toBe(true);
    expect(decodeJwt("abc", now)).toMatchObject({ ok: false });
    expect(decodeJwt("e30.e30.", now)).toMatchObject({ ok: true });
    expect(decodeJwt("###.###.x", now)).toMatchObject({ ok: false });
    expect(decodeJwt(`${base64Encode("not json", true)}.e30.x`, now)).toMatchObject({ ok: false, error: expect.stringContaining("JSON") });
  });
});

describe("tunnel config", () => {
  const issues = (t: string) => checkTunnelConfig(parseTunnelConfig(t));
  const levels = (t: string) => issues(t).map((i) => i.level);
  it("範例設定解析得出 3 條規則，沒有錯誤", () => {
    const p = parseTunnelConfig(SAMPLE_CONFIG);
    expect(p.rules.map((r) => r.hostname ?? "(catch-all)")).toEqual(["*.example.com", "blog.example.com", "(catch-all)"]);
    expect(p.top.tunnel).toBe("6ff42ae2-765d-4adf-8112-31c55c1551ef");
    expect(levels(SAMPLE_CONFIG)).not.toContain("error");
  });
  it("萬用字元放在具體網域前面 → 提醒（不是錯誤）", () => {
    const w = issues(SAMPLE_CONFIG).filter((i) => i.level === "warn");
    expect(w).toHaveLength(1);
    expect(w[0].text).toContain("blog.example.com");
    expect(w[0].text).toContain("ingress rule");
  });
  it("缺 catch-all：最後一條有 hostname → 錯誤", () => {
    const t = "ingress:\n  - hostname: a.example.com\n    service: http://localhost:3000\n";
    expect(issues(t).some((i) => i.level === "error" && i.text.includes("catch-all"))).toBe(true);
  });
  it("catch-all 不在最後 → 錯誤", () => {
    const t = "ingress:\n  - service: http_status:404\n  - hostname: a.example.com\n    service: http://localhost:3000\n";
    expect(issues(t).filter((i) => i.level === "error").length).toBeGreaterThanOrEqual(2);
  });
  it("沒有 service、hostname 寫成網址、萬用字元在中間、壞的 http_status", () => {
    const t = [
      "ingress:",
      "  - hostname: https://a.example.com",
      "    service: http://localhost:1",
      "  - hostname: test.*.example.com",
      "    service: http://localhost:2",
      "  - hostname: b.example.com",
      "  - service: http_status:40",
    ].join("\n");
    const texts = issues(t).filter((i) => i.level === "error").map((i) => i.text);
    expect(texts.some((x) => x.includes("只能寫網域"))).toBe(true);
    expect(texts.some((x) => x.includes("不支援寫在中間"))).toBe(true);
    expect(texts.some((x) => x.includes("沒有 service"))).toBe(true);
    expect(texts.some((x) => x.includes("3 位數"))).toBe(true);
  });
  it("ingress 空的／沒有 ingress（遠端管理）", () => {
    expect(levels("tunnel: abc\ningress:\n")).toContain("error");
    const remote = issues("tunnel: abc\n");
    expect(remote.some((i) => i.level === "info" && i.text.includes("遠端管理"))).toBe(true);
    expect(remote.some((i) => i.level === "error")).toBe(false);
  });
  it("warp-routing、重複規則、沒有協定的 service", () => {
    const t = "warp-routing:\n  enabled: true\ningress:\n  - hostname: a.example.com\n    service: localhost:3000\n  - hostname: a.example.com\n    service: http://localhost:3000\n  - service: http_status:404\n";
    const r = issues(t);
    expect(r.some((i) => i.level === "warn" && i.text.includes("warp-routing"))).toBe(true);
    expect(r.some((i) => i.level === "warn" && i.text.includes("一樣"))).toBe(true);
    expect(r.some((i) => i.level === "info" && i.text.includes("沒有協定"))).toBe(true);
  });
  it("註解、引號、CRLF 不影響", () => {
    const t = "# my tunnel\r\ningress:\r\n  - hostname: 'a.example.com' # main\r\n    service: \"http://localhost:3000\"\r\n  - service: http_status:404\r\n";
    const p = parseTunnelConfig(t);
    expect(p.rules[0]).toMatchObject({ hostname: "a.example.com", service: "http://localhost:3000" });
    expect(levels(t)).not.toContain("error");
  });
  it("originRequest 底下的設定不會被當成規則欄位", () => {
    const t = "ingress:\n  - hostname: a.example.com\n    service: http://localhost:3000\n    originRequest:\n      connectTimeout: 10s\n  - service: http_status:404\n";
    expect(parseTunnelConfig(t).rules).toHaveLength(2);
  });
});
