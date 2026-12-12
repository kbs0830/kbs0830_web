// SEO 健檢（2026-12-02，待辦「SEO 健檢：12/02 新增的約 200 頁」）：抓 sitemap 裡每個網址的 HTML，一次檢查
// title／description／canonical／hreflang／OG／JSON-LD／FAQ 題數／站內連結（孤兒頁、壞連結）。
// 不開瀏覽器、只打 HTML；對測試站跑（node scripts/test-server.js start），不要對正式站連跑幾百次。
// 用法：node scripts/seo-audit.mjs http://localhost:32xx [--json 輸出檔]；e2e/seo-audit.spec.ts 用同一份當回歸測試。

const SITE = "https://kbs0830.com";
// 長度只是警告（Google 顯示時截斷，不影響收錄）：中文字算 1、半形算 0.5。標題含「· English — PINGWEI LI」後綴，257/627 頁超過 40，不要為此大改標題
const TITLE_MAX = 40;
const DESC_MAX = 120;
export const WARN_TYPES = new Set(["title-long", "desc-long", "no-breadcrumb"]);
const decode = (s) => s.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replace(/&#x27;|&#39;/g, "'").replaceAll("&lt;", "<").replaceAll("&gt;", ">");
const weight = (s) => [...s].reduce((n, c) => n + (/[\x00-\x7f]/.test(c) ? 0.5 : 1), 0);
const attr = (tag, name) => decode(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, "i").exec(tag)?.[1] ?? "");
const tags = (html, re) => html.match(re) ?? [];
const localeOf = (p) => (p === "/en" || p.startsWith("/en/") ? "en" : p === "/ja" || p.startsWith("/ja/") ? "ja" : "zh-Hant");
const norm = (u) => {
  const x = new URL(u, SITE);
  return (x.pathname.length > 1 ? x.pathname.replace(/\/$/, "") : x.pathname) || "/";
};

/** sitemap 路徑＋它宣告的 hreflang（xhtml:link） */
export async function readSitemap(base) {
  const xml = await (await fetch(`${base}/sitemap.xml`, { signal: AbortSignal.timeout(30_000) })).text();
  return [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => ({
    path: norm(/<loc>([^<]+)<\/loc>/.exec(m[1])[1]),
    langs: Object.fromEntries([...m[1].matchAll(/<xhtml:link[^>]*>/g)].map((l) => [attr(l[0], "hreflang"), norm(attr(l[0], "href"))])),
  }));
}

async function pool(items, n, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { for (let k = i++; k < items.length; k = i++) out[k] = await fn(items[k], k); }));
  return out;
}

/**
 * React 串流會把 Suspense 裡的內容先留 `<template id="P:x">` 空位，真正內容隨後塞在 `<div hidden id="S:x">…</div><script>$RS("S:x","P:x")</script>`，
 * 瀏覽器執行 $RS 才搬進去。所以「FAQPage JSON-LD 往後到第一個 </section>」在原始 HTML 裡會被空位截斷，數到的 <details> 時多時少
 * （2026-12-13，天氣頁 JSON-LD 3／畫面 1～2，訪客實際看到 3）。這裡照 $RS 的做法把空位換成內容，再數題目。
 */
export function resolveStreaming(html) {
  const parts = new Map();
  for (const m of html.matchAll(/<div hidden id="S:([0-9a-z]+)">/g)) {
    // 第一個 $RS 的 <script> 前面還帶著函式定義（`$RS=function…;$RS("S:1","P:1")`），所以從呼叫處往回找 </div><script>
    const call = html.indexOf(`$RS("S:${m[1]}","P:${m[1]}")`, m.index);
    const end = call < 0 ? -1 : html.lastIndexOf("</div><script>", call);
    if (end > m.index) parts.set(m[1], html.slice(m.index + m[0].length, end));
  }
  let out = html;
  // 內容裡還可能有下一層空位；每圈至少換掉一個，換不動就停
  for (let n = 0; n < 20; n++) {
    let hit = false;
    out = out.replace(/<template id="P:([0-9a-z]+)"><\/template>/g, (all, id) => {
      const body = parts.get(id);
      if (body === undefined) return all;
      hit = true;
      return body;
    });
    if (!hit) break;
  }
  return out;
}

/** 畫面上的 FAQ 題數：裝著 FAQPage JSON-LD 的那個 <section>（共用 ToolFaq 與專題頁自畫的都算）裡的題目 <details>，先還原串流位置 */
export function visibleFaqCount(rawHtml) {
  const html = resolveStreaming(rawHtml);
  const at = html.search(/"@type":\s*"FAQPage"/);
  const start = at < 0 ? -1 : html.lastIndexOf("<section", at);
  const end = start < 0 ? -1 : html.indexOf("</section>", at);
  const sec = start >= 0 && end > start ? html.slice(start, end) : "";
  // 2026-12-07 頁尾整併：整區外面多包一層可收合的 <details class="group/faq">，那層不是題目，不算
  return (sec.match(/<details\b(?![^>]*group\/faq)/g) ?? []).length;
}

export async function audit(base, { concurrency = 6, log = () => {} } = {}) {
  const entries = await readSitemap(base);
  const paths = new Set(entries.map((e) => e.path));
  const issues = []; // { type, path, detail }
  const add = (type, path, detail = "") => issues.push({ type, path, detail });
  const pages = new Map();

  await pool(entries, concurrency, async (e, idx) => {
    if (idx % 50 === 0) log(`  ${idx}/${entries.length}`);
    const res = await fetch(`${base}${encodeURI(decodeURI(e.path))}`, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
    if (res.status !== 200) return add(res.status >= 300 && res.status < 400 ? "redirect" : "status", e.path, `${res.status}`);
    const html = await res.text();
    const head = html.slice(0, html.indexOf("</head>") + 7);
    const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/.exec(head)?.[1] ?? "");
    const metas = tags(head, /<meta\b[^>]*>/g);
    const meta = (key) => { const t = metas.find((m) => attr(m, "name") === key || attr(m, "property") === key); return t ? attr(t, "content") : ""; };
    const links = tags(head, /<link\b[^>]*>/g);
    const canon = links.filter((l) => attr(l, "rel") === "canonical").map((l) => attr(l, "href"));
    const alts = Object.fromEntries(links.filter((l) => attr(l, "rel") === "alternate" && attr(l, "hreflang")).map((l) => [attr(l, "hreflang"), norm(attr(l, "href"))]));
    const desc = meta("description");
    const loc = localeOf(e.path);
    const page = { title, desc, alts, htmlLang: /<html[^>]*\blang="([^"]*)"/.exec(html)?.[1] ?? "", out: new Set() };
    pages.set(e.path, page);

    // title／description
    if (!title) add("title-missing", e.path);
    else if (weight(title) > TITLE_MAX) add("title-long", e.path, `${weight(title)}：${title}`);
    if (!desc) add("desc-missing", e.path);
    else if (weight(desc) > DESC_MAX) add("desc-long", e.path, `${weight(desc)}`);
    // robots
    if (/noindex/i.test(meta("robots"))) add("noindex-in-sitemap", e.path);
    // canonical：只有一個、指向自己
    if (canon.length !== 1) add("canonical-count", e.path, `${canon.length}`);
    else if (norm(canon[0]) !== e.path || !canon[0].startsWith(SITE)) add("canonical-not-self", e.path, canon[0]);
    // <html lang>
    if (page.htmlLang !== loc) add("html-lang", e.path, `${page.htmlLang}≠${loc}`);
    // OG／Twitter
    for (const k of ["og:title", "og:description", "og:url", "og:image", "og:locale"]) if (!meta(k)) add("og-missing", e.path, k);
    if (!meta("twitter:card")) add("og-missing", e.path, "twitter:card");
    if (meta("og:url") && norm(meta("og:url")) !== e.path) add("og-url-not-self", e.path, meta("og:url"));
    const img = meta("og:image");
    if (img) page.img = img;
    // JSON-LD
    const ld = [...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)];
    const parsed = [];
    for (const m of ld) {
      try { parsed.push(JSON.parse(m[1])); } catch (err) { add("jsonld-parse", e.path, String(err.message).slice(0, 60)); }
    }
    const nodes = parsed.flatMap((d) => (Array.isArray(d) ? d : d["@graph"] ?? [d]));
    const faq = nodes.filter((n) => n["@type"] === "FAQPage");
    if (faq.length > 1) add("faq-duplicate", e.path, `${faq.length}`);
    if (faq[0]) {
      const q = faq[0].mainEntity?.length ?? 0;
      const visible = visibleFaqCount(html);
      if (visible !== q) add("faq-count", e.path, `JSON-LD ${q}／畫面 ${visible}`);
    }
    if (!nodes.some((n) => n["@type"] === "BreadcrumbList") && e.path.replace(/^\/(en|ja)(?=\/)/, "").split("/").length > 2) add("no-breadcrumb", e.path);
    // 站內連結
    for (const m of html.matchAll(/<a\b[^>]*\bhref="(\/[^"#?]*)/g)) {
      const t = norm(decode(m[1]));
      if (t !== e.path) page.out.add(t);
    }
  });

  // hreflang：自己要在裡面、對方要在 sitemap、對方的 hreflang 組要一模一樣、sitemap 的 xhtml:link 跟 HTML 一致、x-default 存在
  const byPath = new Map(entries.map((e) => [e.path, e]));
  for (const [p, pg] of pages) {
    const keys = Object.keys(pg.alts);
    const sm = byPath.get(p).langs;
    if (keys.length === 0 && Object.keys(sm).length === 0) continue;
    if (JSON.stringify(Object.entries(pg.alts).sort(([a], [b]) => a.localeCompare(b))) !== JSON.stringify(Object.entries(sm).sort(([a], [b]) => a.localeCompare(b)))) add("hreflang-vs-sitemap", p, `HTML ${keys}／sitemap ${Object.keys(sm)}`);
    if (!pg.alts["x-default"]) add("hreflang-no-xdefault", p);
    if (!Object.values(pg.alts).includes(p)) add("hreflang-no-self", p);
    for (const [lang, t] of Object.entries(pg.alts)) {
      if (!paths.has(t)) { add("hreflang-target-not-in-sitemap", p, `${lang} → ${t}`); continue; }
      const back = pages.get(t)?.alts;
      if (back && JSON.stringify(Object.entries(back).sort(([a], [b]) => a.localeCompare(b))) !== JSON.stringify(Object.entries(pg.alts).sort(([a], [b]) => a.localeCompare(b)))) add("hreflang-not-mutual", p, `${lang} → ${t} 的組不同`);
      if (lang !== "x-default" && localeOf(t) !== lang) add("hreflang-wrong-lang", p, `${lang} → ${t}`);
    }
  }

  // 重複 title／description（同語言內比；中英日本來就不同字）
  for (const field of ["title", "desc"]) {
    const seen = new Map();
    for (const [p, pg] of pages) if (pg[field]) seen.set(pg[field], [...(seen.get(pg[field]) ?? []), p]);
    for (const [v, ps] of seen) if (ps.length > 1) add(`${field}-duplicate`, ps.join(" , "), v.slice(0, 60));
  }

  // 孤兒頁：沒有任何其他 sitemap 頁連過來
  const indeg = new Map([...paths].map((p) => [p, 0]));
  const dead = new Map();
  for (const [p, pg] of pages) for (const t of pg.out) { if (indeg.has(t)) indeg.set(t, indeg.get(t) + 1); else dead.set(t, [...(dead.get(t) ?? []), p]); }
  for (const [p, n] of indeg) if (n === 0 && pages.has(p)) add("orphan", p);

  // 連到 sitemap 以外的站內網址：抓一次看是不是 200（排除靜態資源、API、.md）
  const extra = [...dead.keys()].filter((t) => !/^\/(_next|api|md|admin)(\/|$)|\.[a-z0-9]{2,5}$/i.test(t));
  await pool(extra, concurrency, async (t) => {
    const r = await fetch(`${base}${encodeURI(decodeURI(t))}`, { redirect: "manual", signal: AbortSignal.timeout(30_000) });
    if (r.status !== 200) add("broken-link", t, `${r.status}，來自 ${dead.get(t).slice(0, 3).join(" , ")}（共 ${dead.get(t).length} 頁）`);
  });

  // OG 圖真的拿得到（同一張只抓一次；網址是正式網域，換成測試站）
  const imgs = [...new Set([...pages.values()].map((p) => p.img).filter(Boolean))];
  await pool(imgs, concurrency, async (u) => {
    const r = await fetch(`${base}${new URL(u).pathname}`, { signal: AbortSignal.timeout(30_000) });
    if (r.status !== 200 || !(r.headers.get("content-type") ?? "").startsWith("image/")) {
      const who = [...pages].filter(([, p]) => p.img === u).map(([k]) => k);
      add("og-image-broken", who.slice(0, 3).join(" , "), `${r.status} ${u}（${who.length} 頁）`);
    }
  });

  return { total: entries.length, fetched: pages.size, issues, errors: issues.filter((i) => !WARN_TYPES.has(i.type)), ogImages: imgs.length };
}

export function summarize(r) {
  const by = {};
  for (const i of r.issues) by[i.type] = (by[i.type] ?? 0) + 1;
  return by;
}
