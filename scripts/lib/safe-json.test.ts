import { afterAll, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readJsonForUpdate, writeJsonAtomic } from "./safe-json.js";
import { recordNotFound } from "./not-found.js";
import { recordRawHit } from "./raw-traffic.js";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kbs-safejson-"));
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
const logDir = path.join(dir, "logs");
const corruptCopies = (f: string) => fs.readdirSync(path.dirname(f)).filter((n) => n.startsWith(`${path.basename(f)}.corrupt-`));

describe("readJsonForUpdate", () => {
  it("不存在 → missing（正常，從零開始）", () => {
    expect(readJsonForUpdate(path.join(dir, "none.json"), { logDir })).toEqual({ state: "missing" });
  });
  it("正常檔 → ok，不動檔案", () => {
    const f = path.join(dir, "ok.json");
    expect(writeJsonAtomic(f, { a: 1 })).toBe(true);
    expect(readJsonForUpdate(f, { logDir })).toEqual({ state: "ok", value: { a: 1 } });
    expect(corruptCopies(f)).toEqual([]);
    expect(fs.readdirSync(dir).filter((n) => n.endsWith(".tmp"))).toEqual([]);
  });
  it("壞檔 → corrupt、改名保留、記 errors.log", () => {
    const f = path.join(dir, "bad.json");
    fs.writeFileSync(f, '{"a":1,"b":');
    const r = readJsonForUpdate(f, { logDir });
    expect(r.state).toBe("corrupt");
    expect(fs.existsSync(f)).toBe(false);
    const [kept] = corruptCopies(f);
    expect(fs.readFileSync(path.join(dir, kept), "utf8")).toBe('{"a":1,"b":');
    const line = fs.readFileSync(path.join(logDir, "errors.log"), "utf8").trim().split("\n").at(-1)!;
    expect(JSON.parse(line)).toMatchObject({ kind: "data-corrupt", path: "bad.json" });
  });
});

describe("累計統計檔：壞檔不被當成沒有", () => {
  const req = { method: "GET", url: "/gone", headers: { "cf-ipcountry": "TW", "user-agent": "Mozilla/5.0 Chrome/142" } };
  it.each([
    ["raw-traffic", (f: string) => recordRawHit(f, req)],
    ["not-found", (f: string) => recordNotFound(f, req, 404)],
  ])("%s：不存在→新建；壞檔→不覆寫、留 corrupt；正常→累加", (name, record) => {
    process.env.LOGS_DIR = logDir;
    const f = path.join(dir, `${name}.json`);
    record(f);
    expect(fs.existsSync(f)).toBe(true);
    const first = fs.readFileSync(f, "utf8");
    record(f);
    expect(fs.readFileSync(f, "utf8")).not.toBe(first);
    fs.writeFileSync(f, "{半截");
    record(f);
    expect(fs.existsSync(f)).toBe(false);
    expect(corruptCopies(f)).toHaveLength(1);
    expect(fs.readFileSync(path.join(dir, corruptCopies(f)[0]), "utf8")).toBe("{半截");
    delete process.env.LOGS_DIR;
  });
});
