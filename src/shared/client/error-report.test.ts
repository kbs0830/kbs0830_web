import { describe, expect, it } from "vitest";
import { createReporter, parseSentryDsn, parseStack, scrubText, scrubUrl, shouldReport, toEnvelope, toEvent, type ErrorInput } from "./error-report";

// 假的 DSN（格式跟真的一樣，數字是亂打的）；真的那份只在正式站 .env.local，測試不讀
const DSN = "https://0123456789abcdef0123456789abcdef@o4500000000000001.ingest.de.sentry.io/4500000000000002";
const ORIGIN = "https://kbs0830.com";
const ctx = { origin: ORIGIN, pathname: "/tools/jpy", userAgent: "UA", release: "abc123", now: 1_765_000_000_000, eventId: "e".repeat(32) };

describe("parseSentryDsn", () => {
  it("只取公開的部分組送件網址、CSP 來源", () => {
    expect(parseSentryDsn(DSN)).toEqual({
      envelopeUrl: "https://o4500000000000001.ingest.de.sentry.io/api/4500000000000002/envelope/?sentry_key=0123456789abcdef0123456789abcdef&sentry_version=7",
      origin: "https://o4500000000000001.ingest.de.sentry.io",
    });
  });
  it("有路徑前綴的（自架）照樣接得起來", () => {
    expect(parseSentryDsn("https://key@sentry.example.com/prefix/42")?.envelopeUrl).toBe("https://sentry.example.com/prefix/api/42/envelope/?sentry_key=key&sentry_version=7");
  });
  it("沒設、格式不對、不是 https、沒有公鑰、專案不是數字 → null（不回報）", () => {
    for (const bad of [undefined, "", "  ", "not a url", "http://k@o1.ingest.sentry.io/1", "https://o1.ingest.sentry.io/1", "https://k@o1.ingest.sentry.io/abc"]) {
      expect(parseSentryDsn(bad)).toBeNull();
    }
  });
});

describe("網址與訊息的去識別化", () => {
  it("scrubUrl 去掉 ? 與 # 後面", () => {
    expect(scrubUrl("https://kbs0830.com/_next/static/chunks/a.js?dpl=1#x")).toBe("https://kbs0830.com/_next/static/chunks/a.js");
    expect(scrubUrl("https://kbs0830.com/a#b")).toBe("https://kbs0830.com/a");
  });
  it("scrubText：訊息裡的網址查詢字串、email 都拿掉，太長截斷", () => {
    expect(scrubText("Failed to fetch https://kbs0830.com/api/x?token=secret&a=1 from a@b.com")).toBe("Failed to fetch https://kbs0830.com/api/x from [email]");
    expect(scrubText("x".repeat(900))).toHaveLength(500);
  });
});

describe("parseStack", () => {
  it("V8（Chrome）：舊的在前，檔名去查詢字串，同網域標 in_app", () => {
    const stack = [
      "TypeError: x is not a function",
      "    at onClick (https://kbs0830.com/_next/static/chunks/a.js?v=1:10:20)",
      "    at async load (https://kbs0830.com/_next/static/chunks/b.js:3:4)",
      "    at https://other.example/lib.js:1:2",
      "    at <anonymous>",
    ].join("\n");
    expect(parseStack(stack, ORIGIN)).toEqual([
      { filename: "https://other.example/lib.js", function: "?", lineno: 1, colno: 2, in_app: false },
      { filename: "https://kbs0830.com/_next/static/chunks/b.js", function: "load", lineno: 3, colno: 4, in_app: true },
      { filename: "https://kbs0830.com/_next/static/chunks/a.js", function: "onClick", lineno: 10, colno: 20, in_app: true },
    ]);
  });
  it("Firefox／Safari：fn@url:行:欄", () => {
    const stack = "onClick@https://kbs0830.com/_next/static/chunks/a.js:10:20\n@https://kbs0830.com/_next/static/chunks/b.js:3:4\n";
    expect(parseStack(stack, ORIGIN)).toEqual([
      { filename: "https://kbs0830.com/_next/static/chunks/b.js", function: "?", lineno: 3, colno: 4, in_app: true },
      { filename: "https://kbs0830.com/_next/static/chunks/a.js", function: "onClick", lineno: 10, colno: 20, in_app: true },
    ]);
  });
  it("最多 30 層", () => {
    const stack = Array.from({ length: 50 }, (_, i) => `    at f${i} (https://kbs0830.com/a.js:${i + 1}:1)`).join("\n");
    const frames = parseStack(stack, ORIGIN);
    expect(frames).toHaveLength(30);
    expect(frames.at(-1)?.function).toBe("f0"); // 最近的呼叫在最後
  });
});

describe("toEvent：要送什麼、什麼不送", () => {
  const err = (message: string, stack: string, name = "TypeError") => Object.assign(new Error(message), { name, stack });
  const chromeStack = "TypeError: boom\n    at f (https://kbs0830.com/_next/static/chunks/a.js:1:2)";

  it("Error 物件：類型、訊息、frames、頁面網址只有路徑、沒有 user／cookie", () => {
    const ev = toEvent({ error: err("boom", chromeStack), mechanism: "onerror" }, ctx);
    expect(ev).toMatchObject({
      event_id: ctx.eventId,
      timestamp: ctx.now / 1000,
      platform: "javascript",
      level: "error",
      release: "abc123",
      environment: "production",
      request: { url: "https://kbs0830.com/tools/jpy", headers: { "User-Agent": "UA" } },
      tags: { path: "/tools/jpy" },
      exception: { values: [{ type: "TypeError", value: "boom", mechanism: { type: "onerror", handled: false } }] },
    });
    expect(ev?.exception.values[0].stacktrace?.frames).toHaveLength(1);
    expect(JSON.stringify(ev)).not.toMatch(/"user"|cookie|ip_address|breadcrumbs/i);
  });
  it("unhandledrejection 丟的不是 Error：類型 UnhandledRejection、值轉字串", () => {
    expect(toEvent({ error: { code: 1 }, mechanism: "onunhandledrejection" }, ctx)?.exception.values[0]).toMatchObject({ type: "UnhandledRejection", value: '{"code":1}' });
    expect(toEvent({ error: "nope", mechanism: "onunhandledrejection" }, ctx)?.exception.values[0].value).toBe("nope");
  });
  it("沒有 error 物件：從 ErrorEvent.message 拆類型，用 filename 當唯一一層", () => {
    const ev = toEvent({ message: "Uncaught SyntaxError: Unexpected token", filename: "https://kbs0830.com/x.js?q=1", lineno: 5, colno: 6, mechanism: "onerror" }, ctx);
    expect(ev?.exception.values[0]).toMatchObject({ type: "SyntaxError", value: "Unexpected token", stacktrace: { frames: [{ filename: "https://kbs0830.com/x.js", lineno: 5, colno: 6, in_app: true }] } });
  });
  it("error boundary：handled、帶 digest", () => {
    const ev = toEvent({ error: err("render", chromeStack, "Error"), mechanism: "boundary", digest: "123" }, ctx);
    expect(ev?.tags).toEqual({ path: "/tools/jpy", digest: "123" });
    expect(ev?.exception.values[0].mechanism).toEqual({ type: "boundary", handled: true });
  });
  it("忽略：Script error.（沒有 stack）、ResizeObserver loop、瀏覽器外掛、什麼都沒有的", () => {
    const ignored: ErrorInput[] = [
      { message: "Script error.", mechanism: "onerror" },
      { message: "ResizeObserver loop completed with undelivered notifications.", mechanism: "onerror" },
      { error: err("x", "Error: x\n    at f (chrome-extension://abc/content.js:1:1)"), mechanism: "onerror" },
      { error: err("x", "f@moz-extension://abc/content.js:1:1"), mechanism: "onerror" },
      { error: err("x", "f@safari-web-extension://abc/content.js:1:1"), mechanism: "onerror" },
      { message: "x", filename: "safari-extension://abc/c.js", mechanism: "onerror" },
      { mechanism: "onunhandledrejection" },
    ];
    for (const input of ignored) expect(toEvent(input, ctx), JSON.stringify(input)).toBeNull();
  });
});

describe("toEnvelope", () => {
  it("三行 JSON：envelope header（event_id、sent_at）、item header、event", () => {
    const ev = toEvent({ error: new Error("boom"), mechanism: "onerror" }, ctx)!;
    const lines = toEnvelope(ev, "2026-12-12T00:00:00.000Z").split("\n");
    expect(lines).toHaveLength(4); // 最後一個是結尾換行後的空字串
    expect(JSON.parse(lines[0])).toEqual({ event_id: ctx.eventId, sent_at: "2026-12-12T00:00:00.000Z" });
    expect(JSON.parse(lines[1])).toEqual({ type: "event" });
    expect(JSON.parse(lines[2]).exception.values[0].value).toBe("boom");
    expect(lines[3]).toBe("");
  });
});

describe("createReporter：去重與上限", () => {
  const make = (max?: number) => {
    const sent: { url: string; body: string }[] = [];
    let n = 0;
    const capture = createReporter({
      envelopeUrl: "https://ingest.example/api/1/envelope/",
      send: (url, body) => sent.push({ url, body }),
      ctx: () => ({ origin: ORIGIN, pathname: "/", userAgent: "UA", release: "" }),
      now: () => ctx.now,
      eventId: () => String(++n).padStart(32, "0"),
      max,
    });
    return { sent, capture };
  };

  it("同樣的錯只送一次", () => {
    const { sent, capture } = make();
    const e = () => ({ error: Object.assign(new Error("same"), { stack: "Error: same\n    at f (https://kbs0830.com/a.js:1:2)" }), mechanism: "onerror" as const });
    expect(capture(e())).toBe(true);
    expect(capture(e())).toBe(false);
    expect(sent).toHaveLength(1);
    expect(sent[0].url).toBe("https://ingest.example/api/1/envelope/");
    expect(JSON.parse(sent[0].body.split("\n")[2]).release).toBeUndefined(); // 沒有 release 就不帶
  });
  it("同一次載入最多 5 筆，被忽略的不佔名額", () => {
    const { sent, capture } = make();
    capture({ message: "Script error.", mechanism: "onerror" });
    for (let i = 0; i < 8; i++) capture({ error: new Error(`e${i}`), mechanism: "onerror" });
    expect(sent).toHaveLength(5);
    expect(sent.map((s) => JSON.parse(s.body.split("\n")[2]).exception.values[0].value)).toEqual(["e0", "e1", "e2", "e3", "e4"]);
  });
});

describe("shouldReport：只有正式網域", () => {
  it.each([
    [{ protocol: "https:", hostname: "kbs0830.com" }, true],
    [{ protocol: "https:", hostname: "www.kbs0830.com" }, true],
    [{ protocol: "http:", hostname: "kbs0830.com" }, false],
    [{ protocol: "http:", hostname: "localhost" }, false],
    [{ protocol: "http:", hostname: "127.0.0.1" }, false],
    [{ protocol: "https:", hostname: "kbs0830.com.evil.example" }, false],
    [{ protocol: "https:", hostname: "staging.kbs0830.com" }, false],
  ])("%o → %s", (loc, want) => {
    expect(shouldReport(loc)).toBe(want);
  });
});
