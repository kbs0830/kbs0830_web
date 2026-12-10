// 把 projects.ts（17 個作品、2100 行）與 en/projects.ts（英文版 1300 行）拆成一個作品一個檔（2026-12-09，docs/architecture.md §6）。
//
//   node scripts/refactor/split-projects.mjs
// 驗證：拆之前、拆之後各用 Node 載入 projects.ts／en/projects.ts，把 allProjects／projectDetailEn 輸出成 JSON 比對（要一模一樣）。
//
// 拆法：
//   - 中文：src/features/projects/lib/entries/<slug>.ts，`export default { … } satisfies Project`；projects.ts 照原本順序 import 再組回陣列。
//     型別、篩選函式留在 projects.ts（別的檔照舊 import 它，介面不變）。
//   - 英文：src/features/projects/lib/en/entries/<slug>.ts，`export default { … } satisfies ProjectDetail`；en/projects.ts 照順序組回 Record。
//   - 作品之間的註解（「── 個人專案 ──」之類）跟著下一個作品搬到它的檔頭。
//   - 這幾支會被 Node 直接執行（scripts/render-diagrams.mjs），所以彼此用 `./x.ts` 相對路徑；型別用 `import type`（Node 執行時會被拿掉）。
// 冪等：entries 資料夾已經有檔就不拆。
import fs from "node:fs";
import path from "node:path";

const ROOT = process.env.SPLIT_ROOT ?? path.resolve(import.meta.dirname, "../..");
const ZH = path.join(ROOT, "src/features/projects/lib/projects.ts");
const EN = path.join(ROOT, "src/features/projects/lib/en/projects.ts");
const ZH_DIR = path.join(ROOT, "src/features/projects/lib/entries");
const EN_DIR = path.join(ROOT, "src/features/projects/lib/en/entries");

/** 從 `start` 那行（內容是 open）開始，找縮排 2 的頂層物件區塊：回傳 [{ lead: 前面的註解行, body: 物件行, key? }] */
function blocks(lines, from, to, isOpen) {
  const out = [];
  let lead = [];
  for (let i = from; i < to; i++) {
    const l = lines[i];
    const open = isOpen(l);
    if (open) {
      let j = i;
      while (!/^ {2}\},?\s*$/.test(lines[j])) j++;
      out.push({ lead, open: l, body: lines.slice(i + 1, j), key: open === true ? null : open });
      lead = [];
      i = j;
    } else if (l.trim() === "") {
      if (lead.length) lead.push(l);
    } else lead.push(l);
  }
  return { out, tail: lead };
}

// 少縮一層；樣板字串（`…`，例：mermaid 架構圖）裡的行不動，不然字串內容會變
function dedent(ls) {
  let inTpl = false;
  return ls.map((l) => {
    const out = inTpl ? l : l.replace(/^ {2}/, "");
    if (((l.replaceAll(".", "").match(/`/g) ?? []).length) % 2) inTpl = !inTpl;
    return out;
  });
}

/** 作品搬走後，自己已經沒用到 Route 就把 import 拿掉（不然 lint 報 unused） */
const dropUnusedRoute = (ls) => (ls.filter((l) => /\bRoute\b/.test(l) && !l.startsWith("import type { Route }")).length ? ls : ls.filter((l) => l !== 'import type { Route } from "next";'));

/** 檔頭連續 import 的下一行 */
const lastImport = (ls) => {
  let i = 0;
  while (i < ls.length && /^import /.test(ls[i])) i++;
  return i;
};

function splitZh() {
  const src = fs.readFileSync(ZH, "utf8");
  const lines = src.split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith("const allProjects: Project[] = ["));
  const end = lines.findIndex((l, i) => i > start && l === "];");
  const { out, tail } = blocks(lines, start + 1, end, (l) => l === "  {");
  if (tail.length) throw new Error(`作品陣列最後有沒歸屬的行：${tail.join(" / ")}`);
  fs.mkdirSync(ZH_DIR, { recursive: true });
  const names = [];
  for (const b of out) {
    const slug = /^\s{4}slug: "([^"]+)"/.exec(b.body.find((l) => /^\s{4}slug: /.test(l)) ?? "")?.[1];
    if (!slug) throw new Error("找不到 slug");
    const usesRoute = b.body.some((l) => /\bas Route\b|Route</.test(l));
    const head = [
      `// 作品「${slug}」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）`,
      ...dedent(b.lead.filter((l) => l.trim() !== "")),
      ...(usesRoute ? ['import type { Route } from "next";'] : []),
      'import type { Project } from "../projects.ts";',
      "",
      "export default {",
      ...dedent(b.body),
      "} satisfies Project;",
      "",
    ];
    fs.writeFileSync(path.join(ZH_DIR, `${slug}.ts`), head.join("\n"));
    names.push(slug);
  }
  const id = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase()).replace(/^(\d)/, "_$1");
  const imports = names.map((s) => `import ${id(s)} from "./entries/${s}.ts";`);
  const before = lines.slice(0, start);
  // 原本檔頭第一行是 import type { Route }；作品搬走後 projects.ts 自己還用不用 Route，看剩下的內容
  const rest = lines.slice(end + 1);
  // import 放檔頭（接在原本的 import 後面）
  const top = lastImport(before);
  const next = [
    ...before.slice(0, top),
    "// 作品內容一個作品一個檔：./entries/<slug>.ts（2026-12-09 拆檔，scripts/refactor/split-projects.mjs）；下面的陣列只決定順序。",
    ...imports,
    ...before.slice(top),
    "const allProjects: Project[] = [",
    ...names.map((s) => `  ${id(s)},`),
    "];",
    ...rest,
  ];
  fs.writeFileSync(ZH, dropUnusedRoute(next).join("\n"));
  console.log(`中文：拆成 ${names.length} 個檔`);
}

function splitEn() {
  const src = fs.readFileSync(EN, "utf8");
  const lines = src.split(/\r?\n/);
  const start = lines.findIndex((l) => l.startsWith("export const projectDetailEn: Record<string, ProjectDetail> = {"));
  const end = lines.findIndex((l, i) => i > start && l === "};");
  const { out, tail } = blocks(lines, start + 1, end, (l) => /^ {2}("([^"]+)"|([\w]+)): \{$/.test(l) && (/^ {2}"?([^":]+)"?: \{$/.exec(l)[1]));
  if (tail.length) throw new Error(`英文 Record 最後有沒歸屬的行：${tail.join(" / ")}`);
  fs.mkdirSync(EN_DIR, { recursive: true });
  const id = (s) => s.replace(/-(\w)/g, (_, c) => c.toUpperCase()).replace(/^(\d)/, "_$1");
  for (const b of out) {
    const usesRoute = b.body.some((l) => /\bas Route\b|Route</.test(l));
    const head = [
      `// 作品「${b.key}」的英文版（2026-12-09 從 en/projects.ts 拆出來；順序在 ../projects.ts）`,
      ...dedent(b.lead.filter((l) => l.trim() !== "")),
      ...(usesRoute ? ['import type { Route } from "next";'] : []),
      'import type { ProjectDetail } from "../../projects.ts";',
      "",
      "export default {",
      ...dedent(b.body),
      "} satisfies ProjectDetail;",
      "",
    ];
    fs.writeFileSync(path.join(EN_DIR, `${b.key}.ts`), head.join("\n"));
  }
  const head = lines.slice(0, start);
  const top = lastImport(head);
  const next = [
    ...head.slice(0, top),
    "// 每個作品的英文內容在 ./entries/<slug>.ts（2026-12-09 拆檔，scripts/refactor/split-projects.mjs）；下面的 Record 只決定順序。",
    ...out.map((b) => `import ${id(b.key)} from "./entries/${b.key}.ts";`),
    ...head.slice(top),
    "export const projectDetailEn: Record<string, ProjectDetail> = {",
    ...out.map((b) => (/^[a-z_$][\w$]*$/i.test(b.key) && b.key === id(b.key) ? `  ${b.key},` : `  "${b.key}": ${id(b.key)},`)),
    "};",
    ...lines.slice(end + 1),
  ];
  fs.writeFileSync(EN, dropUnusedRoute(next).join("\n"));
  console.log(`英文：拆成 ${out.length} 個檔`);
}

if (fs.existsSync(ZH_DIR) && fs.readdirSync(ZH_DIR).length) console.log("中文已經拆過，略過");
else splitZh();
if (fs.existsSync(EN_DIR) && fs.readdirSync(EN_DIR).length) console.log("英文已經拆過，略過");
else splitEn();
