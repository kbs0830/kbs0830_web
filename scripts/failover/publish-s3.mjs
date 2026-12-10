// 把備援資料夾（build-bundle.mjs 的輸出）同步到 S3 bucket。沒有 AWS CLI／SDK 依賴（見 sigv4.mjs）。
//
// 用法：
//   node scripts/failover/publish-s3.mjs --slot <build 目錄> [--dry-run] [--force] [--min-interval-hours 6] [--keep]
//   node scripts/failover/publish-s3.mjs --bundle <已經產生好的資料夾> [--dry-run] ...
//   --dry-run  完全不連 AWS、不需要金鑰：只算「如果 bucket 是空的，會傳多少檔、多少位元組（壓縮後）」
//   --force    允許一次刪掉超過一半的舊物件（預設拒絕，防止 bundle 壞掉時把備份整份清空）
//   --min-interval-hours N  距離上次成功發佈不到 N 小時就略過（每次 build 的 HTML 都不同，全部重傳約 100 MB 壓縮後，不要每次部署都推）
// 金鑰（.env.local 或環境變數；值絕不印出來）：
//   AWS_FAILOVER_ACCESS_KEY_ID／AWS_FAILOVER_SECRET_ACCESS_KEY／AWS_FAILOVER_BUCKET／AWS_FAILOVER_REGION（沒設用 ap-northeast-1）
//   沒設金鑰就什麼都不做（exit 3，印缺哪幾個變數名稱），跟 cloudflare-config.ps1 對 token 的做法一樣。
// 流程：列出 bucket → 只傳「內容有變」的檔（ETag＝壓縮後內容的 MD5；_next/static 檔名帶 hash，幾乎都跳過）→
//       全部傳完才刪 bucket 裡多出來的舊檔 → 最後才寫 failover-manifest.json（它是「這一版完整了」的標記）。
// 文字檔（html／js／css／json／svg…）用 gzip 存、帶 Content-Encoding: gzip：S3 流量小 6 倍；Worker 的 fetch 會自動解壓。
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import crypto from "node:crypto";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { s3Delete, s3List, s3Put } from "./s3.mjs";
import { buildBundle } from "./build-bundle.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST = "failover-manifest.json";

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

/** 讀檔→（需要的話）壓縮→算 MD5。回傳 { body, md5, encoding } */
export function prepareObject(file, key) {
  const raw = fs.readFileSync(file);
  const gz = GZIP.has(path.extname(key).toLowerCase());
  const body = gz ? zlib.gzipSync(raw, { level: 6, mtime: 0 }) : raw; // mtime: 0 → 同樣內容每次壓出同樣位元組，ETag 才比得出「沒變」
  return { body, md5: crypto.createHash("md5").update(body).digest("hex"), encoding: gz ? "gzip" : undefined };
}

/**
 * 發佈。cfg＝s3.mjs 的設定（bucket、region、accessKeyId、secretAccessKey、endpoint?、fetchImpl?）。
 * dryRun：不連網，當作 bucket 是空的。
 */
export async function publishBundle({ dir, cfg, dryRun = false, force = false, concurrency = 8, log = () => {} }) {
  const keys = [...walk(dir)].filter((k) => k !== MANIFEST).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  const existing = dryRun ? new Map() : await s3List(cfg);
  const plan = { upload: [], skip: 0, bytesUpload: 0, bytesStored: 0 };
  const prepared = new Map();
  for (const key of keys) {
    const p = prepareObject(path.join(dir, key), key);
    plan.bytesStored += p.body.length;
    const old = existing.get(key);
    if (old && old.etag === p.md5) plan.skip++;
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
    await s3Put(cfg, key, p.body, {
      contentType: contentTypeOf(key),
      contentEncoding: p.encoding,
      cacheControl: key.startsWith("_next/static/") ? "public, max-age=31536000, immutable" : "no-store",
    });
    prepared.delete(key); // 傳完就放掉記憶體
    if (++done % 200 === 0) log(`已上傳 ${done}／${plan.upload.length}`);
  });
  // 全部傳完才刪舊的：中途失敗的話 bucket 還是「舊版完整＋新版一部分」，不會缺頁
  await pool(stale, concurrency, async (key) => {
    await s3Delete(cfg, key);
    report.deleted++;
  });
  const manifest = fs.existsSync(path.join(dir, MANIFEST)) ? fs.readFileSync(path.join(dir, MANIFEST)) : Buffer.from("{}");
  await s3Put(cfg, MANIFEST, manifest, { contentType: "application/json; charset=utf-8", cacheControl: "no-store" });
  return report;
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
    console.error("用法：node scripts/failover/publish-s3.mjs --slot <build 目錄> | --bundle <資料夾> [--dry-run] [--force] [--min-interval-hours N] [--keep]");
    process.exit(2);
  }

  const env = loadEnv();
  const names = ["AWS_FAILOVER_ACCESS_KEY_ID", "AWS_FAILOVER_SECRET_ACCESS_KEY", "AWS_FAILOVER_BUCKET"];
  const missing = names.filter((n) => !env[n]);
  if (!dryRun && missing.length) {
    console.log(`skipped：.env.local 缺 ${missing.join("、")}（只列變數名稱）`);
    process.exit(3);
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
      console.error("bundle 超過 Pages／S3 之外的自訂限制，中止");
      process.exit(1);
    }
  }
  try {
    const cfg = { bucket: env.AWS_FAILOVER_BUCKET, region: env.AWS_FAILOVER_REGION || "ap-northeast-1", accessKeyId: env.AWS_FAILOVER_ACCESS_KEY_ID, secretAccessKey: env.AWS_FAILOVER_SECRET_ACCESS_KEY };
    const t = Date.now();
    const rep = await publishBundle({ dir, cfg, dryRun, force: args.includes("--force"), log: (m) => console.log(m) });
    console.log(JSON.stringify({ ...rep, seconds: Math.round((Date.now() - t) / 1000) }, null, 2));
    if (!dryRun && sf) fs.writeFileSync(sf, JSON.stringify({ at: new Date().toISOString(), commit, ...rep }, null, 2));
  } finally {
    if (tmp && !args.includes("--keep")) fs.rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((e) => {
    console.error(String(e?.message ?? e).replace(/AKIA[0-9A-Z]{16}/g, "AKIA…")); // 錯誤訊息裡萬一有金鑰 ID 也不印出來
    process.exit(1);
  });
}
