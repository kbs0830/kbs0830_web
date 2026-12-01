// 桌機降速版的打字回應時間（2026-12-02，phone-typing.mjs 的替身：手機鎖住時用，數字「不是 A21s」）。
// 用法：node scripts/desktop-typing.mjs --base http://localhost:3203 [--cpu 4] [--rounds 3] [--only 快速跳轉] [--label base] [--out x.json]
import fs from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { arg } from "./lib/cli.mjs";

const base = arg("base", "http://localhost:3203").replace(/\/$/, "");
const cpu = Number(arg("cpu", "4"));
const rounds = Number(arg("rounds", "3"));
const only = (arg("only", "") || "").split(",").filter(Boolean);
const label = arg("label", "");
const out = arg("out", "");

const scenarios = [
  { name: "快速跳轉：打 radar", path: "/blog", open: async (p) => { await p.locator('button[aria-label^="快速跳轉"]').filter({ visible: true }).first().click(); await p.waitForSelector("dialog.modal[open] input"); }, text: "radar" },
  { name: "記事搜尋：打 Next.js", path: "/blog", focus: "#blog-search", text: "Next.js" },
  { name: "工具：機場距離", path: "/tools/airport-distance", focus: "main input[type=text], main input:not([type])", text: "tokyo" },
  { name: "工具：CSP 分析", path: "/tools/csp", focus: "main textarea", text: "default-src 'self'; img-src data: https:" },
  { name: "工具：METAR 解碼", path: "/tools/metar", focus: "main textarea, main input[type=text]", text: "RJFF 021200Z 33008KT 9999 FEW030 15/08 Q1020" },
  { name: "工具：Cron 說明", path: "/tools/cron", focus: "main input[type=text], main textarea", text: "*/5 9-18 * * 1-5" },
  { name: "工具：日幣比價", path: "/tools/jpy", focus: "main input[inputmode], main input[type=number], main input[type=text]", text: "123456" },
];
const stats = (arr) => {
  const s = [...arr].sort((a, b) => a - b);
  return { n: s.length, max: s.at(-1) ?? 0, p75: s[Math.min(s.length - 1, Math.floor(s.length * 0.75))] ?? 0, avg: Math.round(s.reduce((a, b) => a + b, 0) / (s.length || 1)) };
};

const browser = await chromium.launch({ channel: "chrome", headless: true });
const results = [];
try {
  for (const sc of scenarios) {
    if (only.length && !only.some((k) => sc.name.includes(k))) continue;
    for (let r = 0; r < rounds; r++) {
      const context = await browser.newContext({ viewport: { width: 411, height: 804 }, deviceScaleFactor: 1.75, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      await page.route("**/api/web-vitals", (x) => x.fulfill({ status: 204, body: "" }));
      try {
        const cdp = await context.newCDPSession(page);
        await page.goto(base + sc.path, { waitUntil: "load" });
        await sleep(2500);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
        if (sc.open) await sc.open(page);
        else await page.locator(sc.focus).filter({ visible: true }).first().focus();
        await sleep(1200);
        await page.evaluate(() => {
          window.__ev = [];
          new PerformanceObserver((l) => l.getEntries().forEach((e) => e.interactionId && window.__ev.push({ id: e.interactionId, d: e.duration }))).observe({ type: "event", durationThreshold: 16 });
        });
        for (const ch of sc.text) { await page.keyboard.type(ch); await sleep(120); }
        await sleep(1500);
        const byId = new Map();
        for (const e of await page.evaluate(() => window.__ev)) byId.set(e.id, Math.max(byId.get(e.id) ?? 0, Math.round(e.d)));
        const durs = [...byId.values()];
        const st = stats(durs);
        results.push({ scenario: sc.name, round: r, ...st, all: durs });
        console.log(`${label} ${sc.name} #${r + 1}: n=${st.n} max=${st.max} p75=${st.p75} avg=${st.avg}`);
      } catch (e) {
        console.log(`${label} ${sc.name} #${r + 1}: 失敗 ${String(e.message).split("\n")[0]}`);
      } finally {
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
if (out) fs.writeFileSync(out, JSON.stringify({ base, label, cpu, results }, null, 2));
