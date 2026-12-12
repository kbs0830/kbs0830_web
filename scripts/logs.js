// 查伺服器的結構化 log（2026-12-13）。CommonJS。
//   node scripts/logs.js errors   [-n 30] [--since 24h]     最近 N 筆錯誤：對外請求失敗、快取退回舊資料、5xx、例外、不正常的結束／被砍、errors.log
//   node scripts/logs.js hosts    [--since 24h]             每個對外主機：次數、失敗率、p50／p95 耗時、收到多少、錯誤類型、狀態碼
//   node scripts/logs.js host <主機片段> [--since 24h]      某主機各路徑＋最近 10 筆失敗（例：host open-meteo、host tdx）
//   node scripts/logs.js health   [--since 6h] [--bucket 30m]  前門／worker 每格最大的 rss、heap、event loop 延遲、handle 數，加上啟動／結束事件
//   node scripts/logs.js requests [--since 24h]             請求彙總（總數、4xx／5xx、慢請求）、最常 5xx 的路由、最慢的請求
// 共用：--dir <logs 資料夾>（測試站：%USERPROFILE%\.kbs-test-servers\<port>\logs 之類，test-server.js list 看得到；預設 LOGS_DIR，
//   沒有就從腳本位置往上找有 .env.local 的資料夾＝正式站）、--json 輸出原始結果。
// 資料：logs/outbound/、logs/health/、logs/requests/（YYYY-MM-DD.jsonl，台灣日期，留 14 天）。寫的人：src/shared/server/outbound-log.ts、
//   scripts/lib/proc-health.js、scripts/lib/request-log.js。時間顯示為台灣時間。
"use strict";
const fs = require("node:fs");
const path = require("node:path");
const q = require("./lib/logs-query");

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.findIndex((a) => a === `--${name}` || (name === "n" && a === "-n"));
  return i >= 0 && args[i + 1] ? args[i + 1] : def;
};
const flag = (name) => args.includes(`--${name}`);
const positional = args.filter((a, i) => !a.startsWith("-") && !(i > 0 && args[i - 1].startsWith("-") && args[i - 1] !== "--json"));
const cmd = positional[0] || "errors";

function defaultDir() {
  if (process.env.LOGS_DIR) return process.env.LOGS_DIR;
  const root = path.join(__dirname, "..");
  for (let dir = root, i = 0; i < 6; i++, dir = path.dirname(dir)) {
    if (fs.existsSync(path.join(dir, ".env.local"))) return path.join(dir, "logs");
  }
  return path.join(root, "logs");
}
const dir = opt("dir", defaultDir());
const asJson = flag("json");

const tw = (t) => new Date(Date.parse(t) + 8 * 3600_000).toISOString().slice(5, 19).replace("T", " ");
const pct = (x) => `${(x * 100).toFixed(1)}%`;
const kb = (b) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)}MB` : `${(b / 1024).toFixed(1)}KB`);
const counts = (o) =>
  Object.entries(o)
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${k}×${n}`)
    .join(" ");
const out = (obj, print) => (asJson ? console.log(JSON.stringify(obj, null, 2)) : print());

const sinceDefault = cmd === "health" ? "6h" : "24h";
const sinceMs = q.parseDuration(opt("since", sinceDefault), 24 * 3600_000);
const since = Date.now() - sinceMs;
const read = (sub) => q.readJsonlDir(path.join(dir, sub), since);
const head = (what) => console.log(`${what}（${dir}，近 ${opt("since", sinceDefault)}）`);

if (cmd === "errors") {
  const n = Number(opt("n", "30")) || 30;
  const list = q.recentErrors({ outbound: read("outbound"), requests: read("requests"), health: read("health"), errors: q.readErrorsLog(path.join(dir, "errors.log"), since) }, n);
  out(list, () => {
    head(`最近 ${n} 筆錯誤`);
    if (!list.length) console.log("  （沒有）");
    for (const e of list) console.log(`  ${tw(e.t)}  ${e.src.padEnd(10)} ${e.text}`);
  });
} else if (cmd === "hosts") {
  const stats = q.hostStats(read("outbound"));
  out(stats, () => {
    head("對外請求，依主機");
    if (!stats.length) return console.log("  （沒有紀錄：logs/outbound/ 是 2026-12-13 起才有，只有正式環境的 Next 會寫）");
    console.log(`  ${"主機".padEnd(34)} ${"次數".padStart(6)} ${"失敗".padStart(5)} ${"失敗率".padStart(7)} ${"p50".padStart(6)} ${"p95".padStart(6)} ${"收到".padStart(8)}  錯誤／狀態碼`);
    for (const h of stats)
      console.log(
        `  ${h.host.padEnd(34)} ${String(h.n).padStart(6)} ${String(h.fails).padStart(5)} ${pct(h.failRate).padStart(7)} ${`${h.p50}ms`.padStart(6)} ${`${h.p95}ms`.padStart(6)} ${kb(h.bytes).padStart(8)}  ${counts(h.errs)}${Object.keys(h.errs).length ? " ｜ " : ""}${counts(h.st)}`,
      );
  });
} else if (cmd === "host") {
  const name = positional[1];
  if (!name) {
    console.log("用法：node scripts/logs.js host <主機片段>（例：open-meteo）");
    process.exit(1);
  }
  const d = q.hostDetail(read("outbound"), name);
  out(d, () => {
    head(`對外請求：${d.hosts.join("、") || name}`);
    if (!d.paths.length) return console.log("  （沒有紀錄）");
    for (const p of d.paths) console.log(`  ${p.path.padEnd(60)} ${String(p.n).padStart(5)} 次  失敗 ${p.fails}  p50 ${p.p50}ms  p95 ${p.p95}ms  ${kb(p.bytes)}`);
    console.log("  最近的失敗：");
    if (!d.failures.length) console.log("    （沒有）");
    for (const f of d.failures) console.log(`    ${tw(f.t)} ${f.m} ${f.path} → ${f.st || "-"} ${f.err}${f.code ? `(${f.code})` : ""} ${f.ms}ms${f.key ? ` [${f.key}]` : ""}${f.msg ? ` ${f.msg}` : ""}`);
  });
} else if (cmd === "health") {
  const bucket = q.parseDuration(opt("bucket", "30m"), 30 * 60_000);
  const s = q.healthSummary(read("health"), bucket);
  out(s, () => {
    head("程序健康（每格取最大值）");
    if (!s.series.length && !s.events.length) return console.log("  （沒有紀錄）");
    for (const ser of s.series) {
      console.log(`  ── ${ser.who}`);
      console.log(`     ${"時間".padEnd(14)} ${"rss".padStart(7)} ${"heap".padStart(7)} ${"elu p99".padStart(8)} ${"elu max".padStart(8)} ${"忙碌".padStart(6)} ${"handles".padStart(7)}`);
      for (const b of ser.buckets)
        console.log(
          `     ${tw(new Date(b.t).toISOString()).padEnd(14)} ${`${b.rss}MB`.padStart(7)} ${`${b.heap}MB`.padStart(7)} ${`${b.p99}ms`.padStart(8)} ${`${b.max}ms`.padStart(8)} ${pct(b.util).padStart(6)} ${String(b.handles).padStart(7)}${b.inflight ? `  in-flight ${b.inflight}` : ""}`,
        );
    }
    console.log("  事件：");
    if (!s.events.length) console.log("    （沒有）");
    for (const e of s.events) {
      const who = `${e.role}${e.slot ? ` ${e.slot}` : ""} pid ${e.pid}`;
      const rest =
        e.ev === "start" ? `node ${e.node}${e.prev ? (e.prev.clean ? `；上次正常結束（${e.prev.reason}）` : `；上次 pid ${e.prev.pid} 沒有正常結束，最後活著 ${tw(e.prev.lastSeen)}`) : ""}`
        : e.ev === "exit" ? `code ${e.code}（${e.reason}），活了 ${e.up} 秒`
        : e.ev === "worker-ready" ? `${e.slot} pid ${e.wpid} 開好（${e.ms}ms）`
        : e.ev === "worker-exit" ? `${e.slot} pid ${e.wpid} 結束（${e.as}，${e.code}，活了 ${e.up} 秒）`
        : String(e.err ?? "").split("\n").slice(0, 2).join(" | ");
      console.log(`    ${tw(e.t)} ${who} ${e.ev} ${rest}`);
    }
  });
} else if (cmd === "requests") {
  const r = q.requestSummary(read("requests"));
  out(r, () => {
    head("請求");
    const t = r.total;
    console.log(`  共 ${t.n} 個：2xx ${t.s2}、3xx ${t.s3}、4xx ${t.s4}、5xx ${t.s5}；慢（>2 秒）${t.slow}；非瀏覽器 ${t.bot}；每分鐘 p95 最高 ${t.p95max}ms、單筆最慢 ${t.max}ms`);
    console.log("  最常 5xx 的路由：" + (r.errorRoutes.length ? r.errorRoutes.map(([k, n]) => `${k}×${n}`).join("、") : "（沒有）"));
    console.log("  最慢的請求：");
    if (!r.slowest.length) console.log("    （沒有）");
    for (const o of r.slowest) console.log(`    ${tw(o.t)} ${o.m} ${o.route} → ${o.st} ${o.ms}ms${o.bot ? " bot" : ""}`);
  });
} else {
  console.log("用法：node scripts/logs.js errors|hosts|host <主機>|health|requests [--since 24h] [--dir <logs>] [--json]");
  process.exit(1);
}
