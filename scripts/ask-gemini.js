// @ts-check
// 用使用者的 Google AI Pro 額度問 Gemini（Antigravity CLI，agy）當「顧問」：日文校對、長 log／diff 第二意見、長文摘要。只讀，不改 repo。
// 規則與模型怎麼挑在 .claude/skills/kbs-dispatch/SKILL.md「Gemini」一節（2026-12-07）。
//
// 用法（只在桌機跑；agy 裝在 %USERPROFILE%\.local\bin\agy.exe，使用者本人登入過）：
//   node scripts/ask-gemini.js --model gemini-4-hydrogen-low --tag ja-proofread --file 文字.txt "要它做什麼"
//   cat x.log | node scripts/ask-gemini.js --model gemini-4-neon-medium --tag log-review "找出異常"
//   node scripts/ask-gemini.js --model gemini-4-neon-medium --tag uiux --image a.png --image b.png "看截圖給版面建議"   # 截圖（可多張）
//   node scripts/ask-gemini.js usage        # 現在剩多少額度＋今天／7 天用了多少（從紀錄算）
// --model 必填（逼自己每次選）；--force 額度低於 3% 也送；--timeout 秒（預設 300）。
// 每次呼叫記一行到 logs/gemini-usage.jsonl（正式站資料夾那份）：時間、標籤、模型、token、秒數、呼叫後剩餘額度。
// 安全：在暫存空資料夾跑（讀不到 repo、.env.local）、--mode plan、工具要求一律被 headless 自動拒絕；送出前擋金鑰樣式。
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync, execFileSync } = require("node:child_process");
const { twStamp, twDate } = require("./lib/tw-time");
const { writeGemini } = require("./lib/ai-usage");
const { parseUsage, geminiQuotaOk, findSecret, buildPrompt, dailyBudget, MAX_PROMPT_CHARS, MIN_REMAINING } = require("./lib/gemini");

const AGY = process.env.AGY_BIN ?? path.join(os.homedir(), ".local", "bin", "agy.exe");
// worktree 裡跑也寫到正式站資料夾的 logs/（git common dir 的上一層）
const root = (() => {
  try {
    const common = execFileSync("git", ["rev-parse", "--path-format=absolute", "--git-common-dir"], { cwd: __dirname, encoding: "utf8" }).trim();
    return path.dirname(common);
  } catch {
    return path.join(__dirname, "..");
  }
})();
const LOG = process.env.GEMINI_USAGE_LOG ?? path.join(root, "logs", "gemini-usage.jsonl");
const CWD = path.join(os.tmpdir(), "kbs-gemini-empty");

function usage() {
  const r = spawnSync(AGY, ["usage"], { cwd: CWD, encoding: "utf8", timeout: 60_000 });
  return parseUsage(r.stdout ?? "");
}

function summary() {
  const rows = usage();
  for (const r of rows) console.log(`${r.group}｜${r.window}：剩 ${r.remaining}%（${r.resetAt} 重置）`);
  const weekly = rows.find((r) => r.group.startsWith("Gemini") && r.window.startsWith("Weekly"));
  if (weekly) {
    const b = dailyBudget(weekly.remaining, weekly.resetAt);
    console.log(`分配：每週額度還有 ${b.days} 天重置，用到 ${100 - MIN_REMAINING}% 為止，平均每天可用約 ${b.perDay}%（5 小時額度另計）`);
  }
  if (!fs.existsSync(LOG)) return console.log("還沒有呼叫紀錄");
  const lines = fs.readFileSync(LOG, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l));
  const today = twDate();
  const weekAgo = twDate(Date.now() - 7 * 86400_000);
  for (const [label, list] of [
    ["今天", lines.filter((l) => l.date === today)],
    ["近 7 天", lines.filter((l) => l.date > weekAgo)],
  ]) {
    const by = new Map();
    for (const l of list) {
      const m = by.get(l.model) ?? { n: 0, tokens: 0, sec: 0 };
      by.set(l.model, { n: m.n + 1, tokens: m.tokens + (l.totalTokens ?? 0), sec: m.sec + (l.seconds ?? 0) });
    }
    console.log(`${label}：${list.length} 次`);
    for (const [model, m] of by) console.log(`  ${model}：${m.n} 次、${m.tokens.toLocaleString()} tokens、${Math.round(m.sec)} 秒`);
  }
}

function main() {
  const args = process.argv.slice(2);
  fs.mkdirSync(CWD, { recursive: true });
  if (args[0] === "usage") return summary();

  const opt = { model: "", tag: "", file: "", force: false, timeout: 300, images: /** @type {string[]} */ ([]) };
  const rest = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--model") opt.model = args[++i];
    else if (a === "--image") opt.images.push(args[++i]);
    else if (a === "--tag") opt.tag = args[++i];
    else if (a === "--file") opt.file = args[++i];
    else if (a === "--timeout") opt.timeout = Number(args[++i]);
    else if (a === "--force") opt.force = true;
    else rest.push(a);
  }
  const task = rest.join(" ").trim();
  if (!opt.model || !task) {
    console.error("要給 --model 和要它做什麼。模型怎麼挑見 kbs-dispatch SKILL.md「Gemini」；可用模型：agy models");
    process.exit(2);
  }
  let content = opt.file ? fs.readFileSync(opt.file, "utf8") : "";
  // 有 --file／--image 就不讀 stdin：背景執行時 stdin 是一直不關的 pipe，會卡住（2026-12-07 踩過）；只靠 stdin 餵內容時要 `< 檔案` 或 `| `
  if (!process.stdin.isTTY && !opt.file && !opt.images.length) {
    try {
      content += fs.readFileSync(0, "utf8");
    } catch {
      /* 沒有 stdin */
    }
  }
  // 截圖：每次另開一個只放這些圖的暫存資料夾當工作資料夾（讀不到別的檔案），用完刪掉
  let cwd = CWD;
  /** @type {string[]} */
  const imageNames = [];
  if (opt.images.length) {
    cwd = fs.mkdtempSync(path.join(os.tmpdir(), "kbs-gemini-img-"));
    for (const img of opt.images) {
      if (!/\.(png|jpe?g|webp)$/i.test(img)) {
        console.error(`--image 只收 png／jpg／webp：${img}`);
        process.exit(2);
      }
      const name = `${imageNames.length + 1}-${path.basename(img)}`;
      fs.copyFileSync(img, path.join(cwd, name));
      imageNames.push(name);
    }
  }
  const prompt = buildPrompt(task, content.trim(), imageNames);
  const secret = findSecret(prompt);
  if (secret) {
    console.error(`內容像有金鑰（規則 ${secret}），不送。先把那段拿掉。`);
    process.exit(2);
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    console.error(`太長（${prompt.length} 字，上限 ${MAX_PROMPT_CHARS}）：切成幾段分次送`);
    process.exit(2);
  }

  const before = usage();
  const quota = geminiQuotaOk(before);
  if (!quota.ok && !opt.force) {
    console.error(`Gemini 額度不夠：${quota.reason}。改用 Claude／Ollama，或等重置；真的要送加 --force`);
    process.exit(3);
  }

  const t0 = Date.now();
  const r = spawnSync(AGY, ["-p", prompt, "--model", opt.model, "--mode", "plan", "--output-format", "json"], {
    cwd,
    encoding: "utf8",
    timeout: opt.timeout * 1000,
    maxBuffer: 32 * 1024 * 1024,
  });
  const seconds = (Date.now() - t0) / 1000;
  if (cwd !== CWD) fs.rmSync(cwd, { recursive: true, force: true });
  /** @type {any} */
  let out = {};
  try {
    out = JSON.parse(r.stdout);
  } catch {
    out = { status: "PARSE_ERROR", response: "" };
  }
  const after = usage();
  try {
    writeGemini(after); // 順手更新後台「AI 額度」卡的 Gemini 快照
  } catch {
    /* 寫不進去不影響問答 */
  }
  const gem = (/** @type {string} */ w) => after.find((x) => x.group.startsWith("Gemini") && x.window.startsWith(w))?.remaining ?? null;
  const rec = {
    at: twStamp(),
    date: twDate(),
    tag: opt.tag || null,
    model: opt.model,
    status: r.error ? `ERROR ${r.error.message}` : out.status,
    seconds: Math.round(seconds * 10) / 10,
    promptChars: prompt.length,
    images: imageNames.length || undefined,
    inputTokens: out.usage?.input_tokens ?? null,
    outputTokens: out.usage?.output_tokens ?? null,
    thinkingTokens: out.usage?.thinking_tokens ?? null,
    totalTokens: out.usage?.total_tokens ?? null,
    denied: out.denied_actions?.map((/** @type {{ action: string }} */ d) => d.action) ?? [],
    weeklyLeft: gem("Weekly"),
    fiveHourLeft: gem("Five"),
  };
  fs.mkdirSync(path.dirname(LOG), { recursive: true });
  fs.appendFileSync(LOG, JSON.stringify(rec) + "\n");

  if (!out.response) {
    console.error(`沒有回答（${rec.status}${rec.denied.length ? `，被拒絕的工具：${rec.denied.join(",")}` : ""}）`);
    if (r.stderr) console.error(r.stderr.split("\n").slice(-5).join("\n"));
    process.exit(1);
  }
  console.log(out.response.trim());
  console.error(
    `\n[gemini] ${opt.model}｜${rec.seconds} 秒｜${rec.totalTokens?.toLocaleString() ?? "?"} tokens（思考 ${rec.thinkingTokens ?? "?"}）｜剩餘 5 小時 ${rec.fiveHourLeft}%、每週 ${rec.weeklyLeft}%`,
  );
}

main();
