// 手機實機的「打字」回應時間（2026-12-02，新技術第五輪 A2：scheduler.yield 拆長任務前後比較用）。
// phone-interact 只量按按鈕；這支量打字：快速跳轉搜尋框、記事搜尋、幾個工具頁的輸入框。
// 每個場景：開頁→聚焦輸入框→一個字一個字打（CDP Input.dispatchKeyEvent，間隔 120ms，接近手機鍵盤的速度）
// 量 Event Timing（跟 INP 同一種量法：按下→下一次畫面）：每個按鍵互動取 duration，輸出 最大／p75／平均。
// 用法：node scripts/phone-typing.mjs [--base http://localhost:3201] [--rounds 3] [--only 快速跳轉,記事] [--out <json>] [--label A]
// 前提同 phone-interact：手機亮著、解鎖、沒有別的程式連著 DevTools。預設結束不關螢幕；全部量完那一支加 --screen-off。

import fs from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { pickDevice, unstickEmptyTabs } from "./lib/android.mjs";
import { arg, flag } from "./lib/cli.mjs";
import { openTab } from "./lib/page-check.mjs";

const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
const rounds = Number(arg("rounds", "3"));
const only = (arg("only", "") || "").split(",").filter(Boolean);
const out = arg("out", "");
const label = arg("label", "");

const dev = pickDevice({ serial: arg("serial"), model: arg("model", "SM-A217F") });
const busy = dev.busy();
if (busy.length) {
  console.error("別的程式正連著手機 DevTools，等它跑完。");
  process.exit(3);
}
dev.keepAwake();
if (!dev.awake().ok) {
  console.error("手機螢幕關著或鎖定，先解鎖。");
  process.exit(2);
}
const local = /^https?:\/\/(localhost|127\.0\.0\.1)/.test(base);
const reverse = local ? dev.reverse(Number(new URL(base).port || 80)) : null;

const scenarios = [
  {
    name: "快速跳轉：打 radar",
    path: "/blog",
    open: async (page) => {
      await page.locator('button[aria-label^="快速跳轉"]').filter({ visible: true }).first().click();
      await page.waitForSelector("dialog.modal[open] input", { timeout: 8000 });
    },
    text: "radar",
  },
  { name: "記事搜尋：打 Next.js", path: "/blog", focus: "#blog-search", text: "Next.js" },
  { name: "工具：機場距離", path: "/tools/airport-distance", focus: "main input[type=text], main input:not([type])", text: "tokyo" },
  { name: "工具：CSP 分析", path: "/tools/csp", focus: "main textarea", text: "default-src 'self'; img-src data: https:" },
  { name: "工具：METAR 解碼", path: "/tools/metar", focus: "main textarea, main input[type=text]", text: "RJFF 021200Z 33008KT 9999 FEW030 15/08 Q1020" },
  { name: "工具：Cron 說明", path: "/tools/cron", focus: "main input[type=text], main textarea", text: "*/5 9-18 * * 1-5" },
  { name: "工具：日幣比價", path: "/tools/jpy", focus: "main input[inputmode], main input[type=number], main input[type=text]", text: "123456" },
];

/** 每個互動（interactionId）取最長的事件；回傳排序後的 ms 陣列 */
function stats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const q = (p) => s[Math.min(s.length - 1, Math.floor(s.length * p))] ?? 0;
  return { n: s.length, max: s.at(-1) ?? 0, p75: q(0.75), avg: Math.round(s.reduce((a, b) => a + b, 0) / (s.length || 1)) };
}

const results = [];
const fwd = dev.forwardDevtools();
let browser;
try {
  await unstickEmptyTabs(fwd.port);
  browser = await chromium.connectOverCDP(`http://localhost:${fwd.port}`, { timeout: 60_000 });
  const context = browser.contexts()[0];
  for (const sc of scenarios) {
    if (only.length && !only.some((k) => sc.name.includes(k))) continue;
    for (let r = 0; r < rounds; r++) {
      const page = await openTab(context, { settleMs: 800 });
      try {
        await page.addInitScript(() => localStorage.setItem("kbs-not-me", "1")).catch(() => {});
        await page.goto(base + sc.path, { waitUntil: "load", timeout: 45_000 });
        await sleep(2500); // 等水合
        if (sc.open) await sc.open(page);
        else {
          const loc = page.locator(sc.focus).filter({ visible: true }).first();
          await loc.scrollIntoViewIfNeeded({ timeout: 8000 });
          await loc.focus();
        }
        await sleep(1200);
        await page.evaluate(() => {
          window.__ev = [];
          new PerformanceObserver((l) => l.getEntries().forEach((e) => e.interactionId && window.__ev.push({ id: e.interactionId, name: e.name, d: e.duration }))).observe({ type: "event", durationThreshold: 16, buffered: false });
        });
        const cdp = await context.newCDPSession(page);
        // 一個字一個字打：keyDown（帶 text）→ keyUp
        for (const ch of sc.text) {
          await cdp.send("Input.dispatchKeyEvent", { type: "keyDown", text: ch, key: ch, unmodifiedText: ch });
          await cdp.send("Input.dispatchKeyEvent", { type: "keyUp", key: ch });
          await sleep(120);
        }
        await sleep(1500);
        const ev = await page.evaluate(() => window.__ev);
        const byId = new Map();
        for (const e of ev) byId.set(e.id, Math.max(byId.get(e.id) ?? 0, Math.round(e.d)));
        const durs = [...byId.values()];
        const typed = await page.evaluate(() => document.activeElement?.value ?? document.activeElement?.textContent ?? "");
        results.push({ scenario: sc.name, round: r, typedOk: String(typed).length > 0, ...stats(durs), all: durs });
        console.log(`${label} ${sc.name} #${r + 1}: n=${durs.length} max=${stats(durs).max} p75=${stats(durs).p75} avg=${stats(durs).avg}${durs.length ? "" : "（沒有 ≥16ms 的互動）"}`);
        await cdp.detach().catch(() => {});
      } catch (e) {
        console.log(`${label} ${sc.name} #${r + 1}: 失敗 ${String(e.message).split("\n")[0]}`);
        results.push({ scenario: sc.name, round: r, error: String(e.message).split("\n")[0] });
      } finally {
        await page.close().catch(() => {});
      }
    }
  }
} finally {
  await browser?.close().catch(() => {});
  fwd.remove();
  reverse?.remove();
}
if (out) fs.writeFileSync(out, JSON.stringify({ base, label, results }, null, 2));
