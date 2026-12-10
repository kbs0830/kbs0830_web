// 標題襯線字（Noto Serif JP）自己放一份，CSS 不再擋住首屏（2026-11-29，使用者同意健檢建議）。
//
// 為什麼：原本用 next/font/google，它把 Google 切好的 124 片字型的 @font-face（unicode-range 清單）打包成一支 CSS，
// 這支 CSS 跟網站主要的 CSS 一樣是 render-blocking——每一頁都要先下載完（Brotli 後 33KB，手機 Fast 4G 實測 1.2～1.4 秒）才畫得出第一個畫面。
// 拿掉沒用的字重沒用：規則少三分之一，壓縮後只差 0.2KB（unicode-range 才是大頭）。
// 改成：同一批切片放在 public/fonts/serif/，CSS 由 layout.tsx 用一小段 script 插進 <head>（動態插入的樣式表不擋繪製），
// 字型到了再換上（font-display: swap，跟以前一樣）。字型家族名稱跟 next/font 版一樣叫 "Noto Serif JP"（RadarCards 的 canvas 直接寫這個名字）。首頁標題那 43 個字還有 fonts.ts 的小子集，第一個畫面就是對的字。
//
// 這支只在要更新字型時手動跑一次（Google 改版、要加字重），產出的檔案 commit 進 git：
//   node scripts/build-serif-webfont.mjs
// 產出：public/fonts/serif/<內容雜湊>.woff2、public/fonts/serif/noto-serif-jp-<雜湊>.css、src/generated/serif-webfont.ts（CSS 的網址）
// 檔名都帶內容雜湊，next.config.ts 對 /fonts/serif/ 給一年 immutable 快取。訪客的瀏覽器只連本站，不會連到 Google。
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.join(import.meta.dirname, "..");
const outDir = path.join(root, "public", "fonts", "serif");
// 300～400 的可變字型：一片檔案同時給 300、400（實測 next/font 版也是兩個字重共用同一批 125 個檔案）
const CSS_URL = "https://fonts.googleapis.com/css2?family=Noto+Serif+JP:wght@300..400&display=swap";
// 要帶現代瀏覽器的 UA，Google 才會給 woff2＋unicode-range 版
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const hash = (buf, n) => crypto.createHash("sha256").update(buf).digest("hex").slice(0, n);

const css = await (await fetch(CSS_URL, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(30_000) })).text();
const faces = [...css.matchAll(/@font-face\s*{([^}]*)}/g)].map((m) => m[1]);
if (faces.length < 50) throw new Error(`Google 回的 @font-face 只有 ${faces.length} 個，格式可能變了：\n${css.slice(0, 300)}`);

fs.mkdirSync(outDir, { recursive: true });
const keep = new Set();
const rules = [];
let bytes = 0;
for (const f of faces) {
  const url = f.match(/url\(([^)]+)\)\s*format\(['"]woff2['"]\)/)?.[1];
  const range = f.match(/unicode-range:\s*([^;]+);/)?.[1].trim();
  if (!url || !range) throw new Error(`看不懂的 @font-face：${f.slice(0, 200)}`);
  const buf = Buffer.from(await (await fetch(url, { headers: { "user-agent": UA }, signal: AbortSignal.timeout(60_000) })).arrayBuffer());
  const name = `${hash(buf, 16)}.woff2`;
  fs.writeFileSync(path.join(outDir, name), buf);
  keep.add(name);
  bytes += buf.length;
  rules.push(
    `@font-face{font-family:"Noto Serif JP";font-style:normal;font-weight:300 400;font-display:swap;src:url(/fonts/serif/${name}) format("woff2");unicode-range:${range}}`,
  );
}
const cssOut = `/* Noto Serif JP（SIL Open Font License 1.1）切片，scripts/build-serif-webfont.mjs 產生，不要手改 */\n${rules.join("\n")}\n`;
const cssName = `noto-serif-jp-${hash(cssOut, 10)}.css`;
fs.writeFileSync(path.join(outDir, cssName), cssOut);
// 給 build-serif-site-slices.py 當來源（那支會把「本站用字」從 Google 規則的範圍扣掉，所以需要沒扣過的原版）
fs.writeFileSync(path.join(root, "scripts", "serif-google-faces.css"), cssOut);
keep.add(cssName);
// site- 開頭的是 scripts/build-serif-site-slices.py 產生的「本站用字」小切片，不在這裡清掉（那支腳本自己管）；
// 但這支重新產生 CSS 之後，小切片的 @font-face 規則會不見 → 跑完要再跑一次那支 python（見它開頭的說明）
for (const old of fs.readdirSync(outDir)) if (!keep.has(old) && !old.startsWith("site-")) fs.rmSync(path.join(outDir, old));

fs.mkdirSync(path.join(root, "src", "generated"), { recursive: true });
fs.writeFileSync(
  path.join(root, "src", "generated", "serif-webfont.ts"),
  `// scripts/build-serif-webfont.mjs 產生，不要手改\nexport const SERIF_WEBFONT_CSS = "/fonts/serif/${cssName}";\n`,
);
console.log(`${faces.length} 片、${Math.round(bytes / 1024)}KB 字型；CSS ${cssName}（${Math.round(cssOut.length / 1024)}KB）`);
