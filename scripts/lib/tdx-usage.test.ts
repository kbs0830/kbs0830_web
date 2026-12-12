import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { createRecorder, estimatePoints, normalizePath, prune } from "./tdx-usage";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "tdx-usage-"));
afterEach(() => fs.rmSync(path.join(dir, "u.json"), { force: true }));

describe("tdx-usage", () => {
  it("normalizePath 去掉網域、查詢字串與 /api/basic", () => {
    expect(normalizePath("https://tdx.transportdata.tw/api/basic/v2/a/b?x=1&token=zz")).toBe("/v2/a/b");
    expect(normalizePath("v2/a?x")).toBe("/v2/a");
  });
  it("依台灣日期累加、content-length 當後備、跨日分開", () => {
    const file = path.join(dir, "u.json");
    let t = Date.parse("2026-12-13T15:59:00Z"); // 台灣 23:59
    const r = createRecorder({ source: "script:x", file, now: () => t });
    r.record({ path: "/a", status: 200, bytes: 100 });
    r.record({ path: "/a", status: 429, headers: new Headers({ "content-length": "7" }) });
    t += 120_000; // 台灣 12/14
    r.record({ path: "/a", status: 0 });
    expect(r.flush()).toBe(true);
    const j = JSON.parse(fs.readFileSync(file, "utf8"));
    expect(j["2026-12-13"]["script:x /a"]).toEqual({ source: "script:x", path: "/a", calls: 2, bytes: 107, status: { "200": 1, "429": 1 } });
    expect(j["2026-12-14"]["script:x /a"].status).toEqual({ err: 1 });
  });
  it("保留 62 天", () => {
    const all: Record<string, unknown> = {};
    for (let i = 0; i < 70; i++) all[`2026-01-${String(i).padStart(2, "0")}`] = {};
    prune(all);
    expect(Object.keys(all)).toHaveLength(62);
  });
  it("估算點數：低＝動態、高＝靜態", () => {
    const e = estimatePoints(1000, 1024 ** 3);
    expect(e.low).toBeCloseTo(3);
    expect(e.high).toBeCloseTo(4);
  });
});
