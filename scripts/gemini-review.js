// @ts-check
// 合併前請 Gemini 審查一個分支的 diff（2026-12-07）。CommonJS。總機用；說明在 .claude/skills/kbs-gemini-review/SKILL.md。
//
//   node scripts/gemini-review.js <分支> [--base origin/main] [--model gemini-4-neon-medium] [--out <資料夾>] [--dry-run]
//
// 做的事：
//   1. git diff <base>...<分支>（不含 *.md、data/**、圖片等二進位檔）
//   2. 送出前擋敏感內容：私人區網 IP、RADAR_HOST、JSON-LD alternateName（本名）、看起來像金鑰的字串 → 有就整份不送、印出哪一行
//   3. 切段：ask-gemini.js 一次上限 3 萬字，照檔案切、單檔太大再照 hunk／行切，每段 ≤ 24,000 字
//   4. 每段用同一份審查指示（只找會壞的問題）依序送 ask-gemini.js，結果寫 <out>/<分支>-NN.md，最後印每段的結論行
// --dry-run 只切段、印段數與大小，不送。
// 為什麼要這支：12/07 第一次審 registry-refactor 整份 232k 字被 ask-gemini 擋下，手動切了 13 段（其中一段單一 hunk 67k 又要再切）。

const { execFileSync, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const MAX = 24_000;
const PROMPT = `你是資深 Next.js 16（App Router、Cache Components、React 19、TypeScript、Tailwind v4）審查者。附件是一個個人網站某個分支相對 main 的 diff（可能只是其中一段）。只找「會造成錯誤」的問題，不要提風格偏好：
- 資料搬家時漏掉或改錯的項目（slug、網址、標題、分類、中英日三語對不上）
- 型別或執行期錯誤、import 路徑錯、server-only 模組跑進 client、React hook 規則
- 行為改變（原本有的功能、連結、FAQ、metadata／canonical／sitemap 不見）
- 無障礙退步（按鈕沒名字、觸控目標變小、對比）
- Tailwind v4 主題變數用了方括號 bg-[--x]（應該用小括號 bg-(--x)）
每一點寫：檔案:行號（diff 的新行號）、問題、為什麼會壞、建議修法、把握度（高/中/低）。看不到上下文沒把握的標「低」。沒有問題就直說沒有。
最後一行固定格式：「結論：可以合併」或「結論：先修再合併（N 點）」。繁體中文、精簡。`;

/** @type {[RegExp, string][]} */
const SENSITIVE = [
  [/192\.168\.\d+\.\d+/, "私人區網 IP"],
  [/RADAR_HOST\s*=/, "RADAR_HOST 設定值"],
  [/alternateName/, "JSON-LD alternateName（本名）"],
  [/\b(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|xox[abp]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{30,})/, "看起來像金鑰"], // 12/07：原本的寬鬆版把網址 task-scheduler-schema 當成金鑰
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----/, "私鑰"],
];

/** @param {string[]} argv */
function parseArgs(argv) {
  /** @type {Record<string, any> & { _: string[] }} */
  const a = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (t.startsWith("--")) {
      const k = t.slice(2);
      const v = argv[i + 1];
      if (v === undefined || v.startsWith("--")) a[k] = true;
      else {
        a[k] = v;
        i++;
      }
    } else a._.push(t);
  }
  return a;
}

/** diff 切成每段 ≤ max 字：先照檔案，單檔太大照 hunk，單一 hunk 太大照行（每段都補上該檔的 diff 標頭） */
/** @param {string} diff @param {number} [max] @returns {string[]} */
function splitDiff(diff, max = MAX) {
  const files = diff.split(/(?=^diff --git )/m).filter(Boolean);
  /** @type {string[]} */
  const chunks = [];
  let cur = "";
  /** @param {string} s */
  const push = (s) => {
    if (cur && cur.length + s.length > max) {
      chunks.push(cur);
      cur = "";
    }
    cur += s;
  };
  for (const f of files) {
    if (f.length <= max) {
      push(f);
      continue;
    }
    const [head, ...hunks] = f.split(/(?=^@@ )/m);
    for (const h of hunks) {
      if (head.length + h.length <= max) {
        push(head + h); // 每段都帶自己的檔案標頭（重複幾行沒關係，Gemini 才知道是哪個檔）
        continue;
      }
      let piece = "";
      for (const line of h.split(/(?<=\n)/)) {
        if (piece && head.length + piece.length + line.length > max) {
          push(head + piece);
          piece = "";
        }
        piece += line;
      }
      if (piece) push(head + piece);
    }
  }
  if (cur) chunks.push(cur);
  return chunks;
}

/** 回傳第一個敏感命中 { line, why }；沒有回 null
 * @param {string} diff */
function findSensitive(diff) {
  const lines = diff.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (!lines[i].startsWith("+") && !lines[i].startsWith("-")) continue;
    for (const [re, why] of SENSITIVE) if (re.test(lines[i])) return { line: i + 1, why };
  }
  return null;
}

function main() {
  const a = parseArgs(process.argv.slice(2));
  const branch = a._[0];
  if (!branch) {
    console.error("用法：node scripts/gemini-review.js <分支> [--base origin/main] [--model gemini-4-neon-medium] [--out 資料夾] [--dry-run]");
    process.exit(1);
  }
  const base = typeof a.base === "string" ? a.base : "origin/main";
  const model = typeof a.model === "string" ? a.model : "gemini-4-neon-medium";
  const out = typeof a.out === "string" ? a.out : fs.mkdtempSync(path.join(os.tmpdir(), "gemini-review-"));
  const repo = path.join(__dirname, "..");
  const diff = execFileSync("git", ["diff", `${base}...${branch}`, "--", ".", ":!*.md", ":!data/**", ":!*.png", ":!*.jpg", ":!*.webp", ":!*.svg", ":!*.pdf"], {
    cwd: repo,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  if (!diff.trim()) return console.log(`${base}...${branch} 沒有差異（不含 .md／data）`);
  const hit = findSensitive(diff);
  if (hit) {
    console.error(`不送：diff 第 ${hit.line} 行有「${hit.why}」。先確認那段能不能外送，或用 --base 縮小範圍。`);
    process.exit(2);
  }
  const chunks = splitDiff(diff);
  console.log(`${branch}：diff ${diff.length.toLocaleString()} 字 → ${chunks.length} 段（${chunks.map((c) => c.length).join("、")}），模型 ${model}`);
  if (a["dry-run"]) return;
  fs.mkdirSync(out, { recursive: true });
  const promptFile = path.join(out, "prompt.txt");
  fs.writeFileSync(promptFile, PROMPT);
  const slug = branch.replace(/[^\w.-]+/g, "-");
  for (const [i, c] of chunks.entries()) {
    const n = String(i + 1).padStart(2, "0");
    const part = path.join(out, `${slug}-${n}.diff`);
    fs.writeFileSync(part, c);
    const r = spawnSync(
      process.execPath,
      [path.join(__dirname, "ask-gemini.js"), "--model", model, "--tag", `review-${slug}-${n}`, "--file", promptFile, "--file", part, `照第一個檔案的指示審查第二個檔案（第 ${i + 1}/${chunks.length} 段）`],
      { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16 * 1024 * 1024 },
    );
    const text = `${r.stdout ?? ""}${r.stderr ?? ""}`;
    const file = path.join(out, `${slug}-${n}.md`);
    fs.writeFileSync(file, text);
    const verdict = text.split("\n").find((l) => /結論：/.test(l)) ?? (r.status === 0 ? "（沒寫結論行）" : `（失敗 exit ${r.status}）`);
    console.log(`[${n}/${chunks.length}] ${verdict.trim()}  → ${file}`);
  }
}

if (require.main === module) main();

module.exports = { splitDiff, findSensitive, PROMPT };
