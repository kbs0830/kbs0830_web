import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { codeHash, compareWithCommit, compareWithDisk, hashContent, loadedFiles, recordCode } from "./frontdoor-code.js";

const dirs: string[] = [];
afterEach(() => {
  while (dirs.length) fs.rmSync(dirs.pop()!, { recursive: true, force: true });
});

/** 假的專案資料夾：scripts/server.js、scripts/lib/a.js、node_modules、.live 各一個檔 */
function project() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "fd-code-"));
  dirs.push(root);
  const files = {
    "scripts/server.js": "require('./lib/a');\n",
    "scripts/lib/a.js": "module.exports = 1;\n",
    "node_modules/next/index.js": "x",
    ".live/scripts/server.js": "y",
  };
  for (const [rel, body] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), body);
  }
  // require.cache 的樣子：key 是絕對路徑
  const cache = Object.fromEntries(Object.keys(files).map((rel) => [path.join(root, ...rel.split("/")), {}]));
  cache[path.join(os.tmpdir(), "elsewhere.js")] = {};
  return { root, cache };
}

describe("frontdoor-code", () => {
  it("只收這份程式的檔：排除 node_modules、點開頭的資料夾、別的資料夾", () => {
    const { root, cache } = project();
    expect(loadedFiles(root, cache)).toEqual(["scripts/lib/a.js", "scripts/server.js"]);
  });

  it("CRLF 跟 LF 算同一份（autocrlf 的工作目錄要跟 git 裡的比得起來）", () => {
    expect(hashContent(Buffer.from("a\r\nb\r\n"))).toBe(hashContent(Buffer.from("a\nb\n")));
    expect(hashContent(Buffer.from("a\nb\n"))).not.toBe(hashContent(Buffer.from("a\nc\n")));
  });

  it("記下載入的檔；磁碟上改了、刪了都看得出來，沒改就是空的", () => {
    const { root, cache } = project();
    const file = path.join(root, "data", "frontdoor-code.json");
    const r = recordCode({ root, file, pid: 123, cache });
    expect(r.count).toBe(2);
    const m = JSON.parse(fs.readFileSync(file, "utf8"));
    expect(m.codeHash).toBe(codeHash(m.files));
    expect(compareWithDisk(m)).toEqual({ changed: [], missing: [] });

    // 只換行不同：不算改
    fs.writeFileSync(path.join(root, "scripts/lib/a.js"), "module.exports = 1;\r\n");
    expect(compareWithDisk(m)).toEqual({ changed: [], missing: [] });

    fs.writeFileSync(path.join(root, "scripts/lib/a.js"), "module.exports = 2;\n");
    fs.rmSync(path.join(root, "scripts/server.js"));
    expect(compareWithDisk(m)).toEqual({ changed: ["scripts/lib/a.js"], missing: ["scripts/server.js"] });
  });

  it("之後再記只補新載入的檔，已經記過的不重算（記憶體裡的程式不會因為磁碟改了就變）", () => {
    const { root, cache } = project();
    const file = path.join(root, "data", "frontdoor-code.json");
    const first = recordCode({ root, file, pid: 7, cache });
    fs.writeFileSync(path.join(root, "scripts/lib/a.js"), "changed\n");
    fs.writeFileSync(path.join(root, "scripts/lib/late.js"), "late\n");
    const again = recordCode({ root, file, pid: 7, cache: { ...cache, [path.join(root, "scripts", "lib", "late.js")]: {} }, previous: first.manifest });
    expect(again.added).toEqual(["scripts/lib/late.js"]);
    expect(again.manifest.files["scripts/lib/a.js"]).toBe(first.manifest.files["scripts/lib/a.js"]);
    expect(compareWithDisk(again.manifest).changed).toEqual(["scripts/lib/a.js"]);
  });

  // 要開十幾個 git 行程：全套測試一起跑、機器又忙時 5 秒不夠（實測一次 10 秒逾時）
  it("跟某個 commit 比（watchdog：上線那一槽 build 的 commit）", { timeout: 30_000 }, () => {
    const { root, cache } = project();
    const g = (...a: string[]) => execFileSync("git", ["-C", root, "-c", "user.name=t", "-c", "user.email=t@t", "-c", "core.autocrlf=false", ...a], { encoding: "utf8" }).trim();
    g("init", "-q");
    g("add", "scripts");
    g("commit", "-qm", "one");
    const c1 = g("rev-parse", "HEAD");
    const m = recordCode({ root, file: path.join(root, "data", "fd.json"), pid: 1, cache }).manifest;
    expect(m.commit).toBe(c1);
    expect(compareWithCommit(m, c1)).toEqual({ changed: [], missing: [] });

    fs.writeFileSync(path.join(root, "scripts/lib/a.js"), "module.exports = 3;\n");
    g("add", "scripts");
    g("commit", "-qm", "two");
    const c2 = g("rev-parse", "HEAD");
    expect(compareWithCommit(m, c2)).toEqual({ changed: ["scripts/lib/a.js"], missing: [] });
    g("rm", "-q", "scripts/server.js");
    g("commit", "-qm", "three");
    expect(compareWithCommit(m, g("rev-parse", "HEAD")).missing).toEqual(["scripts/server.js"]);
  });
});
