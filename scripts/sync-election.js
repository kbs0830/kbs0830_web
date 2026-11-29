"use strict";
// 把選舉分析專案（election-analysis）匯出的 JSON 複製到 public/election/。
// 用法：node scripts/sync-election.js [來源資料夾]
//   來源預設是 %ELECTION_DIST%，沒設就找 ~/Desktop/election-analysis/dist/election（先在那邊跑 python src/export_json.py）。
// 只複製固定的 10 個檔，並檢查每個都是合法 JSON，壞了就整批不動。

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const FILES = ["geo-county", "geo-town", "m", "p", "l", "c", "v", "ref", "nominal", "meta"];
const src = process.argv[2] || process.env.ELECTION_DIST || path.join(os.homedir(), "Desktop", "election-analysis", "dist", "election");
const dest = path.join(__dirname, "..", "public", "election");

const loaded = FILES.map((name) => {
  const file = path.join(src, `${name}.json`);
  if (!fs.existsSync(file)) throw new Error(`找不到 ${file}（先在 election-analysis 跑 python src/export_json.py）`);
  const text = fs.readFileSync(file, "utf8");
  JSON.parse(text);
  return { name, text };
});

fs.mkdirSync(dest, { recursive: true });
for (const { name, text } of loaded) fs.writeFileSync(path.join(dest, `${name}.json`), text);
const kb = Math.round(loaded.reduce((a, f) => a + Buffer.byteLength(f.text), 0) / 1024);
console.log(`已複製 ${loaded.length} 個檔（${kb} KB）到 ${dest}`);
