// 全站對齊檢查（2026-12-02，使用者：「對齊看起來真的很重要」）：sitemap 每一頁 × 390／768／1280／1440px（淺色），
// 量同排卡片頂底、左緣格線、卡片內距／間距、圖示跟文字的垂直置中，出一份報告（表格＋每種問題一張截圖，問題元素用紅框框起來）。
// 量法、門檻、刻意排除的清單（寫了理由）都在 scripts/lib/align.mjs；e2e/alignment.spec.ts 用同一份擋改版。
//
// 用法：
//   node scripts/test-server.js start                                   先起測試站（3200～3299）
//   node scripts/align-check.mjs --base http://localhost:3204           全站、四個寬度、四項（約 15～25 分鐘）
//   node scripts/align-check.mjs --base … --paths /,/blog --widths 1440 --only rows,icons
//   --no-motion：不量「動畫中」（<Reveal> 播放期間同排卡片一高一低，要重新載入頁面一排一排捲，比較慢）
//   --shots 0：不截圖
// 從 Git Bash 跑要先 `export MSYS_NO_PATHCONV=1`（不然 /blog 會變成 C:/Program Files/Git/blog）。
// 輸出：<暫存>/kbs0830-align/<時間>/report.md、results.json、截圖；終端機印一樣的表。有問題時 exit code 1。

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";
import { arg, flag } from "./lib/cli.mjs";
import { ALIGN_EXCLUDE, ALIGN_WIDTHS, alignScan, probeRevealRows, settle, viewportFor } from "./lib/align.mjs";

const base = arg("base", "");
if (!base) {
  console.error("要給 --base（例：先 node scripts/test-server.js start，再 --base http://localhost:3204）。不要對正式站跑：會把整站捲過四遍");
  process.exit(2);
}
const widths = arg("widths", ALIGN_WIDTHS.join(",")).split(",").map(Number);
const only = arg("only", "rows,left,spacing,icons").split(",");
const motion = !flag("no-motion") && only.includes("rows");
const maxShots = Number(arg("shots", "1")); // 每種問題截幾張
let paths = arg("paths", "").split(",").filter(Boolean);
if (!paths.length) {
  const xml = await fetch(`${base}/sitemap.xml`, { signal: AbortSignal.timeout(20_000) }).then((r) => r.text());
  paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname))];
}
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const out = arg("out", path.join(os.tmpdir(), "kbs0830-align", stamp));
fs.mkdirSync(out, { recursive: true });
const exclude = ALIGN_EXCLUDE.map(([s]) => s);
console.log(`${base}：${paths.length} 頁 × ${widths.join("／")}px，檢查 ${only.join("、")}${motion ? "＋動畫中" : ""} → ${out}`);

const browser = await chromium.launch();
/** @type {{ width: number, page: string, check: string, kind: string, sig: string, px: number, shot?: string }[]} */
const found = [];
const shotCount = new Map();
const slug = (s) => s.replace(/[^\w一-鿿-]+/g, "_").slice(0, 60);

for (const width of widths) {
  const ctx = await browser.newContext({ ...viewportFor(width), colorScheme: "light", serviceWorkers: "block" });
  await ctx.addInitScript(() => localStorage.setItem("theme", "light"));
  await ctx.route("**/api/web-vitals", (r) => r.fulfill({ status: 204 }));
  let next = 0;
  const t0 = Date.now();
  const worker = async () => {
    const page = await ctx.newPage();
    while (next < paths.length) {
      const p = paths[next++];
      try {
        await page.goto(base + p, { waitUntil: "load", timeout: 30_000 });
        await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => {});
        if (motion) {
          for (const r of await probeRevealRows(page)) {
            if (r.max >= 1.95) {
              const f = { width, page: p, check: "rows", kind: "同排卡片頂端不齊（淡入動畫播放中）", sig: `${r.where}：播完 ${r.final}px`, px: r.max };
              found.push(f);
              await shoot(page, f, r.sels, true);
            }
          }
          await page.goto(base + p, { waitUntil: "load", timeout: 30_000 });
          await page.waitForLoadState("networkidle", { timeout: 8_000 }).catch(() => {});
        }
        await settle(page);
        const res = await page.evaluate(alignScan, { only, exclude });
        for (const x of res) {
          const f = { width, page: p, check: x.check, kind: x.kind, sig: x.sig, px: x.px };
          found.push(f);
          await shoot(page, f, x.ids.map((id) => `[data-align-hit="${id}"]`));
        }
      } catch (e) {
        found.push({ width, page: p, check: "error", kind: "打不開", sig: String(e.message).split("\n")[0].slice(0, 100), px: 0 });
      }
    }
    await page.close();
  };
  await Promise.all(Array.from({ length: 3 }, worker));
  await ctx.close();
  console.log(`  ${width}px 完成（${Math.round((Date.now() - t0) / 1000)} 秒）`);
}
await browser.close();

/** 每種問題（寬度＋種類＋位置）拍一張：問題元素加紅框，裁到它們的範圍＋邊距 */
async function shoot(page, f, sels, live = false) {
  const key = `${f.width}|${f.kind}|${f.sig.replace(/x=[\d.]+/g, "")}`;
  const n = shotCount.get(key) ?? 0;
  if (n >= maxShots) return;
  shotCount.set(key, n + 1);
  try {
    const box = await page.evaluate(
      ({ sels, live }) => {
        const els = sels.map((s) => document.querySelector(s)).filter(Boolean);
        if (!els.length) return null;
        if (!live) for (const e of els) e.style.outline = "2px solid #e0245e";
        const rs = els.map((e) => e.getBoundingClientRect());
        const l = Math.min(...rs.map((r) => r.left)) + scrollX;
        const t = Math.min(...rs.map((r) => r.top)) + scrollY;
        const r = Math.max(...rs.map((r) => r.right)) + scrollX;
        const b = Math.max(...rs.map((r) => r.bottom)) + scrollY;
        return { l, t, r, b, W: document.documentElement.scrollWidth, H: document.documentElement.scrollHeight };
      },
      { sels, live },
    );
    if (!box) return;
    const pad = 24;
    const x = Math.max(0, box.l - pad);
    const y = Math.max(0, box.t - pad);
    const clip = { x, y, width: Math.min(box.W - x, box.r - box.l + pad * 2), height: Math.min(box.H - y, box.b - box.t + pad * 2, 1200) };
    const file = `${f.width}-${slug(f.page)}-${slug(f.kind)}-${shotCount.size}.png`;
    // 動畫中的那種直接拍視窗（全頁截圖會讓畫面重新排，動畫就播完了）
    if (live) await page.screenshot({ path: path.join(out, file) });
    else {
      await page.screenshot({ path: path.join(out, file), clip, fullPage: true });
      await page.evaluate((sels) => sels.forEach((s) => document.querySelector(s)?.style.removeProperty("outline")), sels);
    }
    f.shot = file;
  } catch {
    // 截不到就算了，報告照出
  }
}

// ---------- 報告 ----------
const groups = new Map();
for (const f of found) {
  const k = `${f.check}|${f.kind}|${f.sig.replace(/x=[\d.]+/g, "x=…")}`;
  const g = groups.get(k) ?? { ...f, widths: new Set(), pages: new Set(), max: 0, shots: [] };
  g.widths.add(f.width);
  g.pages.add(f.page);
  g.max = Math.max(g.max, f.px);
  if (f.shot) g.shots.push(f.shot);
  groups.set(k, g);
}
const ORDER = ["rows", "left", "spacing", "icons", "error"];
const list = [...groups.values()].sort((a, b) => ORDER.indexOf(a.check) - ORDER.indexOf(b.check) || b.max - a.max);
const esc = (s) => String(s).replaceAll("|", "\\|");
const lines = [
  `# 對齊檢查 ${stamp}`,
  "",
  `${base}，${paths.length} 頁 × ${widths.join("／")}px（淺色），${list.length} 種問題、共 ${found.length} 處。`,
  "",
  "刻意排除：",
  ...ALIGN_EXCLUDE.map(([s, why]) => `- \`${s}\`：${why}`),
  "",
  "| 項目 | 問題 | 偏差 px | 寬度 | 頁面 | 元素 | 截圖 |",
  "|---|---|---|---|---|---|---|",
  ...list.map((g) => {
    const pages = [...g.pages];
    return `| ${g.check} | ${esc(g.kind)} | ${g.max} | ${[...g.widths].sort((a, b) => a - b).join("、")} | ${esc(pages.slice(0, 4).join(" "))}${pages.length > 4 ? ` …共 ${pages.length} 頁` : ""} | ${esc(g.sig)} | ${g.shots[0] ?? ""} |`;
  }),
];
fs.writeFileSync(path.join(out, "report.md"), lines.join("\n") + "\n");
fs.writeFileSync(path.join(out, "results.json"), JSON.stringify({ base, widths, paths, found }, null, 1));
console.log(lines.slice(2).join("\n"));
console.log(`\n報告：${path.join(out, "report.md")}`);
if (list.length) process.exitCode = 1;
