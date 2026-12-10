// 改前／改後 HTML 比對（2026-12-09 模組化，docs/architecture.md「驗證」）：兩台測試站抓同一批網址，去掉 build 才有的雜訊後逐頁比。
//
//   node scripts/refactor/compare-html.mjs --before http://localhost:3200 --after http://localhost:3201 [--out <資料夾>] [--only /tools/jpy]
//
// 網址：sitemap.xml 的 <loc>＋hreflang 替代網址（英文 /en、日文 /ja 版），外加幾個 sitemap 刻意不列的頁（404、/en、/ja 首頁）。
// 去掉的雜訊（兩次 build 本來就會不同，不是程式行為）：
//   - /_next/static/ 底下的檔名（chunk、CSS、media 的 hash）、buildId、Turbopack 模組編號（RSC payload 的 I[數字,…]）
//   - 部署版本、build 時間（頁尾「版本＋最後更新」、BuildInfo）
//   - next/font class 雜湊、metadata 圖片路由（icon、opengraph-image）網址後面的 ?雜湊（＝那支 .tsx 原始碼的雜湊，改 import 路徑就會變；
//     網址路徑本身與圖片內容不變——/icon/*、/opengraph-image 另外比 sha256）、兩台的 port
// 即時資料頁（每次請求都重算、內容跟著時間或資料檔變）：兩台重抓最多 3 次仍不同，就只比「外殼」（見 shell()）。
// 結果：<out>/summary.json、每個不同的頁一個 .diff（前後各一份正規化後的 HTML 也留著）。exit 1＝有差異。
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

const arg = (name, def) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : def;
};
const BEFORE = arg("--before");
const AFTER = arg("--after");
const OUT = arg("--out", path.join(process.cwd(), ".html-compare"));
const ONLY = arg("--only");
const CONCURRENCY = Number(arg("--concurrency", "6"));
if (!BEFORE || !AFTER) {
  console.error("用法：node scripts/refactor/compare-html.mjs --before http://localhost:3200 --after http://localhost:3201");
  process.exit(2);
}
fs.mkdirSync(OUT, { recursive: true });

async function get(base, p) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(base + p, { redirect: "manual", signal: AbortSignal.timeout(60_000), headers: { "user-agent": "Mozilla/5.0 (refactor-compare)", "accept-language": "zh-TW" } });
      const type = res.headers.get("content-type") ?? "";
      // 圖片等二進位：比 sha256（PNG 圖示、OG 圖）
      const body = res.status >= 300 && res.status < 400 ? `→ ${res.headers.get("location")}` : /^(text|application\/(json|xml|rss|manifest|ld))|javascript|svg/.test(type) ? await res.text() : `sha256:${crypto.createHash("sha256").update(Buffer.from(await res.arrayBuffer())).digest("hex")}`;
      return { status: res.status, type: res.headers.get("content-type") ?? "", body };
    } catch (e) {
      if (i === 2) return { status: 0, type: "", body: `ERROR ${e instanceof Error ? e.message : e}` };
      await sleep(1000);
    }
  }
}

async function urlList() {
  const xml = (await get(BEFORE, "/sitemap.xml")).body;
  const set = new Set();
  for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) set.add(new URL(m[1]).pathname);
  for (const m of xml.matchAll(/<xhtml:link[^>]*href="([^"]+)"/g)) set.add(new URL(m[1]).pathname);
  for (const p of ["/", "/en", "/ja", "/this-page-does-not-exist", "/en/this-page-does-not-exist", "/robots.txt", "/llms.txt", "/sitemap.xml", "/feed.xml", "/manifest.webmanifest", "/icon/32", "/icon/192", "/icon/512", "/apple-icon", "/opengraph-image", "/favicon.ico"]) set.add(p);
  return [...set].toSorted((a, b) => a.localeCompare(b));
}

// build 之間本來就不同的東西
function normalize(s) {
  // 頁尾「最後更新」＝HEAD commit 的時間（改前、改後的 commit 不同）：抓出那個時間，整頁同樣的字串（含 RSC payload 裡的）都換掉
  const iso = /changelog"(?: [^>]*)?><span class="sm:hidden"><time dateTime="([^"]+)"/.exec(s)?.[1] ?? /<time dateTime="(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\+08:00)">\d\d-\d\d<\/time>/.exec(s)?.[1];
  if (iso) s = s.replaceAll(iso, "⟨BUILT⟩").replaceAll(`${iso.slice(0, 10)} ${iso.slice(11, 16)}`, "⟨BUILT⟩");
  // 頁尾的部署版本（commit 短碼），RSC payload 裡也有一份
  const sha = /<span class="ml-2">· <!-- -->([0-9a-f]{7})<\/span>/.exec(s)?.[1];
  if (sha) s = s.replaceAll(sha, "⟨SHA⟩");
  return s
    // 兩台測試站的 port（404 頁的 og:image 是絕對網址 http://localhost:32xx/…）
    .replace(/localhost:32\d\d/g, "localhost:⟨P⟩")
    .replace(/\/_next\/static\/[^"'\s)\\]+/g, "/_next/static/⟨F⟩")
    // next/font 的 class 名稱雜湊（.F50U9G_className）：fonts.ts 沒改也會變，跟 build 所在路徑有關
    .replace(/\b[\w-]{6}_(className|variable)\b/g, "⟨FONT⟩_$1")
    // /icon/32?<16 位 hex>：metadata 圖示路由的快取參數＝icon.tsx 原始碼的雜湊（import 路徑改了就變；圖本身不變，見 compare 結果的 /icon/*）
    // og:image／twitter:image 同理（opengraph-image.tsx 的 import 路徑改了 → 雜湊變；網址路徑與圖片本身不變，--og 抽查圖片 sha256）
    .replace(/((?:opengraph|twitter)-image(?:-\w+)?|\/(?:apple-)?icon(?:\/\w+)?)\?[0-9a-f]{16}/g, "$1?⟨IH⟩")
    .replace(/"buildId":"[^"]+"/g, '"buildId":"⟨B⟩"')
    .replace(/\\"b\\":\\"[^"\\]+\\"/g, '\\"b\\":\\"⟨B⟩\\"')
    // RSC payload：client 元件參照 I["模組編號",[chunk…],"名字"]，模組編號每次 build 不同
    .replace(/:I\[\d+,/g, ":I[⟨M⟩,")
    .replace(/(\\"|")[0-9a-f]{16,}(\\"|")/g, "$1⟨H⟩$2")
    .replace(/[?&]dpl=[\w-]+/g, "")
    // 頁尾版本／build 時間（git HEAD 不同：改前 cae463a8、改後是自己的 commit）
    .replace(/\b[0-9a-f]{7}\b(?=[^<]{0,40}<)/g, "⟨SHA⟩")
    .replace(/\b[0-9a-f]{40}\b/g, "⟨SHA⟩")
    .replace(/__next_f\.push\(\[1,"[0-9a-f]+:/g, '__next_f.push([1,"⟨N⟩:')
    .replace(/\\n[0-9a-f]+:/g, "\\n⟨N⟩:")
    // 只有模組編號的列（\n1f:[221018]）
    .replace(/(\\n⟨N⟩:)\[\d+(?:,\d+)*\]/g, "$1[⟨M⟩]")
    .replace(/\$L[0-9a-f]+/g, "$L⟨N⟩")
    .replace(/"\$[0-9a-f]+"/g, '"$⟨N⟩"');
}

// 即時資料頁的「外殼」：結構（標籤、class、連結）一樣就算一樣，裡面的字與數字不比。
//   - 拿掉 RSC payload（<script>self.__next_f.push…</script>，裡面是同一份內容的資料版）
//   - 文字節點換成 ·、屬性裡的數字換成 0（aria-label「上線 25 分鐘」、圖表座標）
// 資料不同步（例：改前那台當下匯率 API 失敗、畫了「暫時取得不到」）結構也會不同 → 兩台各重抓，最多 3 次。
function shell(s) {
  return s
    .replace(/<script>self\.__next_f\.push\(.*?<\/script>/gs, "")
    // 即時表格（機場看板）：列數、每列狀態色跟著資料變，只比表格外框
    .replace(/(<tbody[^>]*>).*?(<\/tbody>)/gs, "$1⟨ROWS⟩$2")
    .replace(/>[^<]+</g, ">·<")
    .replace(/="[^"]*"/g, (m) => m.replace(/\d+(\.\d+)?/g, "0"))
    .replaceAll("<!-- -->", "");
}

function simpleDiff(a, b, max = 40) {
  const la = a.split(/(?<=>)/), lb = b.split(/(?<=>)/);
  let i = 0;
  while (i < la.length && i < lb.length && la[i] === lb[i]) i++;
  let ja = la.length - 1, jb = lb.length - 1;
  while (ja > i && jb > i && la[ja] === lb[jb]) { ja--; jb--; }
  const out = [`@@ 片段 ${i}（前 ${la.length}、後 ${lb.length} 段）`];
  for (const x of la.slice(i, Math.min(ja + 1, i + max))) out.push("- " + x.slice(0, 400));
  for (const x of lb.slice(i, Math.min(jb + 1, i + max))) out.push("+ " + x.slice(0, 400));
  return out.join("\n");
}

const urls = ONLY ? [ONLY] : await urlList();
console.log(`比對 ${urls.length} 個網址：${BEFORE} vs ${AFTER}`);
const results = [];
let next = 0;
async function worker() {
  while (next < urls.length) {
    const p = urls[next++];
    const [b1, a1] = await Promise.all([get(BEFORE, p), get(AFTER, p)]);
    const r = { path: p, before: b1.status, after: a1.status, same: false, live: false };
    let nb = normalize(b1.body), na = normalize(a1.body);
    if (b1.status === a1.status && nb === na) r.same = true;
    else if (b1.status === a1.status) {
      // 不一樣：先當成即時資料。兩台各再抓（最多 3 次），完全一樣就算一樣；不然比外殼
      r.live = true;
      for (let k = 0; k < 3 && !r.same; k++) {
        if (k > 0) {
          const [b2, a2] = await Promise.all([get(BEFORE, p), get(AFTER, p)]);
          nb = normalize(b2.body);
          na = normalize(a2.body);
        }
        if (nb === na) { r.same = true; r.live = false; r.retried = k; break; }
        if (shell(nb) === shell(na)) { r.same = true; r.retried = k; }
      }
      if (!r.same) { nb = shell(nb); na = shell(na); }
    }
    if (!r.same) {
      const safe = p.replace(/[^\w.-]+/g, "_") || "_root";
      fs.writeFileSync(path.join(OUT, `${safe}.before.html`), nb);
      fs.writeFileSync(path.join(OUT, `${safe}.after.html`), na);
      fs.writeFileSync(path.join(OUT, `${safe}.diff`), `${p}  狀態 ${b1.status} → ${a1.status}${r.live ? "（即時資料頁：外殼也不同；下面是外殼）" : ""}\n${simpleDiff(nb, na)}\n`);
    }
    results.push(r);
    if (results.length % 50 === 0) console.log(`  ${results.length}/${urls.length}`);
  }
}
await Promise.all(Array.from({ length: CONCURRENCY }, worker));
results.sort((a, b) => a.path.localeCompare(b.path));
const diff = results.filter((r) => !r.same);
const summary = {
  at: new Date().toISOString(),
  before: BEFORE,
  after: AFTER,
  pages: results.length,
  identical: results.length - diff.length,
  live: results.filter((r) => r.live).length,
  liveSameShell: results.filter((r) => r.live && r.same).length,
  different: diff.map((r) => ({ path: r.path, status: `${r.before}→${r.after}`, live: r.live })),
  statuses: results.reduce((acc, r) => ((acc[r.before] = (acc[r.before] ?? 0) + 1), acc), {}),
};
fs.writeFileSync(path.join(OUT, "summary.json"), JSON.stringify(summary, null, 2));
console.log(`${summary.pages} 頁：一樣 ${summary.identical}（其中即時資料頁只比外殼 ${summary.liveSameShell}／${summary.live}），不同 ${diff.length}`);
for (const d of diff.slice(0, 40)) console.log(`  ≠ ${d.path} ${d.before}→${d.after}${d.live ? "（live）" : ""}`);
process.exitCode = diff.length ? 1 : 0;
