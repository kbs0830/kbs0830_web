// 載入成本量測（2026-12-04，全站共用載入成本優化）：系統 Chrome＋CPU 降速＋網路節流，每頁多次取中位數。
// 跟 desktop-check.mjs 的差別：那支量順不順、有沒有錯；這支只量「第一次打開」的載入——TTFB／FCP／LCP（＋元素）／CLS／TBT、JS 傳輸與解壓大小、請求數、字型、prefetch。
//
// 用法：node scripts/load-check.mjs [--base https://kbs0830.com] [--paths /,/tools] [--runs 5] [--cpu 4] [--net slow4g|fast4g|none] [--warm] [--json <檔>]
//   每一次都是全新的 Chrome 設定檔（冷快取、沒有 service worker）；--warm 會先開一次再量第二次（HTTP 快取＋SW 已就緒的回訪）
//   Git Bash 會把開頭是 / 的參數改掉：用 PowerShell 跑，或加 MSYS_NO_PATHCONV=1
//   打正式站時不送 Web Vitals／造訪計數（localStorage kbs-not-me、/api/web-vitals 回 204）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { arg, flag } from "./lib/cli.mjs";

const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
const paths = arg("paths", "/,/tools,/blog,/blog/task-scheduler-72-hours,/radar,/tools/thsr,/en").split(",");
const runs = Number(arg("runs", "5"));
const cpu = Number(arg("cpu", "4"));
const netName = arg("net", "slow4g");
const NET = {
  // DevTools 預設：Slow 4G（Lighthouse 手機）、Fast 4G
  slow4g: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  fast4g: { latency: 170, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 },
}[netName];
const warm = flag("warm");
const extraCss = arg("css", ""); // 實驗：載入前注入的樣式（例：--css "[data-group]{content-visibility:auto}"）
const blockPat = arg("block", ""); // 例：--block "**/fonts/serif/*.woff2"（實驗：擋掉某類請求看影響）
const jsonOut = arg("json", "");
const size = { width: 390, height: 844 };
const desktop = flag("desktop"); // 預設手機寬度（A21s 級）；--desktop 用 1366x768
const vp = desktop ? { width: 1366, height: 768 } : size;

const median = (a) => {
  const s = a.filter((x) => x != null).toSorted((x, y) => x - y);
  return s.length ? s[Math.floor(s.length / 2)] : null;
};

const INSTRUMENT = () => {
  try {
    localStorage.setItem("kbs-not-me", "1");
  } catch {}
  const v = (window.__lc = { lcp: 0, lcpEl: "", cls: 0, fcp: 0, longtasks: [] });
  const obs = (type, fn) => {
    try {
      new PerformanceObserver((l) => l.getEntries().forEach(fn)).observe({ type, buffered: true });
    } catch {}
  };
  obs("largest-contentful-paint", (e) => {
    v.lcp = Math.round(e.startTime);
    const el = e.element;
    v.lcpEl = el ? `${el.tagName.toLowerCase()}${el.id ? "#" + el.id : ""} ${(el.textContent || el.getAttribute("src") || "").trim().slice(0, 20)}` : "";
  });
  obs("layout-shift", (e) => {
    if (!e.hadRecentInput) v.cls += e.value;
  });
  obs("paint", (e) => {
    if (e.name === "first-contentful-paint") v.fcp = Math.round(e.startTime);
  });
  obs("longtask", (e) => v.longtasks.push([e.startTime, e.duration]));
  v.loaf = [];
  obs("long-animation-frame", (e) =>
    v.loaf.push({ t: Math.round(e.startTime), d: Math.round(e.duration), blk: Math.round(e.blockingDuration), sc: (e.scripts ?? []).map((x) => [x.sourceURL.split("/").pop().slice(0, 28) || x.invoker?.slice(0, 40), Math.round(x.duration), x.invokerType, x.sourceFunctionName?.slice(0, 30) ?? ""]), render: Math.round(e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0) }),
  );
};

async function measure(context, url) {
  const page = await context.newPage();
  await page.route("**/api/web-vitals", (r) => r.fulfill({ status: 204, body: "" }));
  await page.addInitScript(INSTRUMENT);
  if (extraCss)
    await page.addInitScript((css) => {
      const add = () => {
        const st = document.createElement("style");
        st.textContent = css;
        (document.head || document.documentElement).append(st);
      };
      if (document.head) add();
      else new MutationObserver((_, o) => { if (document.head) { o.disconnect(); add(); } }).observe(document.documentElement, { childList: true });
    }, extraCss);
  if (blockPat) await page.route(blockPat, (r) => r.abort());
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  if (NET) await cdp.send("Network.emulateNetworkConditions", { offline: false, ...NET });
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  const reqs = new Map();
  cdp.on("Network.requestWillBeSent", (e) => reqs.set(e.requestId, { url: e.request.url, type: e.type, decoded: 0, wire: 0, status: 0, headers: {}, t0: e.timestamp, prio: e.request.initialPriority }));
  cdp.on("Network.responseReceived", (e) => {
    const r = reqs.get(e.requestId);
    if (r) {
      r.status = e.response.status;
      r.headers = e.response.headers;
      r.fromCache = e.response.fromDiskCache || e.response.fromServiceWorker;
    }
  });
  cdp.on("Network.dataReceived", (e) => {
    const r = reqs.get(e.requestId);
    if (r) r.decoded += e.dataLength;
  });
  cdp.on("Network.loadingFinished", (e) => {
    const r = reqs.get(e.requestId);
    if (r) {
      r.wire = e.encodedDataLength;
      r.t1 = e.timestamp;
    }
  });
  await page.goto(url, { waitUntil: "load", timeout: 90_000 });
  await sleep(2500); // 讓 LCP／CLS 穩下來（Hero 載入後）
  const m = await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const lc = window.__lc;
    const tbt = lc.longtasks.filter(([s]) => s >= lc.fcp).reduce((a, [, d]) => a + Math.max(0, d - 50), 0);
    return {
      ttfb: Math.round(nav.responseStart),
      fcp: lc.fcp,
      lcp: lc.lcp,
      lcpEl: lc.lcpEl,
      cls: Math.round(lc.cls * 1000) / 1000,
      tbt: Math.round(tbt),
      load: Math.round(nav.loadEventEnd),
      loaf: lc.loaf,
      dcl: Math.round(nav.domContentLoadedEventEnd),
    };
  });
  const all = [...reqs.values()];
  const sum = (f) => all.filter(f).reduce((a, r) => ({ wire: a.wire + r.wire, dec: a.dec + r.decoded, n: a.n + 1 }), { wire: 0, dec: 0, n: 0 });
  const isJs = (r) => r.type === "Script" || /\.js(\?|$)/.test(r.url);
  const js = sum(isJs);
  const font = sum((r) => r.type === "Font");
  const css = sum((r) => r.type === "Stylesheet");
  const doc = sum((r) => r.type === "Document");
  const total = sum(() => true);
  const scripts = all.filter(isJs).map((r) => ({ u: r.url.replace(base, "").slice(0, 70), wire: r.wire, dec: r.decoded }));
  const fonts = all.filter((r) => r.type === "Font").map((r) => ({ u: r.url.replace(base, "").slice(0, 70), wire: r.wire }));
  const tBase = all.find((r) => r.type === "Document")?.t0 ?? 0;
  const wf = all.map((r) => ({ u: r.url.replace(base, "").slice(0, 60), ty: r.type, pr: r.prio, s: Math.round((r.t0 - tBase) * 1000), e: r.t1 ? Math.round((r.t1 - tBase) * 1000) : null, kb: Math.round(r.wire / 102.4) / 10 }));
  const headers = all.find((r) => r.type === "Document")?.headers ?? {};
  const prefetch = all.filter((r) => /_rsc=|\.rsc|Sec-Purpose/i.test(r.url) || r.headers?.["x-nextjs-prerender"] != null).length;
  await page.close();
  return { ...m, jsWire: js.wire, jsDec: js.dec, jsN: js.n, fontWire: font.wire, fontN: font.n, cssWire: css.wire, docWire: doc.wire, docDec: doc.dec, totalWire: total.wire, reqN: total.n, scripts, fonts, wf, cf: headers["cf-cache-status"] ?? "", cc: headers["cache-control"] ?? "", rscReq: all.filter((r) => /_rsc=/.test(r.url)).length };
}

const results = {};
const info = { when: new Date().toISOString(), base, runs, cpu, net: netName, vp, warm, host: os.hostname() };
for (const p of paths) {
  const rows = [];
  for (let i = 0; i < runs; i++) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), "kbs-lc-"));
    let context;
    try {
      context = await chromium.launchPersistentContext(profile, { channel: "chrome", headless: true, viewport: vp, deviceScaleFactor: desktop ? 1 : 2, isMobile: !desktop, hasTouch: !desktop, args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
      if (warm) {
        const w = await context.newPage();
        await w.addInitScript(INSTRUMENT);
        await w.goto(base + p, { waitUntil: "load", timeout: 90_000 });
        await sleep(3000);
        await w.close();
      }
      rows.push(await measure(context, base + p));
    } catch (e) {
      console.error(`${p} #${i}: ${String(e.message ?? e).split("\n")[0]}`);
    } finally {
      await context?.close().catch(() => {});
      fs.rmSync(profile, { recursive: true, force: true });
    }
    await sleep(500);
  }
  const med = (k) => median(rows.map((r) => r[k]));
  const mid = rows.toSorted((a, b) => a.lcp - b.lcp)[Math.floor(rows.length / 2)];
  results[p] = { rows, mid, med: Object.fromEntries(["ttfb", "fcp", "lcp", "cls", "tbt", "load", "jsWire", "jsDec", "jsN", "fontWire", "fontN", "cssWire", "docWire", "docDec", "totalWire", "reqN", "rscReq"].map((k) => [k, med(k)])) };
  const m = results[p].med;
  console.log(`${p.padEnd(34)} TTFB ${m.ttfb} FCP ${m.fcp} LCP ${m.lcp} CLS ${m.cls} TBT ${m.tbt} | JS ${(m.jsWire / 1024).toFixed(1)}KB wire/${(m.jsDec / 1024).toFixed(0)}KB dec ×${m.jsN} | font ${(m.fontWire / 1024).toFixed(0)}KB×${m.fontN} | doc ${(m.docWire / 1024).toFixed(1)}KB | total ${(m.totalWire / 1024).toFixed(0)}KB ×${m.reqN} | rsc ${m.rscReq} | LCP=${mid?.lcpEl}`);
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify({ info, results }, null, 1));
