// 實際渲染後，哪些字是用襯線字型（font-family 含 Noto Serif）畫的：給 build-serif-site-slices.py 掃 HTML 漏掉的字對帳（2026-12-04）。
// 用法：node scripts/serif-chars-live.mjs --base http://localhost:3200 --paths /,/en   → 印出每頁的字（含 ::before／::after 的 content）
import { chromium } from "@playwright/test";
import { arg } from "./lib/cli.mjs";
const base = arg("base", "http://localhost:3200");
const paths = arg("paths", "/").split(",");
const browser = await chromium.launch({ channel: "chrome" });
for (const p of paths) {
  const page = await browser.newPage();
  await page.goto(base + p, { waitUntil: "networkidle" });
  const chars = await page.evaluate(() => {
    const out = new Set();
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement;
      if (!el || ["SCRIPT", "STYLE", "NOSCRIPT"].includes(el.tagName)) continue;
      if (/Noto Serif/.test(getComputedStyle(el).fontFamily)) for (const c of n.textContent) if (c.trim()) out.add(c);
    }
    for (const el of document.querySelectorAll("*"))
      for (const ps of ["::before", "::after"]) {
        const cs = getComputedStyle(el, ps);
        if (cs.content && cs.content !== "none" && cs.content !== "normal" && /Noto Serif/.test(cs.fontFamily)) for (const c of cs.content.replace(/^["']|["']$/g, "")) out.add(c);
      }
    return [...out].join("");
  });
  console.log(p, chars.length, chars);
  await page.close();
}
await browser.close();
