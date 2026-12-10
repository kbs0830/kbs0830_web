// 把備援資料夾（build-bundle.mjs 的輸出）同步到 Azure Blob 容器。沒有 Azure CLI／SDK 依賴（見 azure-blob.mjs）。
//
// 用法：
//   node scripts/failover/publish-azure.mjs --slot <build 目錄> [--dry-run] [--force] [--min-interval-hours 6] [--keep]
//   node scripts/failover/publish-azure.mjs --bundle <已經產生好的資料夾> [--dry-run] ...
//   --dry-run  完全不連 Azure、不需要 SAS：只算「如果容器是空的，會傳多少檔、多少位元組（壓縮後）」
//   --force    允許一次刪掉超過一半的舊物件（預設拒絕，防止 bundle 壞掉時把備份整份清空）
//   --min-interval-hours N  距離上次成功發佈不到 N 小時就略過（每次 build 的 HTML 都不同，全部重傳約 100 MB 壓縮後，不要每次部署都推）
// 設定（.env.local 或環境變數；SAS 的值絕不印出來）：
//   AZURE_FAILOVER_ACCOUNT      儲存體帳戶名稱
//   AZURE_FAILOVER_CONTAINER    容器名稱
//   AZURE_FAILOVER_WRITE_SAS    寫入用 SAS token（容器層級；權限 r a c w d l）
//   AZURE_FAILOVER_READ_SAS     （選填）唯讀 SAS：跟放在 Cloudflare Worker 上的同一組；有填的話發佈完會用它讀一次 manifest，確認 Worker 讀得到、並提醒快到期
//   沒設就什麼都不做（exit 3，只印缺哪幾個變數名稱），跟 cloudflare-config.ps1 對 token 的做法一樣。
// 流程：列出容器 → 只傳「內容有變」的檔（比對 Content-MD5＝壓縮後內容的 MD5；_next/static 檔名帶 hash，幾乎都跳過）→
//       全部傳完才刪容器裡多出來的舊檔 → 最後才寫 failover-manifest.json（它是「這一版完整了」的標記）。
// 文字檔（html／js／css／json／svg…）用 gzip 存、帶 Content-Encoding: gzip：流量小 6 倍；Worker 的 fetch 會自動解壓。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { azDelete, azFetch, azList, azPut, parseSas, redact } from "./azure-blob.mjs";
import { buildBundle } from "./build-bundle.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = "failover-manifest.json";
const WARN_DAYS = 30;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".pdf": "application/pdf",
  ".wasm": "application/wasm",
  ".onnx": "application/octet-stream",
  ".map": "application/json",
};
const GZIP = new Set([".html", ".js", ".mjs", ".css", ".json", ".webmanifest", ".txt", ".xml", ".svg", ".map"]);

export function contentTypeOf(key) {
  return TYPES[path.extname(key).toLowerCase()] ?? "application/octet-stream";
}

function* walk(dir, base = dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) yield* walk(p, base);
    else yield path.relative(base, p).replaceAll("\\", "/");
  }
}

async function pool(items, n, fn) {
  let i = 0;
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) await fn(items[i++]);
  });
  await Promise.all(workers);
}

/** 讀檔→（需要的話）壓縮→算 MD5（base64，跟 Azure 列表裡的 Content-MD5 同格式）。回傳 { body, md5, encoding } */
export function prepareObject(file, key) {
  const raw = fs.readFileSync(file);
  const gz = GZIP.has(path.extname(key).toLowerCase());
  const body = gz ? zlib.gzipSync(raw, { level: 6, mtime: 0 }) : raw; // mtime: 0 → 同樣內容每次壓出同樣位元組，MD5 才比得出「沒變」
  return { body, md5: crypto.createHash("md5").update(body).digest("base64"), encoding: gz ? "gzip" : undefined };
}

/**
 * 發佈。cfg＝azure-blob.mjs 的設定（account、container、sas、endpoint?、fetchImpl?）。
 * dryRun：不連網，當作容器是空的。
 */
export async function publishBundle({ dir, cfg, dryRun = false, force = false, concurrency = 8, log = () => {} }) {
  const keys = [...walk(dir)].filter((k) => k !== MANIFEST).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const existing = dryRun ? new Map() : await azList(cfg);
  const plan = { upload: [], skip: 0, bytesUpload: 0, bytesStored: 0 };
  const prepared = new Map();
  for (const key of keys) {
    const p = prepareObject(path.join(dir, key), key);
    plan.bytesStored += p.body.length;
    const old = existing.get(key);
    if (old && old.md5 === p.md5) plan.skip++;
    else {
      plan.upload.push(key);
      plan.bytesUpload += p.body.length;
      prepared.set(key, p);
    }
  }
  const keep = new Set([...keys, MANIFEST]);
  const stale = [...existing.keys()].filter((k) => !keep.has(k));
  if (!force && existing.size > 20 && stale.length > existing.size / 2) {
    throw new Error(`要刪的舊物件太多（${stale.length}／${existing.size}），拒絕執行；確定的話加 --force`);
  }
  const report = { files: keys.length, upload: plan.upload.length, skipped: plan.skip, stale: stale.length, bytesUpload: plan.bytesUpload, bytesStored: plan.bytesStored, dryRun, deleted: 0 };
  if (dryRun) return report;

  let done = 0;
  await pool(plan.upload, concurrency, async (key) => {
    const p = prepared.get(key);
    await azPut(cfg, key, p.body, {
      contentType: contentTypeOf(key),
      contentEncoding: p.encoding,
      cacheControl: key.startsWith("_next/static/") ? "public, max-age=31536000, immutable" : "no-store",
      md5: p.md5,
    });
    prepared.delete(key); // 傳完就放掉記憶體
    if (++done % 200 === 0) log(`已上傳 ${done}／${plan.upload.length}`);
  });
  // 全部傳完才刪舊的：中途失敗的話容器還是「舊版完整＋新版一部分」，不會缺頁
  await pool(stale, concurrency, async (key) => {
    await azDelete(cfg, key);
    report.deleted++;
  });
  const manifest = fs.existsSync(path.join(dir, MANIFEST)) ? fs.readFileSync(path.join(dir, MANIFEST)) : Buffer.from("{}");
  await azPut(cfg, MANIFEST, manifest, { contentType: "application/json; charset=utf-8", cacheControl: "no-store" });
  return report;
}

/**
 * 檢查 SAS 本身（不連網）：回傳 { errors: [...], warnings: [...] }，訊息只寫欄位名稱與日期，不含 token。
 * need：這組 SAS 至少要有的權限字母；now：目前時間。
 */
export function checkSas(sas, { label, need, now = new Date() }) {
  const info = parseSas(sas);
  const errors = [];
  const warnings = [];
  if (!info.hasSignature) errors.push(`${label}：看起來不是 SAS token（沒有 sig=）。請貼「Blob SAS token」那一欄，不是帳戶金鑰或連線字串`);
  if (info.resource && info.resource !== "c") errors.push(`${label}：範圍不是整個容器（sr=${info.resource}）。要在「容器」的 Shared access tokens 頁產生，不是單一檔案`);
  const missing = [...need].filter((c) => !info.permissions.includes(c));
  if (info.permissions && missing.length) errors.push(`${label}：權限少了 ${missing.join("")}（目前 ${info.permissions}）`);
  if (info.expires) {
    const days = Math.floor((info.expires.getTime() - now.getTime()) / 86_400_000);
    if (days < 0) errors.push(`${label}：已在 ${info.expires.toISOString().slice(0, 10)} 到期，請重新產生`);
    else if (days < WARN_DAYS) warnings.push(`${label}：${info.expires.toISOString().slice(0, 10)} 到期（剩 ${days} 天），請提早重新產生`);
  } else {
    warnings.push(`${label}：讀不到到期日（沒有 se=），無法提醒到期`);
  }
  return { errors, warnings, expires: info.expires };
}

// ───────────── CLI ─────────────
function loadEnv() {
  const require = createRequire(import.meta.url);
  const { readEnvFile } = require("../lib/env-file.js");
  const repo = path.resolve(here, "..", "..");
  // 在 worktree（.claude/worktrees/<名字>）裡跑時沒有 .env.local：改用主資料夾（正式站）那份
  const candidates = [path.join(repo, ".env.local"), path.resolve(repo, "..", "..", "..", ".env.local")];
  const file = candidates.find((f) => fs.existsSync(f));
  return { ...(file ? readEnvFile(file) : {}), ...process.env };
}

function stateFile() {
  const repo = path.resolve(here, "..", "..");
  const dataDir = [path.join(repo, "data"), path.resolve(repo, "..", "..", "..", "data")].find((d) => fs.existsSync(d));
  return process.env.FAILOVER_STATE || (dataDir ? path.join(dataDir, "failover-publish.json") : null);
}

async function main() {
  const args = process.argv.slice(2);
  const get = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const dryRun = args.includes("--dry-run");
  const slot = get("--slot");
  let dir = get("--bundle");
  if (!slot && !dir) {
    console.error("用法：node scripts/failover/publish-azure.mjs --slot <build 目錄> | --bundle <資料夾> [--dry-run] [--force] [--min-interval-hours N] [--keep]");
    process.exit(2);
  }

  const env = loadEnv();
  const names = ["AZURE_FAILOVER_ACCOUNT", "AZURE_FAILOVER_CONTAINER", "AZURE_FAILOVER_WRITE_SAS"];
  const missing = names.filter((n) => !env[n]);
  if (!dryRun && missing.length) {
    console.log(`skipped：.env.local 缺 ${missing.join("、")}（只列變數名稱）`);
    process.exit(3);
  }

  const warnings = [];
  let writeExpires = null;
  if (!dryRun) {
    const w = checkSas(env.AZURE_FAILOVER_WRITE_SAS, { label: "AZURE_FAILOVER_WRITE_SAS", need: "rcwdl" });
    if (w.errors.length) {
      console.error(w.errors.join("\n"));
      process.exit(4);
    }
    warnings.push(...w.warnings);
    writeExpires = w.expires;
  }

  const minH = Number(get("--min-interval-hours") ?? 0);
  const sf = stateFile();
  if (!dryRun && minH > 0 && sf && fs.existsSync(sf)) {
    try {
      const last = JSON.parse(fs.readFileSync(sf, "utf8"));
      const ageH = (Date.now() - Date.parse(last.at)) / 3_600_000;
      if (ageH < minH) {
        console.log(`skipped：距離上次發佈 ${ageH.toFixed(1)} 小時，不到 ${minH} 小時`);
        process.exit(0);
      }
    } catch {}
  }

  let tmp = null;
  let commit = "";
  if (slot) {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), "kbs0830-failover-"));
    dir = tmp;
    const r = buildBundle({ slot, out: tmp, publicDir: path.resolve(here, "..", "..", "public") });
    commit = r.commit;
    console.log(`bundle：${r.completePages} 頁、${r.totalFiles} 檔、HTML ${(r.htmlBytes / 1e6).toFixed(0)} MB（commit ${commit.slice(0, 8)}）`);
    if (r.htmlOverLimit.length || !r.withinFileCount) {
      console.error("bundle 超過自訂限制，中止");
      process.exit(1);
    }
  }
  try {
    const cfg = { account: env.AZURE_FAILOVER_ACCOUNT, container: env.AZURE_FAILOVER_CONTAINER, sas: env.AZURE_FAILOVER_WRITE_SAS };
    const t = Date.now();
    const rep = await publishBundle({ dir, cfg, dryRun, force: args.includes("--force"), log: (m) => console.log(m) });
    console.log(JSON.stringify({ ...rep, seconds: Math.round((Date.now() - t) / 1000) }, null, 2));

    // 選填：用「Worker 那組唯讀 SAS」讀一次 manifest，確認它沒過期、沒貼錯（Worker 讀不到的話，備援會變成每頁 502，而且平常沒人看得到）
    if (!dryRun && env.AZURE_FAILOVER_READ_SAS) {
      const r = checkSas(env.AZURE_FAILOVER_READ_SAS, { label: "AZURE_FAILOVER_READ_SAS", need: "r" });
      warnings.push(...r.warnings, ...r.errors);
      if (!r.errors.length) {
        const res = await azFetch({ ...cfg, sas: env.AZURE_FAILOVER_READ_SAS }, { method: "GET", key: MANIFEST }).catch(() => null);
        if (!res || !res.ok) warnings.push(`唯讀 SAS 讀 ${MANIFEST} 失敗（${res ? res.status : "連線錯誤"}）：Cloudflare 上那組也很可能讀不到`);
        await res?.body?.cancel();
      }
    } else if (!dryRun) {
      warnings.push("沒設 AZURE_FAILOVER_READ_SAS：無法確認 Worker 用的唯讀 SAS 還有效（選填）");
    }
    for (const w of warnings) console.log(`⚠️ ${w}`);
    if (!dryRun && sf) fs.writeFileSync(sf, JSON.stringify({ at: new Date().toISOString(), commit, writeSasExpires: writeExpires?.toISOString() ?? null, ...rep }, null, 2));
  } finally {
    if (tmp && !args.includes("--keep")) fs.rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(redact(String(e?.message ?? e))); // 錯誤訊息裡萬一有簽名也不印出來
    process.exit(1);
  });
}
