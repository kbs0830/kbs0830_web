// 「像真人一樣往下捲」的逐屏截圖（2026-12-08）：給 Gemini 看畫面、三家討論、改前改後對照用。
//
//   node scripts/page-shots.mjs --out <資料夾> [--before https://kbs0830.com] [--after http://localhost:3207] \
//        [--paths /,/tools] [--sizes mobile,desktop] [--theme light|dark|both] [--max 8]
//
// 輸出：<out>/<before|after>-<頁>-<mobile|desktop>-<light|dark>-NN.png，一屏一張（每屏跟上一屏重疊 10%，看得出接縫前後）；
//       <out>/shots.json 記每頁總高度、幾屏，回報「手機幾個螢幕高」直接用。
//
// 為什麼不用 fullPage 截圖（使用者 2026-12-08：「你的長截圖會有bug」）：fullPage 會把視窗撐成整頁那麼高，
//   - fixed 的 Hero 背景／3D canvas 被拉長（漸層變色、線條變形）
//   - IntersectionObserver 的捲動淡入（<Reveal>）在撐高的視窗裡判斷錯誤，整個區塊空白
//   所以改成照真人的視窗大小，一屏一屏捲、每屏等淡入跑完再拍「看得到的畫面」。
// 只想要逐像素比對字型、版面：用 scripts/shot-compare.mjs（那支刻意關掉動畫與 canvas）。
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { arg } from "./lib/cli.mjs";

const out = arg("out");
if (!out) {
  console.error("要 --out <資料夾>");
  process.exit(2);
}
const targets = /** @type {[string, string][]} */ (
  [["before", arg("before")], ["after", arg("after")]].filter(([, u]) => u)
);
if (targets.length === 0) targets.push(["live", "https://kbs0830.com"]);
const paths = arg("paths", "/").split(",");
const SIZES = {
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 },
  desktop: { viewport: { width: 1440, height: 900 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 },
};
const sizes = /** @type {(keyof typeof SIZES)[]} */ (arg("sizes", "mobile,desktop").split(","));
const themeArg = arg("theme", "light");
const themes = /** @type {("light" | "dark")[]} */ (themeArg === "both" ? ["light", "dark"] : [themeArg]);
const max = Number(arg("max", "12"));

fs.mkdirSync(out, { recursive: true });
const slug = (/** @type {string} */ p) => (p === "/" ? "home" : p.replace(/^\/|\/$/g, "").replace(/[^\w-]+/g, "_"));
const browser = await chromium.launch();
/** @type {Record<string, { height: number, viewport: number, screens: number, shots: number }>} */
const report = {};
try {
  for (const [label, base] of targets) {
    for (const p of paths) {
      for (const size of sizes) {
        for (const theme of themes) {
          const ctx = await browser.newContext({ ...SIZES[size], colorScheme: theme });
          // 網站的主題偵測讀 localStorage（layout.tsx 的 inline script），兩邊都設才不會被上次的選擇蓋掉
          await ctx.addInitScript((t) => localStorage.setItem("theme", t), theme);
          const page = await ctx.newPage();
          await page.goto(base + p, { waitUntil: "load", timeout: 60_000 });
          // 有些頁一直有請求（雷達、/ask 暖機）等不到 networkidle；頁面自己導向（例如語言）時舊的 context 會被換掉，所以每步都容錯
          await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
          await page.evaluate(() => document.fonts.ready).catch(() => {});
          await page.waitForTimeout(1500);
          const vh = SIZES[size].viewport.height;
          const step = Math.round(vh * 0.9);
          let shots = 0;
          let height = 0;
          for (let y = 0; shots < max; y += step) {
            await page.evaluate((top) => window.scrollTo({ top, behavior: "instant" }), y);
            await page.waitForTimeout(900); // 淡入（--ease-ma，約 0.6 秒）跑完
            height = await page.evaluate(() => document.documentElement.scrollHeight); // 串流、淡入可能改變總高，每屏重量
            const name = `${label}-${slug(p)}-${size}-${theme}-${String(++shots).padStart(2, "0")}.png`;
            await page.screenshot({ path: path.join(out, name) });
            if (y + vh >= height) break;
          }
          const key = `${label} ${p} ${size} ${theme}`;
          report[key] = { height, viewport: vh, screens: Math.round((height / vh) * 10) / 10, shots };
          console.log(`${key}：高 ${height}px＝${report[key].screens} 屏，拍 ${shots} 張`);
          await ctx.close();
        }
      }
    }
  }
} finally {
  await browser.close();
}
fs.writeFileSync(path.join(out, "shots.json"), JSON.stringify(report, null, 1));
