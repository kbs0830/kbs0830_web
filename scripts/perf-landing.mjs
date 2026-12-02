// 手機落地頁效能量測（2026-12-02）：系統 Chrome、390 寬、CPU 放慢（預設 4 倍）、每頁 N 次取中位數。
// 量 LCP（＋元素）、CLS、INP（點頁面主要按鈕）、JS 傳輸大小。
// 用法：node scripts/perf-landing.mjs --base http://localhost:<port> [--paths /a,/b] [--runs 5] [--cpu 4] [--json <檔>]
import fs from "node:fs";
import { chromium } from "@playwright/test";
import { arg } from "./lib/cli.mjs";

const base = arg("base", "http://localhost:3202").replace(/\/$/, "");
const paths = arg("paths", "/").split(",");
const runs = Number(arg("runs", "5"));
const cpu = Number(arg("cpu", "4"));
const med = (a) => (a.length ? a.toSorted((x, y) => x - y)[Math.floor(a.length / 2)] : null);

const INIT = () => {
  const w = window;
  w.__m = { lcp: 0, lcpEl: "", cls: 0, ev: 0 };
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) {
      w.__m.lcp = e.startTime;
      w.__m.lcpEl = e.element ? `${e.element.tagName.toLowerCase()}${e.element.className && typeof e.element.className === "string" ? "." + e.element.className.split(" ")[0] : ""}` : "";
    }
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (!e.hadRecentInput) w.__m.cls += e.value;
  }).observe({ type: "layout-shift", buffered: true });
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (e.interactionId) w.__m.ev = Math.max(w.__m.ev, e.duration);
  }).observe({ type: "event", durationThreshold: 16, buffered: true });
};

const browser = await chromium.launch({ channel: "chrome", headless: true });
const rows = [];
for (const p of paths) {
  const r = { path: p, lcp: [], cls: [], inp: [], js: [], el: "" };
  for (let i = 0; i < runs; i++) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await ctx.route("**/api/web-vitals", (rt) => rt.fulfill({ status: 204 }));
    const page = await ctx.newPage();
    await page.addInitScript(INIT);
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
    await cdp.send("Network.enable");
    let js = 0;
    const urls = new Map();
    cdp.on("Network.responseReceived", (e) => urls.set(e.requestId, e.response.mimeType));
    cdp.on("Network.loadingFinished", (e) => {
      if (/javascript/.test(urls.get(e.requestId) ?? "")) js += e.encodedDataLength;
    });
    await page.goto(base + p, { waitUntil: "load" });
    await page.waitForTimeout(2500);
    // INP：點 main 裡第一個看得到、不是連結的按鈕
    const btn = page.locator("main button:visible, main summary:visible, main [role=tab]:visible").first();
    if (await btn.count()) {
      await btn.scrollIntoViewIfNeeded().catch(() => {});
      await btn.tap({ timeout: 3000 }).catch(() => {});
      await page.waitForTimeout(800);
    }
    const m = await page.evaluate(() => window.__m);
    r.lcp.push(m.lcp);
    r.cls.push(m.cls);
    r.inp.push(m.ev);
    r.js.push(js);
    r.el = m.lcpEl;
    await ctx.close();
  }
  const row = { path: p, lcp: Math.round(med(r.lcp)), cls: +med(r.cls).toFixed(3), inp: Math.round(med(r.inp)), jsKB: Math.round(med(r.js) / 1024), el: r.el, lcpMax: Math.round(Math.max(...r.lcp)) };
  rows.push(row);
  console.log(`${p.padEnd(44)} LCP ${String(row.lcp).padStart(5)}ms (max ${row.lcpMax})  CLS ${row.cls}  INP ${row.inp}ms  JS ${row.jsKB}KB  ${row.el}`);
}
await browser.close();
const j = arg("json", "");
if (j) fs.writeFileSync(j, JSON.stringify(rows, null, 1));
