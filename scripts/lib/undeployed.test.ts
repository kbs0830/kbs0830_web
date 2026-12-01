import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";

const { triggersDeploy, pendingDeploys, parseLog } = createRequire(import.meta.url)("./undeployed.js") as {
  triggersDeploy: (f: string) => boolean;
  pendingDeploys: (c: { sha: string; subject: string; files: string[] }[]) => { sha: string; subject: string }[];
  parseLog: (s: string) => { sha: string; subject: string; files: string[] }[];
};

describe("triggersDeploy（同 deploy.yml 的 paths-ignore）", () => {
  it("文件類不觸發", () => {
    for (const f of ["CLAUDE.md", "README.md", ".claude/skills/kbs-ops/SKILL.md", "docs/x.png"]) expect(triggersDeploy(f)).toBe(false);
  });
  it("其他都觸發（含 public/ 底下的 .md、文章 mdx）", () => {
    for (const f of ["src/app/page.tsx", "public/notes.md", "content/blog/a.mdx", "scripts/watchdog.ps1"]) expect(triggersDeploy(f)).toBe(true);
  });
});

describe("pendingDeploys", () => {
  it("純文件、[skip ci] 不算；混到一個程式檔就算", () => {
    const r = pendingDeploys([
      { sha: "a", subject: "docs: x", files: ["CLAUDE.md", ".claude/a.md"] },
      { sha: "b", subject: "chore: 自動更新 [skip ci]", files: ["public/resume.pdf"] },
      { sha: "c", subject: "feat: y", files: ["CLAUDE.md", "src/a.ts"] },
    ]);
    expect(r.map((c) => c.sha)).toEqual(["c"]);
  });
});

describe("parseLog", () => {
  it("解析 commit、標題跟檔案", () => {
    const out = "\x01aaa\tfeat: x\n\nsrc/a.ts\nsrc/b.ts\n\x01bbb\tdocs: y\n\nCLAUDE.md\n";
    expect(parseLog(out)).toEqual([
      { sha: "aaa", subject: "feat: x", files: ["src/a.ts", "src/b.ts"] },
      { sha: "bbb", subject: "docs: y", files: ["CLAUDE.md"] },
    ]);
  });
});
