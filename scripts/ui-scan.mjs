// 全站手機版面掃描（2026-11-30，使用者：「介面有問題不好看直接修！要好的UI跟UX」）：桌機的 Chromium 開手機寬度（預設 411px，Galaxy A21s 的 CSS 寬），
// 把 sitemap 每一頁跑一遍，找出看截圖很難一頁一頁抓到的排版問題。幾分鐘跑完；實機（真的字型、真的 GPU）用 phone-check.mjs 補。
//
// 檢查：
//   - 懸空的「·」：換行後「·」掛在行尾或出現在行首（修法：<DotList>）
//   - 標題詞中間斷行：h1～h4 的中文在一個詞中間換行（Intl.Segmenter 切詞判斷；修法：<Phrase>）
//   - 小字：看得到的字小於 11px（手機）／10px（寬度 640px 以上——桌機的小標設計上就是 10px）
//   - 一字一行／孤字（2026-12-01 A21s 全站掃描加的）：表格格子、清單、按鈕裡的中文被表格自動排版擠成一個字寬（「軟／體」「多／雲」），
//     或三行以內的短文字最後一行只剩一個字（「臺灣桃園國際機／場」）。修法看情況：第一欄 break-keep、短字 whitespace-nowrap、
//     全名用 <Phrase>＋text-balance；td／dd 已經全站 text-wrap: pretty。只算同一個文字節點裡的折行（兩個區塊各一行不算）
//   - axe：WCAG 2.1 AA＋2.2 的點擊目標大小（target-size），開「減少動態效果」掃（捲動淡入的起點是 opacity 0.01，不開會誤報對比）
//
// 用法：node scripts/ui-scan.mjs [--base http://localhost:3201] [--width 411] [--dark] [--only dots,breaks,small,orphans,axe] [--paths /,/blog]
//   --width：預設 411（手機）。平板 824；桌機 1366、1920（2026-12-01：768 以上當成桌機——沒有觸控、DPR 1、視窗高 768，
//            標題換行跟「·」的位置每個寬度都不一樣，改版面時手機、桌機各掃一次）
//   --base 預設正式站；測還沒部署的版本先 `node scripts/test-server.js start`。sitemap 一律從正式站讀（測試站的網址也照那份）
// 輸出：終端機列出問題（同一種問題合併、列出現在哪些頁）；有問題時 exit code 1。

import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const arg = (name, fallback) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 && process.argv[i + 1] && !process.argv[i + 1].startsWith("--") ? process.argv[i + 1] : fallback;
};
const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
const width = Number(arg("width", "411"));
const dark = process.argv.includes("--dark");
const only = arg("only", "dots,breaks,small,orphans,axe").split(",");
const mobile = width < 768; // 跟 HeroBackground 判斷手機／桌機同一條線
const minPx = width < 640 ? 11 : 10; // Tailwind 的 sm:（640px）以上用桌機的字級：text-[11px] sm:text-[10px]
let paths = arg("paths", "")
  .split(",")
  .filter(Boolean);
if (!paths.length) {
  const xml = await fetch("https://kbs0830.com/sitemap.xml", { signal: AbortSignal.timeout(20_000) }).then((r) => r.text());
  paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname))];
}

const browser = await chromium.launch();
const ctx = await browser.newContext({
  viewport: { width, height: mobile ? Math.round(width * 1.95) : 768 },
  deviceScaleFactor: mobile ? 1.75 : 1,
  isMobile: mobile,
  hasTouch: mobile,
  reducedMotion: "reduce",
  colorScheme: dark ? "dark" : "light",
});
await ctx.addInitScript((t) => localStorage.setItem("theme", t), dark ? "dark" : "light");

const found = []; // { kind, sig, page }
let next = 0;
async function worker() {
  const page = await ctx.newPage();
  while (next < paths.length) {
    const p = paths[next++];
    try {
      await page.goto(base + p, { waitUntil: "load", timeout: 30_000 });
      await sleep(600);
      const r = await page.evaluate(scan, { only, minPx });
      for (const x of r) found.push({ ...x, page: p });
      if (only.includes("axe")) {
        const a = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).exclude("canvas").analyze();
        for (const v of a.violations) found.push({ kind: `axe ${v.id}（${v.impact}）`, sig: v.nodes.slice(0, 2).map((n) => String(n.target.at(-1)).slice(0, 60)).join(" ｜ "), page: p, n: v.nodes.length });
      }
    } catch (e) {
      found.push({ kind: "打不開", sig: String(e.message).split("\n")[0].slice(0, 80), page: p });
    }
  }
  await page.close();
}
await Promise.all(Array.from({ length: 4 }, worker));
await browser.close();

const groups = new Map();
for (const f of found) {
  const k = `${f.kind}｜${f.sig}`;
  const g = groups.get(k) ?? { kind: f.kind, sig: f.sig, pages: [] };
  g.pages.push(f.page);
  groups.set(k, g);
}
console.log(`${base}，${width}px${dark ? "、深色" : ""}，${paths.length} 頁：${groups.size ? `${groups.size} 種問題` : "沒有問題"}`);
for (const g of [...groups.values()].sort((a, b) => a.kind.localeCompare(b.kind) || b.pages.length - a.pages.length)) {
  console.log(`- ${g.kind}：${g.sig}  ← ${g.pages.length} 頁：${g.pages.slice(0, 4).join(" ")}${g.pages.length > 4 ? " …" : ""}`);
}
if (groups.size) process.exitCode = 1;

/** 在頁面裡跑：懸空的「·」、標題詞中間斷行、小字、一字一行／孤字 */
function scan({ only, minPx }) {
  const out = [];
  const skip = (el) => !el || el.closest("[inert], dialog:not([open]), [hidden], .sr-only, svg, canvas, script, style, noscript, [aria-hidden=true]") || !el.checkVisibility({ contentVisibilityAuto: true });
  const charRect = (n, k) => {
    const rg = document.createRange();
    rg.setStart(n, k);
    rg.setEnd(n, k + 1);
    return rg.getClientRects()[0];
  };
  const tag = (el) => `${el.tagName.toLowerCase()}${typeof el.className === "string" && el.className ? "." + el.className.split(/\s+/).slice(0, 2).join(".") : ""}`;

  if (only.includes("dots")) {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const v = n.nodeValue;
      // <pre> 的換行是作者寫好的（white-space: pre），行尾的「·」不是自動換行造成的——文章裡示範錯誤寫法的程式碼區塊會被誤報（2026-12-01）
      if (!v.includes("·") || skip(n.parentElement) || n.parentElement.closest("pre")) continue;
      for (let k = v.indexOf("·"); k >= 0; k = v.indexOf("·", k + 1)) {
        const dot = charRect(n, k);
        if (!dot?.height) continue;
        let a = k + 1;
        while (a < v.length && /\s/.test(v[a])) a++;
        let b = k - 1;
        while (b >= 0 && /\s/.test(v[b])) b--;
        const after = a < v.length ? charRect(n, a) : null;
        const before = b >= 0 ? charRect(n, b) : null;
        if (after && after.top > dot.top + dot.height / 2) out.push({ kind: "懸空的「·」（行尾）", sig: `${tag(n.parentElement)}「${v.trim().slice(0, 30)}」` });
        if (before && before.top + before.height / 2 < dot.top) out.push({ kind: "懸空的「·」（行首）", sig: `${tag(n.parentElement)}「${v.trim().slice(0, 30)}」` });
      }
    }
  }

  if (only.includes("breaks")) {
    const seg = new Intl.Segmenter("zh-Hant", { granularity: "word" });
    for (const el of document.querySelectorAll("h1, h2, h3, h4")) {
      if (skip(el)) continue;
      const chars = [];
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) {
        if (n.parentElement.closest("code, svg")) continue;
        for (let k = 0; k < n.nodeValue.length; k++) chars.push({ ch: n.nodeValue[k], top: /\s/.test(n.nodeValue[k]) ? null : Math.round(charRect(n, k)?.top ?? NaN) });
      }
      const fs = parseFloat(getComputedStyle(el).fontSize);
      const lines = [];
      for (const t of [...new Set(chars.map((c) => c.top).filter((t) => Number.isFinite(t)))].sort((x, y) => x - y)) if (!lines.length || t - lines.at(-1) > fs / 2) lines.push(t);
      if (lines.length < 2) continue;
      const lineOf = (t) => (t === null || !Number.isFinite(t) ? null : lines.findIndex((L, j) => j === lines.length - 1 || t < (L + lines[j + 1]) / 2));
      const text = chars.map((c) => c.ch).join("");
      let pos = 0;
      for (const s of seg.segment(text)) {
        if (s.isWordLike && s.segment.length >= 2 && /[一-鿿]/.test(s.segment)) {
          const ls = new Set(chars.slice(pos, pos + s.segment.length).map((c) => lineOf(c.top)).filter((x) => x !== null));
          if (ls.size > 1) out.push({ kind: "標題詞中間斷行", sig: `${el.tagName.toLowerCase()}「${s.segment}」｜${text.trim().slice(0, 30)}` });
        }
        pos += s.segment.length;
      }
    }
  }

  if (only.includes("small")) {
    for (const el of document.querySelectorAll("body *")) {
      if (skip(el)) continue;
      if (![...el.childNodes].some((n) => n.nodeType === 3 && /\p{L}|\d/u.test(n.nodeValue))) continue;
      const fs = parseFloat(getComputedStyle(el).fontSize);
      if (fs < minPx) out.push({ kind: `小於 ${minPx}px 的字`, sig: `${fs}px ${tag(el)}「${(el.textContent || "").trim().slice(0, 16)}」` });
    }
  }
  if (only.includes("orphans")) {
    const han = /\p{Script=Han}/u;
    const SEL = "td, th, dt, dd, li, button, label, figcaption";
    for (const el of document.querySelectorAll(SEL)) {
      if (skip(el) || el.closest("pre, code")) continue;
      // line-clamp 的元素：被截掉的行還是有位置，會誤報（例：/tools 一行說明）
      if (getComputedStyle(el).webkitLineClamp !== "none") continue;
      const chars = [];
      let ni = 0;
      const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode(), ni++) {
        // <code> 裡的字照算（「找／到 `tsc6`」的「到」後面還有字，不是孤字）
        if (n.parentElement.closest(SEL) !== el || n.parentElement.closest("svg")) continue;
        for (let k = 0; k < n.nodeValue.length; k++) {
          if (!n.nodeValue[k].trim()) continue;
          const rc = charRect(n, k);
          if (rc?.width) chars.push({ ch: n.nodeValue[k], top: rc.top, ni });
        }
      }
      // 分行；cont＝這一行第一個字跟上一行最後一個字在同一個文字節點（真的是自動折行）
      const lines = [];
      for (const c of chars) {
        const L = lines.at(-1);
        if (L && Math.abs(L.top - c.top) < 4) {
          L.s += c.ch;
          L.end = c.ni;
        } else lines.push({ top: c.top, s: c.ch, cont: !!L && L.end === c.ni, end: c.ni });
      }
      if (lines.length < 2) continue;
      const lone = (L) => L.cont && [...L.s].length === 1 && han.test(L.s);
      const text = lines.map((L) => L.s).join("／").slice(0, 40);
      if (lines.filter(lone).length >= 2) out.push({ kind: "一字一行（欄位太窄）", sig: `${tag(el)}「${text}」` });
      // 孤字只看短的格子、標籤、按鈕；li 多半是內文段落（全站已經 text-wrap: pretty，剩下的是瀏覽器排不掉的）
      else if (el.tagName !== "LI" && lines.length <= 3 && lone(lines.at(-1))) out.push({ kind: "最後一行只剩一個字", sig: `${tag(el)}「${text}」` });
    }
  }
  return out;
}
