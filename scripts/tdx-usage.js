// 印 TDX 每天、每支 API 的呼叫次數、傳輸量（MB）與估算點數（2026-12-13）。CommonJS。
//   node scripts/tdx-usage.js [--days 7] [--file <路徑>]
// 資料：logs/tdx-usage.json（網站與 build 腳本每次打 TDX 都記，見 scripts/lib/tdx-usage.js）。LOGS_DIR 可換資料夾。
// 點數＝舊 PTX 的算法：動態 1 點／千次、靜態 2 點／千次、傳輸 2 點／GB。分不出動態靜態，所以給「低～高」範圍。
// 估算，以 TDX 會員中心為準。
const fs = require("node:fs");
const { twDate } = require("./lib/tw-time");
const { defaultLogFile, estimatePoints } = require("./lib/tdx-usage");

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const days = Math.max(1, Number(opt("days", "7")) || 7);
const file = opt("file", defaultLogFile());

let all;
try {
  all = JSON.parse(fs.readFileSync(file, "utf8"));
} catch {
  console.log(`還沒有紀錄（${file} 不存在或壞掉）。網站與 build 腳本打過 TDX 之後才會有。`);
  process.exit(0);
}

const mb = (b) => (b / 1024 / 1024).toFixed(2);
const pts = (c, b) => {
  const { low, high } = estimatePoints(c, b);
  return `${low.toFixed(3)}～${high.toFixed(3)}`;
};
const statusText = (s) =>
  Object.entries(s)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, n]) => `${k}×${n}`)
    .join(" ");

const cutoff = twDate(Date.now() - (days - 1) * 86400_000);
const keys = Object.keys(all)
  .filter((d) => d >= cutoff)
  .sort();
if (keys.length === 0) {
  console.log(`最近 ${days} 天（${cutoff} 起）沒有紀錄。`);
  process.exit(0);
}

let totC = 0;
let totB = 0;
for (const day of keys) {
  const rows = Object.values(all[day]).sort((a, b) => b.calls - a.calls);
  const c = rows.reduce((n, r) => n + r.calls, 0);
  const b = rows.reduce((n, r) => n + r.bytes, 0);
  totC += c;
  totB += b;
  console.log(`\n${day}  共 ${c} 次、${mb(b)} MB、估 ${pts(c, b)} 點`);
  for (const r of rows) {
    console.log(`  ${String(r.calls).padStart(6)} 次 ${mb(r.bytes).padStart(8)} MB  ${r.source.padEnd(28)} ${r.path}  [${statusText(r.status)}]`);
  }
}
console.log(`\n合計 ${keys.length} 天：${totC} 次、${mb(totB)} MB、估 ${pts(totC, totB)} 點（估算，以 TDX 會員中心為準；低＝全當動態、高＝全當靜態）`);
