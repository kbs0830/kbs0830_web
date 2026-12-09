// 改標題／描述前後的 Search Console 點擊率比對（2026-12-09）。CommonJS。邏輯在 scripts/lib/ctr-review.js。
// 後台「CTR 追蹤」待辦（每批 GSC 優化一筆）到期時跑這支，把結果 todo say／done 回去。
//
//   node scripts/ctr-review.js --change 2026-12-09 --pages /airports,/airports/khh,/tools/taiwan-fukuoka,/tools/csp
//   node scripts/ctr-review.js --change 2026-12-08 --pages "/tools/japan-month*,/ja/tools/japan-month*" --days 14 --queries 5
//   node scripts/ctr-review.js … --json
//
// --change  改上線的那一天（台灣日期；這天本身不算）
// --pages   逗號分隔；結尾 * ＝前綴（整組月份頁、城市天氣頁）
// --days    前後各幾天，預設 14（GSC 晚約 3 天，改完 17 天後才有完整的後 14 天；不夠會照實際天數比並提醒）
// --queries 每頁列前 N 個搜尋字（照曝光），看標題有沒有對到想要的字。預設 0
// 每頁一行＋全部合計。結論只有三種：樣本太小／看不出差別／上升或下降（z 檢定 95%），不要把「看不出差別」寫成有效。

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { windows, sumRange, zScore, verdict, topQueries } = require("./lib/ctr-review.js");

const argv = process.argv.slice(2);
const val = (f, d) => {
  const i = argv.indexOf(`--${f}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith("--") ? argv[i + 1] : d;
};
const change = val("change");
const pages = (val("pages") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
const n = Number(val("days", "14"));
const nq = Number(val("queries", "0"));
if (!/^\d{4}-\d{2}-\d{2}$/.test(change ?? "") || !pages.length) {
  console.error("用法：node scripts/ctr-review.js --change YYYY-MM-DD --pages /a,/b,/c* [--days 14] [--queries 5] [--json]");
  process.exit(1);
}

// worktree 沒有 data/：用正式站那份
let repo = process.cwd();
try {
  repo = path.dirname(path.resolve(execFileSync("git", ["rev-parse", "--git-common-dir"], { encoding: "utf8" }).trim()));
} catch {}
const dir = [path.join(process.cwd(), "data", "search-console-daily"), path.join(repo, "data", "search-console-daily")].find((d) => fs.existsSync(d));
if (!dir) {
  console.error("找不到 data/search-console-daily（只在桌機）");
  process.exit(1);
}
const files = fs.readdirSync(dir).filter((f) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const last = files.at(-1).slice(0, 10);
const { before, after } = windows(change, n, last);
const days = files
  .filter((f) => f.slice(0, 10) >= before.from && f.slice(0, 10) <= after.to)
  .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), "utf8")));

const rows = [...pages.map((p) => ({ label: p, patterns: [p] })), ...(pages.length > 1 ? [{ label: "（合計）", patterns: pages }] : [])].map((r) => {
  const b = sumRange(days, r.patterns, before);
  const a = sumRange(days, r.patterns, after);
  return {
    ...r,
    before: b,
    after: a,
    z: zScore(b, a),
    verdict: verdict(b, a),
    queries: nq && r.patterns.length === 1 ? { before: topQueries(days, r.patterns, before, nq), after: topQueries(days, r.patterns, after, nq) } : undefined,
  };
});

if (argv.includes("--json")) {
  console.log(JSON.stringify({ change, before, after, lastAvailable: last, rows }, null, 2));
  process.exit(0);
}

const pct = (x) => `${(x * 100).toFixed(2)}%`;
const s = (st) => `${String(st.clicks).padStart(4)} 點／${String(st.impressions).padStart(6)} 曝光 ${pct(st.ctr).padStart(7)} 排名 ${st.position ? st.position.toFixed(1).padStart(5) : "    -"}`;
console.log(`改上線：${change}（不算）｜前 ${before.from}～${before.to}｜後 ${after.from}～${after.to}｜資料到 ${last}`);
const afterDays = rows[0]?.after.days ?? 0;
if (afterDays < n) console.log(`⚠️ 後段只有 ${afterDays} 天（要 ${n} 天）——GSC 晚約 3 天，${n + 3} 天後再跑一次才是完整比對`);
if (afterDays <= 0) process.exit(0);
for (const r of rows) {
  console.log(`\n${r.label}`);
  console.log(`  前 ${s(r.before)}`);
  console.log(`  後 ${s(r.after)}`);
  const dctr = (r.after.ctr - r.before.ctr) * 100;
  const dpos = r.after.position && r.before.position ? r.after.position - r.before.position : 0;
  console.log(`  差 點擊率 ${dctr >= 0 ? "+" : ""}${dctr.toFixed(2)} 個百分點、排名 ${dpos > 0 ? "+" : ""}${dpos.toFixed(1)}（負＝變前面）→ ${r.verdict}`);
  if (r.queries) {
    const fmt = (q) => `${q.query}（${q.clicks}/${q.impressions}）`;
    console.log(`  前的搜尋字：${r.queries.before.map(fmt).join("、") || "（沒有）"}`);
    console.log(`  後的搜尋字：${r.queries.after.map(fmt).join("、") || "（沒有）"}`);
  }
}
