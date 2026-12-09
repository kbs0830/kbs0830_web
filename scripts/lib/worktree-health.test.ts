import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { changedFilesFromPatch, isScratch, judge, parseWorktreeList, removeTree } from "./worktree-health.js";

describe("worktree-health", () => {
  it("解析 git worktree list --porcelain", () => {
    const txt = [
      "worktree C:/repo",
      "HEAD aaa",
      "branch refs/heads/main",
      "",
      "worktree C:/repo/.claude/worktrees/x",
      "HEAD bbb",
      "detached",
      "",
      "worktree C:/repo/.claude/worktrees/y",
      "HEAD ccc",
      "branch refs/heads/claude/y",
      "prunable gitdir file points to non-existent location",
    ].join("\n");
    const r = parseWorktreeList(txt);
    expect(r).toHaveLength(3);
    expect(r[1]).toMatchObject({ path: "C:/repo/.claude/worktrees/x", detached: true });
    expect(r[2]).toMatchObject({ branch: "claude/y", prunable: true });
  });

  it("暫存檔判斷", () => {
    for (const p of ["tmp-shots/", ".playwright-mcp/", ".copilot-notes/", ".claude/shots/", "ts.out", "x.log", ".next-test-3201/", ".husky/_/"])
      expect(isScratch(p), p).toBe(true);
    for (const p of ["src/new.ts", "content/drafts/a.mdx", "scripts/x.js"]) expect(isScratch(p), p).toBe(false);
  });

  it("只換行不同的檔案 git diff --ignore-cr-at-eol 不印 header＝沒改", () => {
    expect(changedFilesFromPatch("")).toEqual([]);
    const patch = "diff --git a/src/a.ts b/src/a.ts\nindex 1..2\n--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-x\n+y\n";
    expect(changedFilesFromPatch(patch)).toEqual(["src/a.ts"]);
  });

  const old = Date.now() - 3 * 86400_000;
  const base = { name: "w", realChanges: [], untracked: [], unmerged: [], lastActivityMs: old };
  it("分類：固定用途 > 要先救 > 還在用 > 可以清", () => {
    expect(judge({ ...base, name: ".live", realChanges: ["a"] }).verdict).toBe("keep");
    expect(judge({ ...base, unmerged: ["abc"] }).verdict).toBe("rescue");
    expect(judge({ ...base, realChanges: ["src/a.ts"] }).verdict).toBe("rescue");
    expect(judge({ ...base, untracked: ["content/drafts/new.mdx"] }).verdict).toBe("rescue");
    expect(judge({ ...base, lastActivityMs: Date.now() - 3600_000 }).verdict).toBe("busy");
    const j = judge({ ...base, untracked: ["tmp-shots/", "ts.out"] });
    expect(j.verdict).toBe("clean");
    expect(j.scratch).toHaveLength(2);
  });

  it.runIf(process.platform === "win32")("removeTree 不跟著 junction 刪到目標（正式站 node_modules 的那種連結）", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wt-health-"));
    try {
      const target = path.join(tmp, "real-node_modules", "pkg");
      fs.mkdirSync(target, { recursive: true });
      fs.writeFileSync(path.join(target, "index.js"), "keep me");
      const victim = path.join(tmp, "worktree", ".next-test-3200", "node_modules");
      fs.mkdirSync(victim, { recursive: true });
      fs.symlinkSync(target, path.join(victim, "pkg-hash"), "junction");
      fs.writeFileSync(path.join(tmp, "worktree", "file.txt"), "x");

      const links = removeTree(path.join(tmp, "worktree"));
      expect(links).toBe(1);
      expect(fs.existsSync(path.join(tmp, "worktree"))).toBe(false);
      expect(fs.readFileSync(path.join(target, "index.js"), "utf8")).toBe("keep me");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});
