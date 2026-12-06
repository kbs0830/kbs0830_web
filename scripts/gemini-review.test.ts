import { describe, expect, it } from "vitest";
import { findSensitive, splitDiff } from "./gemini-review.js";

const file = (name: string, hunks: string[]) => `diff --git a/${name} b/${name}\n--- a/${name}\n+++ b/${name}\n${hunks.join("")}`;
const hunk = (n: number, size: number) => `@@ -${n},1 +${n},1 @@\n${`+${"x".repeat(99)}\n`.repeat(Math.ceil(size / 101))}`;

describe("gemini-review splitDiff", () => {
  it("小檔照檔案湊段，每段不超過上限", () => {
    const d = [file("a.ts", [hunk(1, 3000)]), file("b.ts", [hunk(1, 3000)]), file("c.ts", [hunk(1, 3000)])].join("");
    const c = splitDiff(d, 7000);
    expect(c.length).toBe(2);
    for (const x of c) expect(x.length).toBeLessThanOrEqual(7000);
    expect(c.join("")).toContain("b/c.ts");
  });
  it("單一 hunk 超過上限照行切，每段都帶檔案標頭", () => {
    const c = splitDiff(file("big.ts", [hunk(1, 20000)]), 6000);
    expect(c.length).toBeGreaterThan(3);
    for (const x of c) {
      expect(x.length).toBeLessThanOrEqual(6000);
      expect(x).toContain("diff --git a/big.ts");
    }
  });
});

describe("gemini-review findSensitive", () => {
  it("擋區網 IP、alternateName、金鑰樣式；只看增刪行", () => {
    expect(findSensitive(" context 192.168.1.2\n+ok")).toBeNull();
    expect(findSensitive("+const host = '192.168.50.1'")?.why).toBe("私人區網 IP");
    expect(findSensitive('-  alternateName: "x",')?.why).toMatch(/本名/);
    expect(findSensitive("+token = ghp_abcdefghijklmnopqrstuvwxyz0123456789")?.why).toBe("看起來像金鑰");
    expect(findSensitive('+url: "https://learn.microsoft.com/en-us/windows/win32/taskschd/task-scheduler-schema"')).toBeNull();
    expect(findSensitive("+label: 'JSON Web Token'")).toBeNull();
  });
});
