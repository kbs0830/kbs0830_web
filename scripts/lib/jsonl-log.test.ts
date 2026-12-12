import { afterEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createJsonlLog, pruneDir } from "./jsonl-log.js";
import { createRequestLog, routeOf } from "./request-log.js";

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "jsonl-log-"));
const dirs: string[] = [];
const mk = () => {
  const d = tmp();
  dirs.push(d);
  return d;
};
afterEach(() => {
  for (const d of dirs.splice(0)) fs.rmSync(d, { recursive: true, force: true });
});
const lines = (file: string) =>
  fs
    .readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>);

describe("jsonl-log", () => {
  it("批次寫：write 不碰磁碟，flush 一次寫完、台灣日期檔名", async () => {
    const dir = mk();
    const t = Date.parse("2026-12-13T17:00:00Z"); // 台灣 12/14 01:00
    const log = createJsonlLog({ dir, now: () => t, flushMs: 60_000 });
    for (let i = 0; i < 100; i++) log.write({ i });
    expect(fs.readdirSync(dir)).toEqual([]);
    await log.flush();
    expect(fs.readdirSync(dir)).toEqual(["2026-12-14.jsonl"]);
    const got = lines(path.join(dir, "2026-12-14.jsonl"));
    expect(got).toHaveLength(100);
    expect(got[0]).toEqual({ t: "2026-12-13T17:00:00.000Z", i: 0 });
    expect(log.stats()).toMatchObject({ written: 100, dropped: 0, writeErrors: 0, queued: 0 });
  });

  it("換日就換檔", async () => {
    const dir = mk();
    let t = Date.parse("2026-12-13T15:59:00Z"); // 台灣 12/13 23:59
    const log = createJsonlLog({ dir, now: () => t });
    log.write({ a: 1 });
    t += 2 * 60_000; // 台灣 12/14 00:01
    log.write({ a: 2 });
    await log.flush();
    expect(fs.readdirSync(dir).sort()).toEqual(["2026-12-13.jsonl", "2026-12-14.jsonl"]);
  });

  it("寫失敗（資料夾其實是檔案）不丟例外、只計數", async () => {
    const base = mk();
    const notDir = path.join(base, "file");
    fs.writeFileSync(notDir, "x");
    const log = createJsonlLog({ dir: notDir });
    expect(() => log.write({ a: 1 })).not.toThrow();
    await expect(log.flush()).resolves.toBeUndefined();
    expect(log.stats().writeErrors).toBe(1);
    expect(() => log.flushSync()).not.toThrow();
  });

  it("循環參照的物件丟掉那行，不丟例外", () => {
    const log = createJsonlLog({ dir: mk() });
    const o: Record<string, unknown> = {};
    o.self = o;
    expect(() => log.write(o)).not.toThrow();
    expect(log.stats().dropped).toBe(1);
  });

  it("佇列上限、單檔上限：超過的丟棄並計數", async () => {
    const dir = mk();
    const log = createJsonlLog({ dir, maxQueue: 10, maxDayBytes: 200 });
    for (let i = 0; i < 15; i++) log.write({ i });
    expect(log.stats()).toMatchObject({ queued: 10, dropped: 5 });
    await log.flush();
    const size = fs.statSync(path.join(dir, fs.readdirSync(dir)[0])).size;
    expect(size).toBeLessThanOrEqual(200);
    expect(log.stats().dropped).toBeGreaterThan(5);
  });

  it("flushSync（程序結束時）同步寫完", () => {
    const dir = mk();
    const log = createJsonlLog({ dir });
    log.write({ bye: true });
    log.flushSync();
    expect(lines(path.join(dir, fs.readdirSync(dir)[0]))[0]).toMatchObject({ bye: true });
  });

  it("輪替：刪掉超過保留天數的、總量超過上限從最舊的刪，今天的不刪", () => {
    const dir = mk();
    const now = Date.parse("2026-12-20T04:00:00Z");
    for (const d of ["2026-12-01", "2026-12-06", "2026-12-07", "2026-12-18", "2026-12-19", "2026-12-20"]) fs.writeFileSync(path.join(dir, `${d}.jsonl`), "x".repeat(100));
    fs.writeFileSync(path.join(dir, ".state.json"), "{}"); // 不是 log 的檔不動
    const removed = pruneDir(dir, { keepDays: 14, maxTotalBytes: 250, now });
    // 14 天：12/07 起保留 → 12/01、12/06 刪；剩 4 檔 400 bytes > 250 → 再刪最舊的 12/07、12/18
    expect(removed).toEqual(["2026-12-01.jsonl", "2026-12-06.jsonl", "2026-12-07.jsonl", "2026-12-18.jsonl"]);
    expect(fs.readdirSync(dir).sort()).toEqual([".state.json", "2026-12-19.jsonl", "2026-12-20.jsonl"]);
    // 只剩今天也超過上限：今天的不刪
    expect(pruneDir(dir, { keepDays: 14, maxTotalBytes: 10, now })).toEqual(["2026-12-19.jsonl"]);
    expect(fs.existsSync(path.join(dir, "2026-12-20.jsonl"))).toBe(true);
  });
});

describe("request-log", () => {
  const req = (url: string, extra: Record<string, string> = {}) => ({
    method: "GET",
    url,
    headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0) Chrome/131", cookie: "admin=SECRETCOOKIE", authorization: "Bearer SECRETAUTH", "cf-connecting-ip": "203.0.113.9", ...extra },
    socket: { remoteAddress: "127.0.0.1" },
  });

  it("5xx 與慢請求逐筆記、其餘只進每分鐘彙總；不記 IP、Cookie、Authorization、查詢字串", async () => {
    const dir = mk();
    const r = createRequestLog({ logsDir: dir, intervalMs: 3_600_000 });
    r.record(req("/tools/x?q=secret-query"), { statusCode: 200 }, 30);
    r.record(req("/api/boom?token=abc"), { statusCode: 500 }, 12);
    r.record(req("/blog/12345/slow"), { statusCode: 200 }, 2500);
    r.record(req("/", { "user-agent": "curl/8" }), { statusCode: 404 }, 3);
    r.flushMinute();
    await r.logger.flush();
    r.stop();
    const file = path.join(dir, "requests", fs.readdirSync(path.join(dir, "requests"))[0]);
    const text = fs.readFileSync(file, "utf8");
    for (const bad of ["203.0.113.9", "SECRETCOOKIE", "SECRETAUTH", "secret-query", "token=abc"]) expect(text).not.toContain(bad);
    const got = lines(file);
    expect(got.filter((o) => o.ev === "req").map((o) => [o.route, o.st, o.slow ?? false])).toEqual([
      ["/api/boom", 500, false],
      ["/blog/:id/slow", 200, true],
    ]);
    expect(got.find((o) => o.ev === "req")).toMatchObject({ bot: false, cf: true, vid: expect.stringMatching(/^[0-9a-f]{10}$/) });
    expect(got.find((o) => o.ev === "min")).toMatchObject({ n: 4, s2: 2, s4: 1, s5: 1, slow: 1, bot: 1, max: 2500 });
  });

  it("routeOf：數字、uuid、長 hex 段換 :id，靜態檔收成一個", () => {
    expect(routeOf("/blog/abc?x=1")).toBe("/blog/abc");
    expect(routeOf("/api/v1/items/42")).toBe("/api/v1/items/:id");
    expect(routeOf("/x/0123456789abcdef0123")).toBe("/x/:id");
    expect(routeOf("/_next/static/chunks/abc.js")).toBe("/_next/static/*");
  });
});
