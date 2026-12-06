// 把 AI 額度寫進 data/ai-usage.json，後台 /admin/workers 的「AI 額度」卡讀它（2026-12-07）。CommonJS。
//
//   node scripts/ai-usage.js claude --five-hour 26 --five-hour-reset 2026-12-06T20:50:00Z --weekly 85 --weekly-reset 2026-12-08T06:00:00Z [--fable 27 --fable-reset …]
//        總機呼叫 get_usage 後寫入；數字是「已用 %」
//   node scripts/ai-usage.js gemini        跑 `agy usage`（剩餘 %）換算成已用 % 寫入
//   node scripts/ai-usage.js show          印出現在的內容
// AI_USAGE_FILE 可換檔案（測試用）；在 worktree 裡跑也寫正式站資料夾的 data/。AGY_BIN 可換 agy 路徑。
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
const { parseUsage } = require("./lib/gemini");
const { aiUsageFile, readAiUsage, writeClaude, writeGemini } = require("./lib/ai-usage");

const fail = (m) => {
  console.error(m);
  process.exit(1);
};

function parseArgs(args) {
  const out = { _: [] };
  for (let i = 0; i < args.length; i++) {
    if (args[i].startsWith("--")) out[args[i].slice(2)] = args[++i];
    else out._.push(args[i]);
  }
  return out;
}

const [cmd, ...rest] = process.argv.slice(2);
const o = parseArgs(rest);

if (cmd === "claude") {
  const v = {};
  for (const [key, flag] of [["fiveHour", "five-hour"], ["weekly", "weekly"], ["fable", "fable"]]) {
    if (o[flag] === undefined) continue;
    const n = Number(o[flag]);
    if (!Number.isFinite(n) || n < 0 || n > 100) fail(`--${flag} 要是 0～100 的已用 %`);
    v[key] = [n, o[`${flag}-reset`]];
  }
  if (!Object.keys(v).length) fail("至少給 --five-hour 或 --weekly（已用 %）");
  writeClaude(v);
  console.log(`已寫入 ${aiUsageFile()}`);
} else if (cmd === "gemini") {
  const agy = process.env.AGY_BIN ?? path.join(os.homedir(), ".local", "bin", "agy.exe");
  const cwd = path.join(os.tmpdir(), "kbs-gemini-empty");
  fs.mkdirSync(cwd, { recursive: true });
  const r = spawnSync(agy, ["usage"], { cwd, encoding: "utf8", timeout: 60_000 });
  if (!writeGemini(parseUsage(r.stdout ?? ""))) fail("讀不到 Gemini 額度（agy usage 格式變了或沒登入），沒有寫入");
  console.log(`已寫入 ${aiUsageFile()}`);
} else if (cmd === "show") {
  console.log(JSON.stringify(readAiUsage(), null, 2));
} else {
  fail("用法：node scripts/ai-usage.js claude|gemini|show（說明在檔案開頭）");
}
