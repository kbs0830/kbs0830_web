// 襯線標題的後備字型準不準（2026-12-01，桌機實機檢查抓到文章標題在網頁字型換上時從 3 行變 2 行、CLS 0.12）。
//
// 標題用的 Noto Serif JP 是非同步載入的切片（public/fonts/serif/），到之前先用 globals.css 的 "Noto Serif JP Web Fallback"
// （本機的 Georgia／Times New Roman，照字的種類各自 size-adjust）。兩邊每一行的寬度差太多，字型換上的瞬間標題就會重新斷行、把內文推開。
// 這支在桌機的 Chrome 上（要真的本機字型，所以用 lib/desktop.mjs 開系統 Chrome）量：
//   1. 語料：sitemap 每一頁 HTML 裡 class 有 font-serif 的文字（全站的襯線標題、小標，2026-12-01 是 735 段）
//   2. 每一段在「後備字型」跟「網頁字型」下不換行的總寬度差幾 %——中位數、p90、最大、超過 1% 的有幾段、最差的是哪幾段
//   3. --titles：文章／作品頁的 <h1> 在幾種視窗寬度下，兩種字型的行數一不一樣（一樣＝字型換上時不會推內文）
//   4. --suggest：每一類字（空格、數字、大寫、小寫、各個標點）需要的 size-adjust＝網頁字型的總寬 ÷ 本機字型的總寬（照語料的出現次數加權）
//
// 用法（PowerShell；Git Bash 會把 / 開頭的參數改掉）：
//   node scripts/serif-fallback-check.mjs                         現在線上的後備字型差多少
//   node scripts/serif-fallback-check.mjs --css <檔案>            換成這份 @font-face（還沒部署的候選）再量一次，跟現在的並排
//   node scripts/serif-fallback-check.mjs --titles [--widths 360,411,640,824,1366]
//   node scripts/serif-fallback-check.mjs --suggest [--fonts "Georgia|Times New Roman"]
//   --base http://localhost:<port>：量測試站（先 node scripts/test-server.js start）
// 什麼時候要重跑：換標題字型、改字重、改 globals.css 那幾條 @font-face，或 --titles 開始有一堆標題行數不同。
// 2026-12-01 的結果：寬度差超過 1% 的 205 段 → 20 段（最大 11.9% → 3.3%）；剩下的是相鄰全形標點的擠壓（「：「」「」，」），
// 那是 Noto Serif JP 跟系統明體的差別，換英數字的後備修不了。只在有這兩個字型的系統有意義（Windows、macOS、iOS）；Android 沒有，那幾條 @font-face 不生效（照字型清單推的，沒在手機上量過）。

import fs from "node:fs";
import { arg, flag } from "./lib/cli.mjs";
import { openDesktop, readDesktopOptions } from "./lib/desktop.mjs";

const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
const FAMILY = "Noto Serif JP Web Fallback";
const TEST_FAMILY = "Serif Fallback Candidate";
const REST = '"Noto Serif TC", Georgia, serif'; // globals.css 的 --font-serif 在後備字型後面那一段
const candidateCss = arg("css", "") ? fs.readFileSync(arg("css", ""), "utf8").replaceAll(FAMILY, TEST_FAMILY) : "";
const widths = arg("widths", "360,411,640,824,1366").split(",").map(Number);
const fonts = arg("fonts", "Georgia|Times New Roman").split("|");

const xml = await fetch(`${base}/sitemap.xml`, { signal: AbortSignal.timeout(20_000) }).then((r) => r.text());
const paths = [...new Set([...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname))];

const desk = await openDesktop(readDesktopOptions());
try {
  const page = await desk.target.newTab(desk.context);
  await page.addInitScript(() => localStorage.setItem("kbs-not-me", "1"));
  if (flag("titles")) await titles(page);
  else await corpus(page);
} finally {
  await desk.close();
}

/** 語料：每一頁 HTML 裡 class 有 font-serif 的元素文字 */
async function serifTexts() {
  const decode = (s) =>
    s
      .replace(/<[^>]+>/g, "")
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replaceAll("&lt;", "<")
      .replaceAll("&gt;", ">")
      .replaceAll("&quot;", '"')
      .replaceAll("&amp;", "&")
      .replace(/\s+/g, " ")
      .trim();
  const texts = new Set();
  let next = 0;
  await Promise.all(
    Array.from({ length: 5 }, async () => {
      while (next < paths.length) {
        let html = "";
        try {
          const res = await fetch(base + paths[next++], { headers: { "User-Agent": "Mozilla/5.0 kbs0830-e2e" }, signal: AbortSignal.timeout(30_000) });
          html = await res.text();
        } catch {}
        for (const m of html.matchAll(/<(h[1-6]|p|span|div|a|summary)\b[^>]*class="[^"]*\bfont-serif\b[^"]*"[^>]*>([\s\S]*?)<\/\1>/g)) {
          const t = decode(m[2]);
          if (t && t.length < 200) texts.add(t);
        }
      }
    }),
  );
  return [...texts];
}

async function corpus(page) {
  const texts = await serifTexts();
  console.log(`語料：${paths.length} 頁、${texts.length} 段不重複的襯線文字（${texts.join("").length} 字）`);
  await page.goto(`${base}/blog`, { waitUntil: "load" });
  if (candidateCss) await page.addStyleTag({ content: candidateCss });
  const r = await page.evaluate(measure, { texts, fonts: flag("suggest") ? fonts : [], families: { current: `"${FAMILY}", ${REST}`, candidate: candidateCss ? `"${TEST_FAMILY}", ${REST}` : "" } });
  const pct = (a, b) => ((a - b) / b) * 100;
  const report = (key, label) => {
    const rows = r.whole.filter((x) => x.final > 0).map((x) => ({ t: x.t, d: pct(x[key], x.final) }));
    const abs = rows.map((x) => Math.abs(x.d)).toSorted((a, b) => a - b);
    console.log(`${label}：寬度差的絕對值 中位數 ${abs[abs.length >> 1].toFixed(2)}%、p90 ${abs[Math.floor(abs.length * 0.9)].toFixed(2)}%、最大 ${abs.at(-1).toFixed(2)}%；超過 1% 的 ${abs.filter((x) => x > 1).length} 段、超過 0.5% 的 ${abs.filter((x) => x > 0.5).length} 段（共 ${rows.length}）`);
    for (const x of rows.toSorted((a, b) => Math.abs(b.d) - Math.abs(a.d)).slice(0, 6)) console.log(`   ${x.d > 0 ? "+" : ""}${x.d.toFixed(2)}%「${x.t.slice(0, 60)}」`);
  };
  console.log(`（字重 ${r.weight}；正數＝後備字型比較寬）`);
  report("current", "現在的後備字型");
  if (candidateCss) report("candidate", "候選的後備字型");
  if (flag("suggest")) suggest(r);
}

/** 每一類字需要的 size-adjust。字母照類別（同一類同一個大小，後備字型看起來才不會忽大忽小），標點一個字一個比例，自己併桶 */
function suggest(r) {
  const klass = (c) => (c === 0x20 ? "空格" : c >= 0x30 && c <= 0x39 ? "數字" : c >= 0x41 && c <= 0x5a ? "大寫" : c >= 0x61 && c <= 0x7a ? "小寫" : null);
  for (const f of r.have) {
    console.log(`\n${f}：`);
    const sum = {};
    for (const x of r.chars) {
      const k = klass(x.cp) ?? `U+${x.cp.toString(16).toUpperCase().padStart(4, "0")} ${JSON.stringify(x.ch)}`;
      const s = (sum[k] ??= { a: 0, b: 0, n: 0, ratios: [] });
      s.a += x.final * x.n;
      s.b += x.local[f] * x.n;
      s.n += x.n;
      if (x.local[f] > 0) s.ratios.push(x.final / x.local[f]);
    }
    for (const [k, s] of Object.entries(sum).toSorted((a, b) => b[1].n - a[1].n)) {
      if (!s.b) continue;
      const S = (s.a / s.b) * 100;
      const spread = s.ratios.length > 1 ? `，各字 ${(Math.min(...s.ratios) * 100).toFixed(0)}～${(Math.max(...s.ratios) * 100).toFixed(0)}%` : "";
      console.log(`   ${k}（出現 ${s.n} 次）：size-adjust ${S.toFixed(2)}%${spread}｜ascent-override ${(11510 / S).toFixed(2)}%、descent-override ${(2861 / S).toFixed(2)}%`);
    }
  }
  if (r.missing.length) console.log(`\n這台沒有的字型：${r.missing.join("、")}`);
}

async function titles(page) {
  const list = paths.filter((p) => /^\/(en\/)?(blog|projects)\//.test(p));
  const family = candidateCss ? `"${TEST_FAMILY}", ${REST}` : `"${FAMILY}", ${REST}`;
  const rows = [];
  for (const p of list) {
    await page.setViewportSize({ width: 1366, height: 768 });
    await page.goto(base + p, { waitUntil: "load" });
    if (candidateCss) await page.addStyleTag({ content: candidateCss });
    const at = {};
    for (const w of widths) {
      await page.setViewportSize({ width: w, height: 800 });
      at[w] = await page.evaluate(async (fallback) => {
        const h = document.querySelector("h1");
        if (!h) return null;
        const cs = getComputedStyle(h);
        await document.fonts.load(`${cs.fontWeight} ${cs.fontSize} "Noto Serif JP"`, h.textContent).catch(() => {});
        await document.fonts.ready;
        const lines = () => Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight));
        const final = lines();
        const prev = h.style.fontFamily;
        h.style.fontFamily = fallback;
        const fb = lines();
        h.style.fontFamily = prev;
        return { title: h.textContent, final, fb };
      }, family);
    }
    rows.push({ path: p, at });
  }
  console.log(`${candidateCss ? "候選" : "現在"}的後備字型，${rows.length} 個標題：`);
  for (const w of widths) {
    const flips = rows.filter((r) => r.at[w] && r.at[w].final !== r.at[w].fb);
    console.log(`  寬 ${w}px：行數不同的 ${flips.length} 個${flips.map((r) => `\n     ${r.path}：後備 ${r.at[w].fb} 行 → 網頁字型 ${r.at[w].final} 行「${r.at[w].title.slice(0, 36)}」`).join("")}`);
  }
}

/** 在頁面裡跑：每一段在各種字型下不換行的寬度；--suggest 時另外量每個字在本機字型下的寬度 */
async function measure({ texts, fonts, families }) {
  const all = texts.join("");
  const weight = getComputedStyle(document.querySelector("h1")).fontWeight;
  // 一次載太多字會逾時：分批請瀏覽器把用得到的切片載進來
  for (let i = 0; i < all.length; i += 400) await document.fonts.load(`${weight} 30px "Noto Serif JP"`, all.slice(i, i + 400)).catch(() => {});
  await document.fonts.ready;
  const span = document.createElement("span");
  span.style.cssText = `position:absolute;left:-9999px;top:0;white-space:pre;font-size:100px;font-weight:${weight};line-height:1`;
  document.body.append(span);
  const w = (s, family) => {
    span.style.fontFamily = family;
    span.textContent = s;
    return span.getBoundingClientRect().width;
  };
  const finalFamily = getComputedStyle(document.querySelector("h1")).fontFamily;
  const whole = texts.map((t) => ({ t, final: w(t, finalFamily), current: w(t, families.current), candidate: families.candidate ? w(t, families.candidate) : 0 }));
  const probe = "mmmmmmmmmmlliWQ@";
  const have = fonts.filter((f) => w(probe, `"${f}", monospace`) !== w(probe, "monospace"));
  const count = {};
  for (const ch of all) count[ch] = (count[ch] ?? 0) + 1;
  // 只看本機拉丁字型有字的範圍；漢字、全形標點兩邊都是 1em，不用量
  const latin = (c) => (c >= 0x20 && c <= 0x7e) || (c >= 0xa0 && c <= 0x24f) || (c >= 0x2010 && c <= 0x2033);
  const chars = have.length
    ? Object.keys(count)
        .filter((ch) => latin(ch.codePointAt(0)))
        .map((ch) => ({ ch, cp: ch.codePointAt(0), n: count[ch], final: w(ch, finalFamily), local: Object.fromEntries(have.map((f) => [f, w(ch, `"${f}"`)])) }))
    : [];
  span.remove();
  return { whole, chars, have, missing: fonts.filter((f) => !have.includes(f)), weight };
}
