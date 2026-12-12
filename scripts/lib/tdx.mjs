// 腳本用的 TDX 小用戶端（2026-12-03）：build-thsr-timetable.mjs、build-intercity-bus.mjs 共用。
// 網站執行時用的是 src/shared/tdx/client.ts（同樣的做法，多了記憶體快取）。
// 金鑰讀 .env.local 的 TDX_CLIENT_ID／TDX_CLIENT_SECRET（從腳本位置往上找，worktree 也找得到正式站那份）；
// 金鑰、token 都不印出來、不寫檔。限流：這把金鑰每分鐘 5 次（2026-12-03 實測），收到 429 就照 retry-after 睡到可以再打（最多等 5 次）。
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import usageLib from "./tdx-usage.js";

// 用量紀錄（2026-12-13）：每次送出請求（含重試、token）記一筆，程序結束寫 logs/tdx-usage.json；來源 script:<腳本檔名>。只記路徑，不記金鑰與查詢字串
const { createRecorder, defaultLogFile, savingActive, SAVING_UNTIL, TOKEN_PATH } = usageLib;
const usage = createRecorder({ source: `script:${path.basename(process.argv[1] ?? "node").replace(/\.[cm]?[jt]s$/, "")}`, file: defaultLogFile });

const ROOT = path.join(import.meta.dirname, "..", "..");
const BASE = "https://tdx.transportdata.tw";

function findEnv() {
  for (let dir = ROOT, i = 0; i < 6; i++, dir = path.dirname(dir)) {
    const f = path.join(dir, ".env.local");
    if (fs.existsSync(f)) return f;
  }
  throw new Error("找不到 .env.local");
}

let token = null;
let last = 0;

async function getToken() {
  if (token) return token;
  const env = Object.fromEntries(
    fs
      .readFileSync(findEnv(), "utf8")
      .split(/\r?\n/)
      .filter((l) => /^TDX_/.test(l))
      .map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).replace(/^["']|["']$/g, "")]),
  );
  if (!env.TDX_CLIENT_ID || !env.TDX_CLIENT_SECRET) throw new Error("缺 TDX_CLIENT_ID／TDX_CLIENT_SECRET");
  const res = await fetch(`${BASE}/auth/realms/TDXConnect/protocol/openid-connect/token`, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.TDX_CLIENT_ID, client_secret: env.TDX_CLIENT_SECRET }),
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  usage.record({ path: TOKEN_PATH, status: res.status, bytes: Buffer.byteLength(text) });
  if (!res.ok) throw new Error(`TDX token HTTP ${res.status}`);
  token = JSON.parse(text).access_token;
  return token;
}

/** GET https://tdx.transportdata.tw/api/basic{p}（p 例：/v2/Rail/THSR/GeneralTimetable），回傳解析後的 JSON */
export async function tdxGet(p, { timeoutMs = 120_000, tries = 6 } = {}) {
  // 省點數（2026-12-13，數字與原因在 scripts/lib/tdx-usage.js）：到期日前，或本月用量已達上限，直接結束、沿用現有資料檔（exit 0＝「沒有變動」）。
  // 手動要打就 TDX_FORCE=1。1/1 之後自動恢復（本月上限仍然有效）
  if (process.env.TDX_OFFLINE === "1") {
    console.log(`[tdx] TDX_OFFLINE=1：跳過 ${p.split("?")[0]} 的 TDX 呼叫`);
    process.exit(0);
  }
  if (!process.env.TDX_FORCE && (savingActive() || usage.capReached())) {
    console.log(`[tdx] 省點數模式（到 ${SAVING_UNTIL}，或本月用量已達上限）：跳過 ${p.split("?")[0]} 的 TDX 呼叫，沿用現有資料檔。要強制請設 TDX_FORCE=1`);
    process.exit(0);
  }
  const url = `${BASE}/api/basic${p}${p.includes("?") ? "&" : "?"}%24format=JSON`;
  for (let i = 1; ; i++) {
    const wait = last + 300 - Date.now();
    if (wait > 0) await sleep(wait);
    last = Date.now();
    const tk = await getToken();
    let res;
    try {
      res = await fetch(url, { headers: { authorization: `Bearer ${tk}` }, signal: AbortSignal.timeout(timeoutMs) });
    } catch (e) {
      usage.record({ path: p, status: 0 });
      throw e;
    }
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      usage.record({ path: p, status: res.status, bytes: buf.length });
      return JSON.parse(buf.toString("utf8"));
    }
    usage.record({ path: p, status: res.status, headers: res.headers });
    if (res.status === 401) token = null;
    if (i >= tries || ![401, 429, 500, 502, 503, 504].includes(res.status)) throw new Error(`TDX ${p.split("?")[0]}: HTTP ${res.status}`);
    const ra = Number(res.headers.get("retry-after")) || 0;
    await sleep(res.status === 429 ? (ra + 1) * 1000 : 800 * i);
  }
}
