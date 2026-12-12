import { afterAll, afterEach, describe, expect, it } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { dataFile, readJsonFile, readJsonForRewrite, writeJsonFile } from "./data-file";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "kbs-data-"));
afterEach(() => {
  delete process.env.KBS_TEST_FILE;
});
// 2026-11-30 收殘局時發現：沒刪的話每跑一次就在 %TEMP% 多一個 kbs-data-*（11-25 起累積 137 個）
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("data-file", () => {
  it("環境變數優先，沒設退回 cwd/data", () => {
    expect(dataFile("KBS_TEST_FILE", "x.json")).toBe(path.join(process.cwd(), "data", "x.json"));
    process.env.KBS_TEST_FILE = "/tmp/elsewhere.json";
    expect(dataFile("KBS_TEST_FILE", "x.json")).toBe("/tmp/elsewhere.json");
    expect(dataFile(null, "y.json")).toBe(path.join(process.cwd(), "data", "y.json"));
  });

  it("寫了讀得回來（含自動建資料夾、atomic）；沒有檔案／壞檔回 null", () => {
    const f = path.join(dir, "sub", "a.json");
    expect(readJsonFile(f)).toBeNull();
    expect(writeJsonFile(f, { a: 1 })).toBe(true);
    expect(readJsonFile<{ a: number }>(f)).toEqual({ a: 1 });
    expect(writeJsonFile(f, { a: 2 }, { atomic: true })).toBe(true);
    expect(readJsonFile(f)).toEqual({ a: 2 });
    expect(fs.existsSync(`${f}.tmp`)).toBe(false);
    fs.writeFileSync(f, "{壞掉");
    expect(readJsonFile(f)).toBeNull();
  });
});

describe("readJsonForRewrite（累計統計檔：壞檔不當成沒有）", () => {
  it("不存在→從零（null）；正常→照舊；壞檔→skip、改名保留、不覆寫", () => {
    process.env.LOGS_DIR = path.join(dir, "logs");
    const f = path.join(dir, "acc.json");
    expect(readJsonForRewrite(f)).toEqual({ skip: false, value: null });
    writeJsonFile(f, { TW: 3 });
    expect(readJsonForRewrite(f)).toEqual({ skip: false, value: { TW: 3 } });
    fs.writeFileSync(f, '{"TW":');
    expect(readJsonForRewrite(f)).toEqual({ skip: true });
    expect(fs.existsSync(f)).toBe(false);
    expect(fs.readdirSync(dir).filter((n) => n.startsWith("acc.json.corrupt-"))).toHaveLength(1);
    expect(fs.readFileSync(path.join(dir, "logs", "errors.log"), "utf8")).toContain("data-corrupt");
    delete process.env.LOGS_DIR;
  });
});
