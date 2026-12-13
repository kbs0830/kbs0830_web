import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { afterEach, describe, expect, it } from "vitest";
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

const require = createRequire(import.meta.url);
const r = require("./log-rotate.js") as typeof import("./log-rotate.js");

let dir = "";
const mk = () => (dir = fs.mkdtempSync(path.join(os.tmpdir(), "log-rotate-")));
afterEach(() => {
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

describe("rotateIfNeeded", () => {
  it("沒超過不動、檔案不存在回 false", () => {
    mk();
    const f = path.join(dir, "server.log");
    expect(r.rotateIfNeeded(f, 10)).toBe(false);
    fs.writeFileSync(f, "short");
    expect(r.rotateIfNeeded(f, 10)).toBe(false);
    expect(fs.readdirSync(dir)).toEqual(["server.log"]);
  });

  it("輪替 7 次只留 .1～.5，內容依序往後推（最新的在 .1）", () => {
    mk();
    const f = path.join(dir, "server.log");
    for (let i = 1; i <= 7; i++) {
      fs.writeFileSync(f, `gen${i}-xxxxxxxxxxxx`);
      expect(r.rotateIfNeeded(f, 10)).toBe(true);
    }
    expect(fs.readdirSync(dir).toSorted(cmp)).toEqual(["server.log.1", "server.log.2", "server.log.3", "server.log.4", "server.log.5"]);
    expect(fs.readFileSync(`${f}.1`, "utf8")).toMatch(/^gen7/);
    expect(fs.readFileSync(`${f}.5`, "utf8")).toMatch(/^gen3/);
  });
});

describe("cleanStaleTmp", () => {
  it("只刪超過 10 分鐘的 *.<pid>.tmp，新的、其他檔不動", () => {
    mk();
    const now = Date.now();
    const old = (now - 11 * 60_000) / 1000;
    for (const n of ["radar.json.5036.tmp", "radar-track.json.57052.tmp", "fresh.json.1.tmp", "radar.json", "x.tmp"]) fs.writeFileSync(path.join(dir, n), "{}");
    for (const n of ["radar.json.5036.tmp", "radar-track.json.57052.tmp", "radar.json", "x.tmp"]) fs.utimesSync(path.join(dir, n), old, old);
    expect(r.cleanStaleTmp(dir, { now }).toSorted(cmp)).toEqual(["radar-track.json.57052.tmp", "radar.json.5036.tmp"]);
    expect(fs.readdirSync(dir).toSorted(cmp)).toEqual(["fresh.json.1.tmp", "radar.json", "x.tmp"]);
  });
});
