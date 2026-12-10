// 觸控範圍量測（2026-12-10，觸控範圍 44px 包）：手機寬度逐頁量「獨立的可點目標」框小於 44×44 的數量、文字輸入框字級小於 16px、有文字的元素字級小於 12px、頁面高度（幾個螢幕）。
// axe 的 target-size 只檢查 24px（WCAG 2.2 AA），44px 要靠這支。
//
// 用法（Git Bash 路徑會被改寫成 C:/Program Files/Git/…，要加 MSYS_NO_PATHCONV=1 或改用 --paths-file）：node scripts/touch-target-check.mjs --base http://localhost:3200 [--width 390] [--paths /,/tools,/blog | --paths-file <每行一個路徑的檔案>] [--out result.json] [--dark]
//   --paths 沒給就量 DEFAULT 那幾頁（首頁、/tools、/blog、幾個工具頁）。桌機寬度（--width 1280）看小字：手機的 12px 兜底在 globals.css，桌機也一樣
// 怎麼算：
//   - 目標＝看得到的 a[href]、button、summary、[role=button|tab|link]、文字輸入框、select、textarea；框含 ::before／::after 擴出去的範圍（Hint、複製鈕用這招）
//   - 勾選框／單選框量外層 <label>（使用者點的是整行）
//   - 句子裡的連結不算（inline 例外）：display:inline，而且最近的區塊祖先除了這個連結還有別的文字。表格 inline=true 的另外列在 targets 裡，不計入「獨立目標」
//   - 小字／小輸入框：看得到、有自己的文字節點才算；SVG 裡不算
// 輸出：每頁一行（目標、輸入、小字、螢幕數）＋合計；--out 寫完整 JSON（每個目標的元素、文字、寬高）
// 這支只量不判對錯：改版前後各跑一次，比對數字。測試站沒有即時資料（雷達、統計、天氣），這些頁的螢幕數不能跟正式站比
import { chromium } from "@playwright/test";
import fs from "node:fs";

const arg = (n, d) => {
  const i = process.argv.indexOf(`--${n}`);
  return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : d;
};
const DEFAULT = ["/", "/tools", "/blog", "/projects", "/tools/jpy", "/tools/rent-cost", "/tools/my-trip", "/travel", "/ask", "/about"];
const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
const W = Number(arg("width", "390"));
const out = arg("out", "");
const dark = process.argv.includes("--dark");
const pf = arg("paths-file", "");
const paths = pf ? fs.readFileSync(pf, "utf8").split(/\s+/).filter(Boolean) : arg("paths", "").split(",").filter(Boolean).length ? arg("paths", "").split(",") : DEFAULT;
const browser = await chromium.launch();

const result = {};
let i = 0;
async function worker() {
  const ctx = await browser.newContext({ viewport: { width: +(W), height: +(W) > 700 ? 800 : 844 }, deviceScaleFactor: 2, isMobile: +(W) < 700, hasTouch: +(W) < 700, reducedMotion: "reduce", serviceWorkers: "block", colorScheme: dark ? "dark" : "light" });
  await ctx.route("**/api/web-vitals", (r) => r.abort());
  const page = await ctx.newPage();
  while (i < paths.length) {
    const p = paths[i++];
    try {
      await page.goto(base + p, { waitUntil: "load", timeout: 40000 });
      await page.waitForTimeout(1200);
      // 捲一遍讓 Reveal 進場
      await page.evaluate(async () => { for (let y = 0; y < document.documentElement.scrollHeight; y += 700) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, 0); });
      await page.waitForTimeout(400);
      result[p] = await page.evaluate(() => {
        const who = (el) => `${el.tagName.toLowerCase()}${el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : ""}`;
        const txt = (el) => (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || "").trim().replace(/\s+/g, " ").slice(0, 24);
        const vis = (el) => {
          if (el.closest("svg, canvas, [aria-hidden=true], .sr-only, dialog:not([open]), [hidden], [inert]")) return false;
          if (!el.checkVisibility({ contentVisibilityAuto: true })) return false;
          const r = el.getBoundingClientRect();
          return r.width > 1 && r.height > 1;
        };
        const targets = [];
        const inlineLink = (el) => {
          // WCAG inline 例外：在句子裡的連結（display:inline，最近的區塊祖先除了這個連結還有別的文字）
          if (el.tagName !== "A") return false;
          if (getComputedStyle(el).display !== "inline") return false;
          let blk = el.parentElement;
          while (blk && getComputedStyle(blk).display.startsWith("inline")) blk = blk.parentElement;
          if (!blk) return false;
          const rest = (blk.textContent || "").replace(el.textContent || "", "").replace(/[\s·、。，,()（）→←|/\-–—:：]/g, "");
          return rest.length > 1;
        };
        for (const el of document.querySelectorAll("a[href], button, summary, [role=button], [role=tab], [role=link], input:not([type=hidden]), select, textarea")) {
          if (!vis(el)) continue;
          if (el.closest(".skip-link, [data-skip]")) continue;
          if (el.matches("input[type=checkbox], input[type=radio]") && el.closest("label")) { /* 用外層 label 量 */ }
          const lab = el.matches("input[type=checkbox], input[type=radio]") ? el.closest("label") : null;
          const r = (lab ?? el).getBoundingClientRect();
          // 0 面積或被 clip 的忽略；螢幕外也算（整頁）
          const inline = inlineLink(el);
          // 有 ::before 擴大？用 elementsFromPoint 不準，直接量元素＋偽元素 hit（::before position:absolute inset 負值）
          let w = r.width, h = r.height;
          for (const pe of ["::before", "::after"]) {
            const b = getComputedStyle(el, pe);
            if (b.content !== "none" && b.position === "absolute") {
              const bw = parseFloat(b.width), bh = parseFloat(b.height);
              if (bw > w) w = bw; if (bh > h) h = bh;
            }
          }
          if (w < 43.5 || h < 43.5) targets.push({ el: who(el), t: txt(el), w: Math.round(w), h: Math.round(h), inline });
        }
        const inputs = [];
        for (const el of document.querySelectorAll("input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=submit]):not([type=button]), select, textarea")) {
          if (!vis(el)) continue;
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs < 16) inputs.push({ el: who(el), t: txt(el), fs });
        }
        const small = {}; let smallN = 0; const smallEx = [];
        for (const el of document.querySelectorAll("body *")) {
          if (!vis(el)) continue;
          const own = [...el.childNodes].some((n) => n.nodeType === 3 && /\p{L}|\d/u.test(n.nodeValue));
          if (!own) continue;
          const fs = parseFloat(getComputedStyle(el).fontSize);
          if (fs < 12) { smallN++; small[fs] = (small[fs] ?? 0) + 1; if (smallEx.length < 8) smallEx.push({ fs, el: who(el), t: txt(el) }); }
        }
        const H = document.documentElement.scrollHeight;
        return { h: H, screens: +(H / innerHeight).toFixed(2), targets, inputs, smallN, small, smallEx, overflowX: document.documentElement.scrollWidth - innerWidth };
      });
    } catch (e) { result[p] = { error: String(e).slice(0, 120) }; }
  }
}
await Promise.all([worker(), worker()]);
if (out) fs.writeFileSync(out, JSON.stringify(result, null, 1));
let t = 0, ti = 0, ip = 0, sm = 0;
for (const [p, r] of Object.entries(result)) { if (r.error) { console.log(p, r.error); continue; } const n = r.targets.filter((x) => !x.inline).length; t += n; ti += r.targets.length; ip += r.inputs.length; sm += r.smallN; console.log(p.padEnd(34), "目標<44:", String(n).padStart(3), "(含inline", r.targets.length + ")", "輸入<16:", r.inputs.length, "小字<12:", r.smallN, "螢幕", r.screens); }
console.log("合計 目標(非inline)", t, "含inline", ti, "輸入", ip, "小字", sm);
await browser.close();
