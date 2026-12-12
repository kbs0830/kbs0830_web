// Google Search Console 週報資料（TODO C4，2026-11-17）。weekly-report.ps1 呼叫，stdout 印一行 JSON。
//
// 抓兩種東西：
//   1. 搜尋成效（Search Analytics API）：最近 7 天的點擊／曝光／平均排名，跟再前 7 天比；前 5 個搜尋字詞、前 5 個頁面
//      Search Console 的資料晚 2～3 天，所以區間是「3 天前往回 7 天」
//   2. 索引狀態（URL Inspection API）：sitemap 裡每個網址逐一查「有沒有被 Google 收錄」
//      ⚠️ API 沒有「已建立索引總數」這個數字（後台的「網頁索引」報表沒開放），只能一頁一頁查；
//      配額每天 2000 次／每分鐘 600 次，sitemap 29 個網址一週查一次綽綽有餘
//
// 認證：Google Cloud 服務帳號的 JSON 金鑰。路徑寫在 .env.local 的 GSC_KEY_FILE（建議放 C:\Users\user\.kbs0830-gsc-key.json，
// 不放 repo 裡）。token 只要 webmasters.readonly，就算 Search Console 給的是「完整」權限，這把金鑰也改不了任何設定。
// 沒設 GSC_KEY_FILE → 印 {"skipped": …}，週報照寄、不顯示這段。
// 為什麼用 Node 不用 PowerShell：JWT 要用 RSA 私鑰簽章，Windows PowerShell 5.1（.NET Framework）讀不了 PEM 格式的私鑰。
//
// 搜尋字詞寄進 otemon 的週報信；2026-11-26（TODO G9）起另外存一份 28 天快取 data/search-console.json（不進 git），只在站長後台 /admin/reports 顯示（可能有人搜本名，那是給站長看的）。
// 手動跑：node scripts\lib\search-console.js

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const REPO = path.resolve(__dirname, "..", "..");
const { twDate } = require("./tw-time.js");
const { readEnvFile } = require("./env-file");
const SITE = "https://kbs0830.com";
const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
// 只有重新提交 sitemap 用（部署後，deploy.ps1 → `node search-console.js --submit-sitemap`）；週報、月報還是唯讀
const WRITE_SCOPE = "https://www.googleapis.com/auth/webmasters";
const TOKEN_URI = "https://oauth2.googleapis.com/token";
// 自己的工具 UA 帶 kbs0830-：raw-traffic.js 不會把抓 sitemap 這次算進「未過濾流量」
const UA = "kbs0830-weekly-report";

// URL Inspection 回的 coverageState 是英文，常見的翻成後台看到的中文
const COVERAGE_ZH = {
  "Submitted and indexed": "已提交並建立索引",
  "Indexed, not submitted in sitemap": "已建立索引（不在 sitemap）",
  "Crawled - currently not indexed": "已檢索 - 尚未建立索引",
  "Discovered - currently not indexed": "已找到 - 尚未建立索引",
  "URL is unknown to Google": "Google 還不知道這個網址",
  "Page with redirect": "頁面會重新導向",
  "Not found (404)": "找不到（404）",
  "Server error (5xx)": "伺服器錯誤（5xx）",
  "Duplicate, Google chose different canonical than user": "重複網頁，Google 選了別的標準網址",
  "Excluded by ‘noindex’ tag": "被 noindex 排除",
};

const b64url = (v) => Buffer.from(v).toString("base64url");

/** 服務帳號換 token 用的 JWT（RS256） */
function signJwt(key, now = Math.floor(Date.now() / 1000), scope = SCOPE) {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(
    JSON.stringify({ iss: key.client_email, scope, aud: key.token_uri || TOKEN_URI, iat: now, exp: now + 3600 }),
  );
  const sig = crypto.sign("RSA-SHA256", Buffer.from(`${header}.${claim}`), key.private_key);
  return `${header}.${claim}.${b64url(sig)}`;
}

/** Search Console 的資源：網域資源（sc-domain:）優先，其次網址前置字元資源；沒驗證過的不算 */
function pickSite(entries) {
  const ok = (entries || []).filter((e) => e.permissionLevel && e.permissionLevel !== "siteUnverifiedUser");
  const hit =
    ok.find((e) => e.siteUrl === "sc-domain:kbs0830.com") || ok.find((e) => /^https:\/\/kbs0830\.com\/?$/.test(e.siteUrl));
  return hit ? hit.siteUrl : null;
}

/** YYYY-MM-DD（UTC）。Search Console 資料晚 2～3 天：本週＝3 天前往回 7 天，前一週再往前 7 天 */
/** 最近 n 天（Search Console 晚 2～3 天，所以到 3 天前）跟再前 n 天；週報 n=7、月報 n=30（`node search-console.js --days 30`） */
function weekRanges(today = new Date(), n = 7) {
  const day = (offset) => {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - offset));
    return d.toISOString().slice(0, 10);
  };
  return { cur: { startDate: day(n + 2), endDate: day(3) }, prev: { startDate: day(2 * n + 2), endDate: day(n + 3) } };
}

function totals(resp) {
  const r = (resp && resp.rows && resp.rows[0]) || {};
  return { clicks: r.clicks || 0, impressions: r.impressions || 0, ctr: r.ctr || 0, position: r.position || 0 };
}

/** 照曝光排、取前 n 個（API 預設照點擊排；新站點擊幾乎都是 0，照點擊排等於亂排） */
function topRows(resp, n = 5) {
  return ((resp && resp.rows) || [])
    .map((r) => ({ key: r.keys[0], clicks: r.clicks, impressions: r.impressions }))
    .sort((a, b) => b.impressions - a.impressions || b.clicks - a.clicks)
    .slice(0, n);
}

/** 每個網址的檢查結果 → 已收錄幾個、各狀態幾個、沒收錄的是哪些 */
function summarizeInspections(results) {
  const states = {};
  let indexed = 0;
  const notIndexed = [];
  for (const r of results) {
    const s = r.error ? "查詢失敗" : COVERAGE_ZH[r.coverageState] || r.coverageState || "未知";
    states[s] = (states[s] || 0) + 1;
    if (r.verdict === "PASS") indexed++;
    else notIndexed.push(r.url.replace(SITE, "") || "/");
  }
  // pages：每頁一筆（後台報表的收錄狀態表、跟上次比出「新收錄」用；TODO V6）
  const pages = results.map((r) => ({
    path: r.url.replace(SITE, "") || "/",
    indexed: r.verdict === "PASS",
    state: r.error ? "查詢失敗" : COVERAGE_ZH[r.coverageState] || r.coverageState || "未知",
  }));
  return { total: results.length, indexed, states, notIndexed, pages };
}

/** 讀金鑰、換 token、選資源。回 { api, site } 或 { skipped } ／ { error }（金鑰內容不會印出來） */
async function connect() {
  const env = readEnvFile();
  const keyFile = process.env.GSC_KEY_FILE || env.GSC_KEY_FILE;
  if (!keyFile) return { skipped: ".env.local 沒有 GSC_KEY_FILE" };
  if (!fs.existsSync(keyFile)) return { error: `找不到金鑰檔 ${keyFile}` };
  const key = JSON.parse(fs.readFileSync(keyFile, "utf8"));

  const tokenRes = await fetch(key.token_uri || TOKEN_URI, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: signJwt(key) }),
    signal: AbortSignal.timeout(15000),
  });
  const tok = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok) return { error: `拿不到 token：${tok.error_description || tok.error || tokenRes.status}` };

  const api = async (url, body) => {
    const res = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: { authorization: `Bearer ${tok.access_token}`, "content-type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(30000),
    });
    const d = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`${res.status} ${(d.error && d.error.message) || ""}`.trim());
    return d;
  };

  const sites = await api("https://www.googleapis.com/webmasters/v3/sites");
  const site = env.GSC_SITE || pickSite(sites.siteEntry);
  if (!site) return { error: `服務帳號 ${key.client_email} 還沒加進 Search Console 的 kbs0830.com（設定 → 使用者和權限）` };
  return { api, site };
}

async function run({ inspect = true } = {}) {
  const conn = await connect();
  if (!conn.api) return conn;
  const { api, site } = conn;

  const q = (range, extra) =>
    api(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/searchAnalytics/query`, {
      ...range,
      dataState: "all",
      ...extra,
    });
  const di = process.argv.indexOf("--days");
  const n = di > 0 ? Math.min(90, Math.max(1, Number(process.argv[di + 1]) || 7)) : 7;
  const w = weekRanges(new Date(), n);
  const [cur, prev, queries, pages] = await Promise.all([
    q(w.cur),
    q(w.prev),
    q(w.cur, { dimensions: ["query"], rowLimit: 100 }),
    q(w.cur, { dimensions: ["page"], rowLimit: 100 }),
  ]);

  if (!inspect) {
    // 只要搜尋成效（後台報表的快取用）：不逐網址查索引，幾秒就好
    return {
      site,
      analytics: {
        range: `${w.cur.startDate.slice(5).replace("-", "/")}–${w.cur.endDate.slice(5).replace("-", "/")}`,
        days: n,
        cur: totals(cur),
        prev: totals(prev),
        queries: topRows(queries, 20),
        pages: topRows(pages, 20).map((p) => ({ ...p, key: p.key.replace(SITE, "") || "/" })),
      },
      index: null,
    };
  }

  // sitemap 每個網址查一次索引狀態（6 個一起查，不要一次全部打出去；一次約 3 秒，3 個一起時 29 個網址要 90 秒）
  const xml = await (await fetch(`${SITE}/sitemap.xml`, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(15000) })).text();
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const results = [];
  for (let i = 0; i < urls.length; i += 6) {
    const batch = urls.slice(i, i + 6).map(async (url) => {
      try {
        const d = await api("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
          inspectionUrl: url,
          siteUrl: site,
        });
        const s = (d.inspectionResult && d.inspectionResult.indexStatusResult) || {};
        return { url, verdict: s.verdict, coverageState: s.coverageState };
      } catch (e) {
        return { url, error: e.message };
      }
    });
    results.push(...(await Promise.all(batch)));
  }

  return {
    site,
    analytics: {
      range: `${w.cur.startDate.slice(5).replace("-", "/")}–${w.cur.endDate.slice(5).replace("-", "/")}`,
      cur: totals(cur),
      prev: totals(prev),
      queries: topRows(queries),
      pages: topRows(pages).map((p) => ({ ...p, key: p.key.replace(SITE, "") || "/" })),
    },
    index: summarizeInspections(results),
  };
}

/** 重新提交 sitemap（2026-11-25，TODO I5 那輪）：部署有改到內容就叫 Google 回來讀。
 *  服務帳號在 Search Console 要是「完整」權限（siteFullUser，11/25 確認過已經是）；受限權限會回 403 */
async function submitSitemap() {
  const env = readEnvFile();
  const keyFile = process.env.GSC_KEY_FILE || env.GSC_KEY_FILE;
  if (!keyFile) return { skipped: ".env.local 沒有 GSC_KEY_FILE" };
  const key = JSON.parse(fs.readFileSync(keyFile, "utf8"));
  const tokenRes = await fetch(key.token_uri || TOKEN_URI, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: signJwt(key, undefined, WRITE_SCOPE) }),
    signal: AbortSignal.timeout(15000),
  });
  const tok = await tokenRes.json().catch(() => ({}));
  if (!tokenRes.ok) return { error: `拿不到 token：${tok.error_description || tok.error || tokenRes.status}` };
  const site = env.GSC_SITE || "sc-domain:kbs0830.com";
  const feed = `${SITE}/sitemap.xml`;
  const res = await fetch(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(site)}/sitemaps/${encodeURIComponent(feed)}`, {
    method: "PUT",
    headers: { authorization: `Bearer ${tok.access_token}` },
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    return { error: `${res.status} ${(d.error && d.error.message) || ""}`.trim() };
  }
  return { ok: true, feed };
}

// ── 每日存檔（2026-12-05）：Google 只留 16 個月、後台快取每天覆蓋，所以每天把「已經穩定的那一天」完整存一份，不覆蓋、不刪除 ──
const DAILY_LAG_DAYS = 3; // Search Console 晚 2～3 天才有資料：抓 3 天前（台灣日期）那天
const BACKFILL_DAYS = 480; // Google 保留約 16 個月

/** 要存檔的那一天（台灣時區的「前 3 天」）YYYY-MM-DD @param {number} [now] */
const dailyTarget = (now = Date.now()) => twDate(now - DAILY_LAG_DAYS * 86400_000);

const dailyFile = (dir, date) => path.join(dir, `${date}.json`);

/** 資料夾裡已經有的日期（只看 YYYY-MM-DD.json） @returns {Set<string>} */
function savedDays(dir) {
  try {
    return new Set(fs.readdirSync(dir).flatMap((f) => (/^\d{4}-\d{2}-\d{2}\.json$/.test(f) ? [f.slice(0, 10)] : [])));
  } catch {
    return new Set();
  }
}

/**
 * 還沒存的日期，由新到舊：目標日（前 3 天）往回 BACKFILL_DAYS 天，已經有檔案的跳過。
 * 資料夾是空的＝第一次跑，會補抓整段歷史；中斷後再跑只補缺的。沒有資料的日子也會存一個空檔，所以不會天天重抓。
 * @param {Set<string>} have @param {number} [now] @param {number} [days]
 */
function pendingDays(have, now = Date.now(), days = BACKFILL_DAYS) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const d = twDate(now - (DAILY_LAG_DAYS + i) * 86400_000);
    if (!have.has(d)) out.push(d);
  }
  return out;
}

const dayRows = (resp, strip) =>
  ((resp && resp.rows) || []).map((r) => ({
    keys: strip ? r.keys.map((k) => (k.startsWith(SITE) ? k.slice(SITE.length) || "/" : k)) : r.keys,
    clicks: r.clicks,
    impressions: r.impressions,
    ctr: Number((r.ctr || 0).toFixed(4)),
    position: Number((r.position || 0).toFixed(2)),
  }));

/** 抓一天的資料（8 種維度組合），整理成要存檔的物件。queryCountry／pageCountry 是 2026-12-12 新增的欄位（舊檔沒有，讀取端要容許 undefined）；keys 順序＝[query|page, country(小寫三碼)] */
async function fetchDay(q, date) {
  const one = (dimensions, rowLimit) => q({ startDate: date, endDate: date }, { dataState: "final", dimensions, rowLimit });
  const [total, page, query, pageQuery, country, device, queryCountry, pageCountry] = await Promise.all([
    one(["date"]),
    one(["page"], 5000),
    one(["query"], 5000),
    one(["page", "query"], 5000),
    one(["country"], 250),
    one(["device"], 10),
    one(["query", "country"], 5000),
    one(["page", "country"], 5000),
  ]);
  const t = (total.rows && total.rows[0]) || {};
  return {
    date,
    fetchedAt: new Date().toISOString(),
    total: { clicks: t.clicks || 0, impressions: t.impressions || 0, ctr: t.ctr || 0, position: t.position || 0 },
    page: dayRows(page, true),
    query: dayRows(query),
    pageQuery: dayRows(pageQuery, true),
    country: dayRows(country),
    device: dayRows(device),
    queryCountry: dayRows(queryCountry),
    pageCountry: dayRows(pageCountry, true),
  };
}

/**
 * 把缺的日子存起來。limit＝這一輪最多抓幾天（預設全部；正式站第一次補抓約 480 天要十幾分鐘，所以由 ps1 丟背景）。
 * 一天失敗就停（多半是額度或網路），下一輪從缺的地方接著抓。
 * @returns {Promise<{saved: number, failed?: string, pending: number}>}
 */
async function saveDaily({ dir, q, now = Date.now(), limit = Infinity, fetchDayFn = fetchDay }) {
  fs.mkdirSync(dir, { recursive: true });
  const todo = pendingDays(savedDays(dir), now);
  let saved = 0;
  for (const date of todo.slice(0, limit)) {
    let data;
    try {
      data = await fetchDayFn(q, date);
    } catch (e) {
      return { saved, failed: `${date}：${e.message}`, pending: todo.length - saved };
    }
    const file = dailyFile(dir, date);
    fs.writeFileSync(`${file}.tmp`, JSON.stringify(data));
    fs.renameSync(`${file}.tmp`, file);
    saved++;
  }
  return { saved, pending: todo.length - saved };
}

/** 收錄狀態每次產生時另存一份（data/search-index-history/<台灣日期>.json；同一天重跑會覆蓋當天那份） */
function saveIndexHistory(historyDir, payload, now = Date.now()) {
  fs.mkdirSync(historyDir, { recursive: true });
  const file = path.join(historyDir, `${twDate(now)}.json`);
  fs.writeFileSync(file, JSON.stringify(payload, null, 2));
  return file;
}

/** 這次新收錄的網址：現在已收錄、上次沒有的（Set.difference，順序照這次的頁面）；上次沒有任何已收錄頁（第一次跑或讀不到）就回空，免得整站被當成「新收錄」 */
function newlyIndexedPaths(prevPages, pages) {
  const indexedPaths = (list) => new Set(list.filter((p) => p.indexed).map((p) => p.path));
  const before = indexedPaths(prevPages);
  return before.size ? [...indexedPaths(pages).difference(before)] : [];
}

// 命令列模式最外層的保險：.then 裡寫檔失敗（磁碟滿、權限）時別變成未處理的 rejection
const failCli = (e) => {
  console.error(`search-console failed: ${e.message || e}`);
  process.exitCode = 1;
};

/** 拿 promise 的結果；失敗就回 { error }（命令列模式一律印 JSON，不丟例外） */
const settle = async (job) => {
  try {
    return await job;
  } catch (e) {
    return { error: e.message };
  }
};

async function cli() {
  if (process.argv.includes("--index")) {
    // 收錄狀態快取（TODO V6，2026-11-27）：每週一次，逐網址問 URL Inspection API（sitemap 55 頁約 1～2 分鐘，所以由 ps1 在背景跑），
    // 寫 data/search-index.json：每頁收錄與否＋跟上次比「這次新收錄的頁」。後台 /admin/reports 的「Google 收錄狀態」讀它。
    const out = process.env.GSC_INDEX_FILE || path.join(REPO, "data", "search-index.json");
    const r = await settle(run());
    if (r.error || r.skipped || !r.index) {
      process.stdout.write(JSON.stringify(r));
      process.exitCode = 1;
      return;
    }
    let before = [];
    try {
      before = JSON.parse(fs.readFileSync(out, "utf8")).index.pages;
    } catch {}
    const newlyIndexed = newlyIndexedPaths(before, r.index.pages);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const payload = { fetchedAt: new Date().toISOString(), site: r.site, index: r.index, newlyIndexed };
    fs.writeFileSync(out, JSON.stringify(payload, null, 2));
    // 歷史：每次都另存一份，之後才看得出哪天被收錄
    saveIndexHistory(process.env.GSC_INDEX_HISTORY_DIR || path.join(path.dirname(out), "search-index-history"), payload);
    process.stdout.write(JSON.stringify({ ok: true, total: r.index.total, indexed: r.index.indexed, newlyIndexed: newlyIndexed.length }));
  } else if (process.argv.includes("--cache")) {
    // 後台報表的快取（2026-11-26，TODO G9，使用者要把搜尋字詞放進後台）：只抓搜尋成效（近 28 天），寫 data/search-console.json。
    // 這份檔案不進 git；搜尋字詞只在站長後台（/admin/reports）顯示。由 scripts/search-console-cache.ps1 每天一次呼叫（watchdog）。
    const out = process.env.GSC_CACHE_FILE || path.join(REPO, "data", "search-console.json");
    if (!process.argv.includes("--days")) process.argv.push("--days", "28");
    const r = await settle(run({ inspect: false }));
    if (r.error || r.skipped || !r.analytics) {
      process.stdout.write(JSON.stringify(r));
      process.exitCode = 1;
      return;
    }
    fs.mkdirSync(path.dirname(out), { recursive: true });
    fs.writeFileSync(out, JSON.stringify({ fetchedAt: new Date().toISOString(), site: r.site, analytics: r.analytics }, null, 2));
    process.stdout.write(JSON.stringify({ ok: true, queries: r.analytics.queries.length, pages: r.analytics.pages.length }));
  } else if (process.argv.includes("--daily")) {
    // 每日存檔：data/search-console-daily/<日期>.json，每天一個檔、不覆蓋不刪除。第一次（資料夾空）會補抓 16 個月，所以由 ps1 丟背景跑。
    // --limit N：這次最多抓 N 天（試跑用）。金鑰不會印出來
    const dir = process.env.GSC_DAILY_DIR || path.join(REPO, "data", "search-console-daily");
    const li = process.argv.indexOf("--limit");
    const limit = li > 0 ? Math.max(1, Number(process.argv[li + 1]) || 1) : Infinity;
    const c = await settle(connect());
    if (!c.api) {
      process.stdout.write(JSON.stringify(c));
      process.exitCode = 1;
      return;
    }
    const q = (range, extra) =>
      c.api(`https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(c.site)}/searchAnalytics/query`, { ...range, ...extra });
    const r = await saveDaily({ dir, q, limit });
    process.stdout.write(JSON.stringify(r));
    if (r.failed) process.exitCode = 1;
  } else if (process.argv.includes("--submit-sitemap")) {
    process.stdout.write(JSON.stringify(await settle(submitSitemap())));
  } else {
    process.stdout.write(JSON.stringify(await settle(run())));
  }
}

if (require.main === module) cli().catch(failCli);

module.exports = { dailyTarget, dailyFile, savedDays, pendingDays, saveDaily, saveIndexHistory, fetchDay, newlyIndexedPaths, run, signJwt, pickSite, weekRanges, totals, topRows, summarizeInspections };
