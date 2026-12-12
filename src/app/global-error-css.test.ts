import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

// global-error.css 是 globals.css 的一小份抄本（只給錯誤頁用，原因見該檔開頭）。
// 這裡確保抄過去的顏色變數、@theme 對應、keyframes 跟 globals.css 一模一樣：改了 globals.css 沒改這份，測試會擋。
const dir = path.join(process.cwd(), "src", "app");
const globals = readFileSync(path.join(dir, "globals.css"), "utf8");
const errorCss = readFileSync(path.join(dir, "global-error.css"), "utf8");

const stripComments = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/** 頂層某個選擇器（例 `:root`）第一個區塊裡的 `--x: 值`／屬性 */
function block(css: string, selector: string): Map<string, string> {
  const src = stripComments(css);
  const start = src.indexOf(`\n${selector} {`);
  if (start < 0) throw new Error(`找不到 ${selector}`);
  const body = src.slice(src.indexOf("{", start) + 1, src.indexOf("\n}", start));
  const out = new Map<string, string>();
  for (const m of body.matchAll(/([\w-]+)\s*:\s*([^;]+);/g)) out.set(m[1], m[2].trim().replace(/\s+/g, " "));
  return out;
}

function keyframes(css: string, name: string): string {
  const src = stripComments(css);
  const start = src.indexOf(`@keyframes ${name} {`);
  if (start < 0) throw new Error(`找不到 @keyframes ${name}`);
  let depth = 0;
  for (let i = src.indexOf("{", start); i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return src.slice(start, i + 1).replace(/\s+/g, " ");
  }
  throw new Error(`@keyframes ${name} 沒有結尾`);
}

describe("global-error.css 跟 globals.css 一致", () => {
  for (const sel of [":root", '[data-theme="dark"]', "@theme inline", "body", "body::after", '[data-theme="dark"] body::after', "::selection"]) {
    it(`${sel} 抄過去的每一條都一樣`, () => {
      const mine = block(errorCss, sel);
      const theirs = block(globals, sel);
      expect(mine.size).toBeGreaterThan(0);
      for (const [k, v] of mine) expect([k, theirs.get(k)]).toEqual([k, v]);
    });
  }

  for (const name of ["breathe", "drift-z", "flow-drift"]) {
    it(`@keyframes ${name}`, () => {
      expect(keyframes(errorCss, name)).toBe(keyframes(globals, name));
    });
  }

  it("襯線後備字型的 @font-face 一模一樣（同樣 7 條、同樣順序）", () => {
    const faces = (css: string) => [...stripComments(css).matchAll(/@font-face\s*\{[^}]*\}/g)].map((m) => m[0].replace(/\s+/g, " "));
    expect(faces(errorCss)).toHaveLength(7);
    expect(faces(errorCss)).toEqual(faces(globals));
  });

  it("不再 import globals.css", () => {
    const tsx = readFileSync(path.join(dir, "global-error.tsx"), "utf8");
    expect(tsx).not.toMatch(/import\s+["']\.\/globals\.css["']/);
    expect(tsx).toMatch(/import\s+["']\.\/global-error\.css["']/);
  });

  it("不 import ./fonts（2026-12-12）：字型變數由 global-error.css 給，變數名稱跟 fonts.ts 一樣", () => {
    const tsx = readFileSync(path.join(dir, "global-error.tsx"), "utf8");
    expect(tsx).not.toMatch(/from\s+["']\.\/fonts["']/);
    const fonts = readFileSync(path.join(dir, "fonts.ts"), "utf8");
    const vars = [...fonts.matchAll(/variable:\s*"(--[\w-]+)"/g)].map((m) => m[1]);
    expect(vars).toHaveLength(3);
    const html = block(errorCss, "html");
    for (const v of vars) expect([v, html.has(v)]).toEqual([v, true]);
  });
});
