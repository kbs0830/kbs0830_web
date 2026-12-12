import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import { classifyError, installOutboundLog, recordFallback, uninstallOutboundLog, withOutboundContext } from "./outbound-log";

// 真的開一個本機 http server、用真的 fetch 打：驗證 diagnostics_channel 記到的欄位、遮蔽、錯誤分類
let server: http.Server;
let base = "";
let dir = "";
let logger: ReturnType<typeof installOutboundLog>;

beforeAll(async () => {
  server = http.createServer((req, res) => {
    if (req.url?.startsWith("/slow")) return void setTimeout(() => res.end("late"), 2000);
    if (req.url?.startsWith("/fail")) {
      res.statusCode = 503;
      return void res.end("nope");
    }
    if (req.url?.startsWith("/reset")) return void req.socket.destroy();
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ ok: true, pad: "x".repeat(1000) }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "outbound-"));
  logger = installOutboundLog({ dir });
});
afterAll(() => {
  uninstallOutboundLog();
  server.close();
  fs.rmSync(dir, { recursive: true, force: true });
});
beforeEach(async () => {
  await logger.flush();
  for (const f of fs.readdirSync(dir)) fs.rmSync(path.join(dir, f));
});

async function read() {
  await logger.flush();
  const files = fs.readdirSync(dir);
  const text = files.map((f) => fs.readFileSync(path.join(dir, f), "utf8")).join("");
  return { text, lines: text.split("\n").filter(Boolean).map((l) => JSON.parse(l) as Record<string, unknown>) };
}

describe("outbound-log", () => {
  it("成功的請求：主機、路徑（沒有查詢字串）、狀態、耗時、bytes；標頭裡的金鑰不進 log", async () => {
    process.env.TEST_OUTBOUND_TOKEN = "envSecretValue-987654";
    const res = await fetch(`${base}/v2/data?api_key=QUERYSECRET&q=1`, { headers: { authorization: "Bearer HEADERSECRET", cookie: "s=COOKIESECRET" } });
    await res.text();
    const { text, lines } = await read();
    for (const bad of ["QUERYSECRET", "HEADERSECRET", "COOKIESECRET", "api_key"]) expect(text).not.toContain(bad);
    expect(lines).toHaveLength(1);
    expect(lines[0]).toMatchObject({ host: expect.stringMatching(/^127\.0\.0\.1:\d+$/), path: "/v2/data", m: "GET", st: 200 });
    expect(lines[0].bytes).toBeGreaterThan(1000);
    expect(typeof lines[0].ms).toBe("number");
    expect(typeof lines[0].ttfb).toBe("number");
    expect(lines[0].err).toBeUndefined();
    delete process.env.TEST_OUTBOUND_TOKEN;
  });

  it("路徑裡出現環境變數的機密值也遮掉", async () => {
    process.env.TEST_OUTBOUND_KEY = "pathSecretValue-123";
    await (await fetch(`${base}/x/pathSecretValue-123/y`)).text();
    const { text, lines } = await read();
    expect(text).not.toContain("pathSecretValue-123");
    expect(lines[0].path).toBe("/x/***/y");
    delete process.env.TEST_OUTBOUND_KEY;
  });

  it("HTTP 5xx 記 err:http5xx；live-cache key 與重試次數由 context 帶進來", async () => {
    await withOutboundContext({ key: "weather:ski" }, () => withOutboundContext({ try: 2 }, async () => (await fetch(`${base}/fail`)).text()));
    const { lines } = await read();
    expect(lines[0]).toMatchObject({ path: "/fail", st: 503, err: "http5xx", key: "weather:ski", try: 2 });
  });

  it("逾時：err:timeout、st 0", async () => {
    await expect(fetch(`${base}/slow`, { signal: AbortSignal.timeout(100) })).rejects.toThrow();
    const { lines } = await read();
    expect(lines[0]).toMatchObject({ path: "/slow", st: 0, err: "timeout" });
  });

  it("連線被拒：err:refused、code ECONNREFUSED", async () => {
    const tmp = http.createServer();
    await new Promise<void>((r) => tmp.listen(0, "127.0.0.1", r));
    const port = (tmp.address() as AddressInfo).port;
    await new Promise((r) => tmp.close(r));
    await expect(fetch(`http://127.0.0.1:${port}/gone`)).rejects.toThrow();
    const { lines } = await read();
    expect(lines[0]).toMatchObject({ path: "/gone", err: "refused", code: "ECONNREFUSED" });
  });

  it("對方中途斷線：err:reset", async () => {
    await expect(fetch(`${base}/reset`)).rejects.toThrow();
    const { lines } = await read();
    expect(lines[0]).toMatchObject({ path: "/reset", err: "reset" });
  });

  it("recordFallback：快取退回舊資料記一行（訊息遮蔽過）", async () => {
    recordFallback("jpy:bot", true, new Error("403 https://rate.bot.com.tw/xrt?token=abcdefgh123"));
    const { text, lines } = await read();
    expect(lines[0]).toMatchObject({ ev: "fallback", key: "jpy:bot", stale: true });
    expect(text).not.toContain("abcdefgh123");
  });

  it("classifyError", () => {
    expect(classifyError(Object.assign(new Error("x"), { name: "TimeoutError" }))).toEqual({ err: "timeout" });
    expect(classifyError({ name: "TypeError", cause: { code: "ENOTFOUND" } })).toEqual({ err: "dns", code: "ENOTFOUND" });
    expect(classifyError({ code: "CERT_HAS_EXPIRED" })).toEqual({ err: "tls", code: "CERT_HAS_EXPIRED" });
    expect(classifyError({ code: "UND_ERR_CONNECT_TIMEOUT" })).toEqual({ err: "connect-timeout", code: "UND_ERR_CONNECT_TIMEOUT" });
    expect(classifyError(new Error("?"))).toEqual({ err: "network" });
  });
});
