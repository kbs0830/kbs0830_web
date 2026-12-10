// 即時 API 邊界狀態掃描（2026-12-06）：讓每頁「在瀏覽器端打的 /api/*」失敗、回空、回超長字串、回很慢，
// 看載入中／空／錯誤／極端字數四種狀態有沒有處理好。只量測，不改網站。
//
// 流程：
//   1. 探測：用 sitemap（或 --paths）每頁在 390px 打開一次，記下它在載入時打了哪些 /api/*（GET；統計、回報這類 beacon 不算）。
//      沒打 /api 的頁面不掃。沒在載入時打、要使用者操作才會打的 API（例如工具頁按「查詢」）探測不到——那些頁面標 (?)。
//   2. 對每個有打 API 的頁面，各量一次「基準」（真資料）和四種情況，各截一張 390px 截圖（jpg）：
//        a 500　b 200＋空（原本是陣列→[]，物件→{}）　c 200＋字串欄位塞 300 字　d 延遲 15 秒（截第 3 秒）
//      b、c 需要原本的 JSON：用 route.fetch() 向測試站拿真回應再改；拿不到（測試站的外部 API 也失敗）就標 (?)。
//   3. 自動判斷：pageerror／console error、320px 溢出（比基準多出來才算這個情況的錯）、看得到的錯誤／空狀態文字、
//      永遠轉圈（結束時還有載入中字樣）、超長字串撐破版面、延遲時有沒有載入中字樣。
//
// 用法：node scripts/edge-state-check.mjs --base http://localhost:3200 [--paths /tools/jpy,/radar] [--out <截圖資料夾>] [--json <結果檔>] [--md <表格檔>] [--concurrency 3] [--discover-only]
//   --base 必填（不給預設值，免得誤打正式站）：先 `node scripts/test-server.js start`，用完 `stop`
//   Git Bash 會改掉開頭是 / 的參數：用 PowerShell 跑，或加 MSYS_NO_PATHCONV=1
// 判斷是啟發式的（字樣比對），結果要看截圖確認；沒驗證到的標 (?)。

import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { arg, flag } from "./lib/cli.mjs";

const baseArg = arg("base", "");
if (!baseArg) {
  console.error("要給 --base（測試站，例 http://localhost:3200）。不會預設打正式站。");
  process.exit(2);
}
const base = baseArg.replace(/\/$/, "");
if (/kbs0830\.com|:3000\b|:3100\b/.test(base)) {
  console.error("不要掃正式站（3000／3100／kbs0830.com）。請用 test-server.js 開的 3200～3299。");
  process.exit(2);
}
const outDir = arg("out", "content/drafts/_research/edge-states");
const jsonOut = arg("json", "");
const mdOut = arg("md", "");
const conc = Number(arg("concurrency", "3"));
const discoverOnly = flag("discover-only");
const W = 390;
const NARROW = 320;
const LONG = Array.from({ length: 12 }, (_, i) => `超長字串${i}ABCDEFGHIJKLMNOPQRS`).join("").slice(0, 300); // 300 字、沒有空白，最容易撐破

// 不是畫面資料的 API（統計、回報、心跳）：探測時略過，掃描時照常放行
const BEACON = /^\/api\/(web-vitals|events|csp-report|feedback|presence|visit|reports)\b/;

// POST 的統計 beacon（每頁都有，不是畫面資料）
const isBeacon = (method, pathname) => BEACON.test(pathname) || (method === "POST" && /^\/api\/(visitor-stats|hero-stats)/.test(pathname));

// 不在 sitemap、或要使用者操作才會打 API 的頁面：補進清單，並寫「載入後做什麼」讓它打 API。
// 做不到的動作靜默略過（探測不到就不掃，報告裡列為 (?)）
const EXTRA = {
  "/radar": null,
  "/radar/live": null,
  "/projects/aqi-classification": null, // AirQualityLive
  "/projects/yen-rate-analyzer": null, // JpyRateLive
  "/projects/fr24-receiver": null, // RadarSnapshot
  "/this-page-does-not-exist-edge": null, // 404：NotFoundSuggest 打 /api/search
  "/tools/ai-crawlers?domain=example.com": null, // 網址帶 domain 會直接查
  "/tools/metar": async (page) => {
    await page.getByRole("button", { name: /最新|抓取|載入|Load|latest/i }).first().click({ timeout: 3000 });
  },
  "/blog": async (page) => {
    const box = page.getByRole("searchbox").first();
    await box.focus();
    await box.fill("zzqxv"); // 字面找不到 → 0.5 秒後問 /api/search
    await sleep(1200);
  },
};
const actionFor = (p) => EXTRA[p] ?? null;

fs.mkdirSync(outDir, { recursive: true });

// ---------- 取得頁面清單 ----------
let paths = arg("paths", "").split(",").filter(Boolean);
if (!paths.length) {
  let xml = "";
  try {
    xml = await fetch(`${base}/sitemap.xml`, { signal: AbortSignal.timeout(20_000) }).then((r) => r.text());
  } catch {
    xml = await fetch("https://kbs0830.com/sitemap.xml", { signal: AbortSignal.timeout(20_000) }).then((r) => r.text()); // 只讀 sitemap，不掃正式站
  }
  const all = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname))].filter((p) => !p.startsWith("/admin"));
  // sitemap 有近千頁（文章、各城市月份天氣、英日文工具頁）：同一家族只抽 2 頁，元件是同一份
  const seen = new Map();
  paths = all.filter((p) => {
    const seg = p.split("/").filter(Boolean);
    const sampled = seg.length >= 3 || ["en", "ja", "blog", "projects"].includes(seg[0]);
    if (!sampled) return true;
    const key = seg.slice(0, -1).join("/").replace(/[a-z]+-weather/, "city-weather") || seg[0];
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    return n <= 2;
  });
}

for (const p of Object.keys(EXTRA)) if (!paths.includes(p)) paths.push(p);
if (arg("paths", "")) paths = arg("paths", "").split(",").filter(Boolean); // 明確指定就只掃指定的

const browser = await chromium.launch();
async function newCtx(width = W) {
  const ctx = await browser.newContext({
    viewport: { width, height: 844 },
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
    reducedMotion: "reduce",
    serviceWorkers: "block",
  });
  await ctx.addInitScript(() => {
    try {
      localStorage.setItem("kbs-not-me", "1"); // 不算造訪
      localStorage.setItem("theme", "light");
    } catch {}
  });
  return ctx;
}

const slug = (p) => (p === "/" ? "home" : p.replace(/^\//, "").replace(/[^a-z0-9]+/gi, "-").replace(/-$/, ""));
// 這些頁面光看 API 清單判斷不出「有沒有真的用到」，所以掃描時只算 GET／互動打出來的

// ---------- 1. 探測 ----------
async function discover(p) {
  const ctx = await newCtx();
  const page = await ctx.newPage();
  const apis = new Set();
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (u.origin === new URL(base).origin && u.pathname.startsWith("/api/") && !isBeacon(r.method(), u.pathname)) apis.add(`${r.method()} ${u.pathname}${u.search ? "?…" : ""}`);
  });
  try {
    await page.goto(base + p, { waitUntil: "load", timeout: 45_000 });
    await sleep(2500);
    await actionFor(p)?.(page).catch(() => {});
    // 往下捲一遍，觸發 lazy 載入的區塊
    await page.evaluate(async () => {
      for (let y = 0; y < document.body.scrollHeight; y += 700) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 120));
      }
      window.scrollTo(0, 0);
    });
    await sleep(1500);
  } catch (e) {
    apis.add(`ERR ${String(e.message).split("\n")[0].slice(0, 60)}`);
  }
  await ctx.close();
  return [...apis];
}

const pool = async (items, fn, n) => {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: n }, async () => {
      while (i < items.length) {
        const k = i++;
        out[k] = await fn(items[k], k);
      }
    }),
  );
  return out;
};

console.log(`探測 ${paths.length} 頁…`);
const found = await pool(paths, async (p) => ({ path: p, apis: await discover(p) }), conc);
const targets = found.filter((f) => f.apis.some((a) => !a.startsWith("ERR")));
console.log(`有在瀏覽器端打 /api 的：${targets.length} 頁`);
for (const t of targets) console.log(`  ${t.path}  ←  ${t.apis.join(", ")}`);
if (discoverOnly) {
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ discovered: found }, null, 2));
  await browser.close();
  process.exit(0);
}

// ---------- 2. 掃描 ----------
/** 在頁面裡量：可見文字、載入中字樣、溢出、錯誤頁 */
const probe = () => {
  const vis = (el) => {
    const r = el.getBoundingClientRect();
    const s = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none" && Number(s.opacity) > 0.05;
  };
  const text = document.body.innerText || "";
  const main = document.querySelector("main") ?? document.body;
  const mainText = (main.innerText || "").trim();
  const busy = [...document.querySelectorAll('[aria-busy="true"], [role="progressbar"], .animate-spin')].filter(vis).length;
  const loadingWords = (mainText.match(/(讀取中|載入中|查詢中|取得中|更新中|Loading|Fetching|Searching)[…\.]*/gi) ?? []).length;
  const vw = document.documentElement.clientWidth;
  const sw = document.documentElement.scrollWidth;
  const offenders = [];
  if (sw > vw + 1) {
    for (const el of document.body.querySelectorAll("*")) {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > vw + 1 && vis(el)) {
        // 只留最內層（沒有同樣溢出的子孫）的
        offenders.push({ el, r });
      }
    }
  }
  const inner = offenders
    .filter(({ el }) => ![...el.children].some((c) => offenders.some((o) => o.el === c)))
    .slice(0, 3)
    .map(({ el, r }) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).slice(0, 3).join(".") : ""}(${Math.round(r.right)}px)`);
  return {
    mainLen: mainText.length,
    lines: mainText.split("\n").map((s) => s.trim()).filter(Boolean),
    busy,
    loadingWords,
    sw,
    vw,
    over: sw > vw + 1,
    offenders: inner,
    crashed: /少々お待ちください|One Moment|Something went wrong|網站暫時遇到/.test(text),
    height: document.documentElement.scrollHeight,
  };
};

const ERR_RE = /(失敗|錯誤|無法|暫時|稍後|重試|再試|沒有|暫無|無資料|查無|尚無|目前無|讀不到|取得不到|error|failed|unavailable|unable|no data|no results|try again|not available|empty|none)/i;

function mutate(v, fn) {
  if (Array.isArray(v)) return v.map((x) => mutate(x, fn));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, mutate(x, fn)]));
  return typeof v === "string" ? fn(v) : v;
}
// 日期、網址、顏色這類「長得像格式」的字串不換（換了只會讓 Date／URL 解析炸掉，不是版面問題）
// 短的英數代號（id、enum、航空公司代碼）也不換：換了查表會落空，測的就不是「長字串撐版面」而是「查不到」
const keepStr = (s) => s === "" || /^(https?:\/\/|\/|#|\d{4}-\d{2}-\d{2}|\d{1,2}:\d{2})/.test(s) || /^[A-Za-z0-9_:.\-]{1,12}$/.test(s);

async function scan(target) {
  const { path: p, apis } = target;
  const apiPaths = new Set(apis.map((a) => a.split(" ")[1].split("?")[0]));
  const name = slug(p);
  const res = { path: p, apis, cases: {} };

  async function run(kind) {
    const ctx = await newCtx();
    const page = await ctx.newPage();
    const errors = [];
    const notes = [];
    page.on("pageerror", (e) => errors.push(`pageerror: ${String(e.message).split("\n")[0].slice(0, 120)}`));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      const t = m.text();
      if (/Failed to load resource|net::ERR|the server responded with a status|AbortError/i.test(t)) return; // 模擬失敗本身造成的
      errors.push(`console: ${t.split("\n")[0].slice(0, 120)}`);
    });
    let mockFailed = false; // 有一支 API 原本就拿不到 JSON（例如測試站 503）
    let replaced = 0; // c：真的被換成長字串的欄位數
    let hits = 0;
    await ctx.route("**/api/**", async (route) => {
      const req = route.request();
      const u = new URL(req.url());
      if (!apiPaths.has(u.pathname) || kind === "base" || isBeacon(req.method(), u.pathname)) return route.fallback();
      hits++;
      if (kind === "a") return route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "boom" }) });
      if (kind === "d") {
        await sleep(15_000).catch(() => {});
        return route.fallback().catch(() => {});
      }
      // b、c：先拿真回應
      let orig;
      try {
        const r = await route.fetch();
        const ct = r.headers()["content-type"] ?? "";
        if (!r.ok() || !ct.includes("json")) {
          mockFailed = true;
          return kind === "b" ? route.fulfill({ status: 200, contentType: "application/json", body: "{}" }) : route.fulfill({ response: r });
        }
        orig = await r.json();
      } catch {
        mockFailed = true;
        return route.continue();
      }
      if (kind === "b") return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Array.isArray(orig) ? [] : {}) });
      let n = 0;
      const out = mutate(orig, (s) => (keepStr(s) ? s : (n++, LONG)));
      replaced += n;
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(out) });
    });

    let before = null;
    try {
      await page.goto(base + p, { waitUntil: "load", timeout: 45_000 });
      await actionFor(p)?.(page).catch(() => {});
      await sleep(kind === "d" ? 3000 : 5500); // d：載入的第 3 秒；其他：等 useJson 結束（含輪詢第一輪）
      before = await page.evaluate(probe);
      const shot = kind === "base" ? null : `${name}-${kind}.jpg`;
      if (shot) {
        await page.screenshot({
          path: path.join(outDir, shot),
          type: "jpeg",
          quality: 45,
          fullPage: true,
          clip: { x: 0, y: 0, width: W, height: Math.min(before.height, 1700) },
        });
      }
      // 320px 溢出
      await page.setViewportSize({ width: NARROW, height: 844 });
      await sleep(500);
      const narrow = await page.evaluate(probe);
      return { ok: true, before, narrow, errors, notes, mockFailed, hits, shot, replaced };
    } catch (e) {
      return { ok: false, err: String(e.message).split("\n")[0].slice(0, 100), before, errors, mockFailed, hits };
    } finally {
      await ctx.close().catch(() => {});
    }
  }

  const base0 = await run("base");
  res.base = base0.ok ? { over390: base0.before.over, over320: base0.narrow.over, errors: base0.errors, mainLen: base0.before.mainLen } : { err: base0.err };
  for (const k of ["a", "b", "c", "d"]) {
    const r = await run(k);
    res.cases[k] = judge(k, r, base0);
  }
  return res;
}

function judge(k, r, b) {
  if (!r.ok) return { s: "❌", note: `頁面打不開／逾時：${r.err}` };
  const issues = []; // [嚴重度 2=❌ 1=⚠️, 文字]
  const unk = [];
  if (!r.hits) unk.push("探測到的 API 這次沒被打到");
  const bl = b.ok ? b : null;
  const newErrors = r.errors.filter((e) => !(bl?.errors ?? []).includes(e));
  if (newErrors.some((e) => e.startsWith("pageerror"))) issues.push([2, `JS 例外：${newErrors.find((e) => e.startsWith("pageerror")).slice(11)}`]);
  else if (newErrors.length) issues.push([1, `console error：${newErrors[0].slice(9)}`]);
  if (r.before.crashed && !bl?.before.crashed) issues.push([2, "整頁掉進錯誤邊界（error.tsx）"]);
  const over320New = r.narrow.over && !(bl?.narrow.over);
  const over390New = r.before.over && !(bl?.before.over);
  if (over320New || over390New) {
    issues.push([2, `${over390New ? "390" : "320"}px 溢出（基準不溢出）：${(over390New ? r.before : r.narrow).offenders.join("、") || "?"}`]);
  } else if (r.narrow.over) issues.push([1, `320px 溢出（基準就有）：${r.narrow.offenders.join("、") || "?"}`]);
  const baseLines = new Set(bl?.before.lines ?? []);
  const newLines = r.before.lines.filter((l) => !baseLines.has(l));
  if (k === "d") {
    const loading = r.before.busy + r.before.loadingWords;
    const baseSet = new Set(bl?.before.lines ?? []);
    const same = r.before.lines.length ? r.before.lines.filter((l) => baseSet.has(l)).length / Math.max(1, baseSet.size) : 0;
    if (!loading && same < 0.9) issues.push([1, `第 3 秒沒有載入中字樣／aria-busy，內容只有完成後的 ${Math.round(same * 100)}%（有區塊空著或跳動）`]);
    else if (!loading) unk.push("第 3 秒沒有載入中字樣，但內容已是完成後的樣子（伺服器端資料或舊資料）");
    if (r.before.mainLen < 30) issues.push([2, "第 3 秒幾乎一片空白"]);
  } else {
    if (r.before.mainLen < 30) issues.push([2, "一片空白（main 文字 <30 字）"]);
    const stuck = r.before.busy + r.before.loadingWords;
    const stuckBase = (bl?.before.busy ?? 0) + (bl?.before.loadingWords ?? 0);
    if (stuck > stuckBase) issues.push([2, `永遠轉圈：${stuck} 處還在載入中`]);
    if (k === "a" || k === "b") {
      const hasMsg = newLines.some((l) => ERR_RE.test(l));
      const changed = newLines.length > 0;
      if (!hasMsg) issues.push([1, changed ? `畫面有變但沒看到錯誤／空狀態字樣（新文字例：「${newLines[0].slice(0, 30)}」）` : "畫面跟真資料一樣（沿用舊／伺服器端資料，沒有任何失敗提示）"]);
    }
    if (k === "c") {
      if (r.mockFailed) unk.push("其中一支 API 在測試站原本就不是 200 JSON，沒換到");
      if (!r.replaced) unk.push("沒有可替換的字串欄位");
      else if (!r.before.lines.some((l) => l.includes("超長字串"))) unk.push("畫面上沒出現超長字串（欄位沒被顯示，或被擋掉／改成別的字）");
    }
  }
  const worst = issues.reduce((m, [s]) => Math.max(m, s), 0);
  const s = worst === 2 ? "❌" : worst === 1 ? "⚠️" : unk.length ? "✅(?)" : "✅";
  return { s, note: [...issues.map(([, t]) => t), ...unk.map((t) => `(?) ${t}`)].join("；") || "OK", shot: r.shot };
}

console.log(`掃描 ${targets.length} 頁 × 基準＋4 種情況…`);
const results = await pool(
  targets,
  async (t) => {
    const r = await scan(t);
    console.log(`  ${t.path}  ${["a", "b", "c", "d"].map((k) => r.cases[k].s).join(" ")}`);
    return r;
  },
  conc,
);
await browser.close();

// ---------- 3. 輸出 ----------
const rows = results.map((r) => {
  const c = (k) => `${r.cases[k].s} ${r.cases[k].note.replaceAll("|", "／")}`;
  return `| \`${r.path}\`<br><sub>${r.apis.map((a) => a.replace(/^GET /, "")).join("<br>")}</sub> | ${c("a")} | ${c("b")} | ${c("c")} | ${c("d")} |`;
});
const md = ["| 頁面（打的 API） | (a) 500 | (b) 空 | (c) 300 字 | (d) 延遲 15 秒 |", "|---|---|---|---|---|", ...rows].join("\n");
const count = (sym) => results.reduce((n, r) => n + Object.values(r.cases).filter((c) => c.s === sym).length, 0);
console.log(`\n${results.length} 頁，❌ ${count("❌")}、⚠️ ${count("⚠️")}、✅ ${count("✅") + count("✅(?)")}`);
if (mdOut) fs.writeFileSync(mdOut, md + "\n");
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ discovered: found, results }, null, 2));
process.exit(0);
