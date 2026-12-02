import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyRemove, applySet, normalize, readWorkers, update } from "./dispatch.js";

let dir: string;
let file: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "dispatch-test-"));
  file = path.join(dir, "dispatch.json");
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("applySet", () => {
  it("新的名字＝新增，預設 working；已有的只改有給的欄位", () => {
    const a = applySet([], "w1", { task: "做 A", model: "sonnet" }, 1000);
    expect(a).toEqual([{ name: "w1", task: "做 A", state: "working", model: "sonnet", note: "", session: "", branch: "", updatedAt: 1000 }]);
    const b = applySet(a, "w1", { state: "review", note: "做完了" }, 2000);
    expect(b[0]).toMatchObject({ task: "做 A", model: "sonnet", state: "review", note: "做完了", updatedAt: 2000 });
    // 空字串＝清掉；原本的陣列不被改動
    expect(applySet(b, "w1", { note: "" }, 3000)[0].note).toBe("");
    expect(b[0].note).toBe("做完了");
  });
  it("擋掉壞狀態、壞名字、太長的欄位", () => {
    expect(() => applySet([], "w1", { state: "done" })).toThrow(/--state/);
    expect(() => applySet([], "a b", {})).toThrow(/名字/);
    expect(() => applySet([], "../x", {})).toThrow(/名字/);
    expect(() => applySet([], "w1", { task: "x".repeat(301) })).toThrow(/太長/);
  });
});

describe("applyRemove", () => {
  it("移除指定工人；打錯名字丟例外", () => {
    const ws = applySet(applySet([], "a", {}, 1), "b", {}, 2);
    expect(applyRemove(ws, "a").map((w: { name: string }) => w.name)).toEqual(["b"]);
    expect(() => applyRemove(ws, "zz")).toThrow(/沒有這個工人/);
  });
});

describe("normalize／readWorkers", () => {
  it("壞項目丟掉、未知狀態當 working、欄位型別補預設", () => {
    const out = normalize({ workers: [null, { name: "" }, { name: "ok", state: "???", task: 5, updatedAt: "x" }] });
    expect(out).toEqual([{ name: "ok", task: "", state: "working", model: "", note: "", session: "", branch: "", updatedAt: 0 }]);
    expect(normalize(null)).toEqual([]);
  });
  it("檔案不存在或壞掉回空清單", () => {
    expect(readWorkers(file)).toEqual([]);
    fs.writeFileSync(file, "{壞掉");
    expect(readWorkers(file)).toEqual([]);
  });
});

describe("update（鎖＋原子寫入）", () => {
  it("同時十個寫入都不會互相蓋掉", async () => {
    await Promise.all(Array.from({ length: 10 }, (_, i) => update((ws: never[]) => applySet(ws, `w${i}`, { task: String(i) }), file)));
    expect(readWorkers(file).map((w: { name: string }) => w.name).toSorted()).toEqual(Array.from({ length: 10 }, (_, i) => `w${i}`).toSorted());
    expect(fs.existsSync(`${file}.lock`)).toBe(false);
  });
  it("函式丟例外就不寫檔、鎖也放掉", async () => {
    await expect(update(() => { throw new Error("x"); }, file)).rejects.toThrow("x");
    expect(fs.existsSync(file)).toBe(false);
    expect(fs.existsSync(`${file}.lock`)).toBe(false);
  });
});

describe("dispatch-status.js 命令列", () => {
  const run = (...args: string[]) =>
    spawnSync(process.execPath, [path.join(__dirname, "..", "dispatch-status.js"), ...args], { encoding: "utf8", env: { ...process.env, DISPATCH_FILE: file } });
  it("set → list → remove", () => {
    expect(run("set", "w1", "--task", "做 A", "--state", "queued", "--model", "sonnet").status).toBe(0);
    const list = run("list", "--json");
    expect(JSON.parse(list.stdout)[0]).toMatchObject({ name: "w1", state: "queued", task: "做 A" });
    expect(run("set", "w1", "--state", "bogus").status).toBe(1);
    expect(run("remove", "nope").status).toBe(1);
    expect(run("remove", "w1").status).toBe(0);
    expect(run("list").stdout).toContain("沒有登記的工人");
  });
});
