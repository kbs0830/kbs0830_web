// SEO 健檢 CLI：node scripts/seo-audit.mjs http://localhost:32xx [--json 輸出檔]（邏輯在 scripts/lib/seo-audit.mjs）
import { writeFileSync } from "node:fs";
import { audit, summarize } from "./lib/seo-audit.mjs";

const base = process.argv[2];
if (!base) { console.error("用法：node scripts/seo-audit.mjs <測試站網址> [--json 檔]"); process.exit(2); }
const r = await audit(base, { log: (m) => console.error(m) });
console.log(`sitemap ${r.total} 頁，抓到 ${r.fetched} 頁；OG 圖 ${r.ogImages} 張；錯誤 ${r.errors.length}、警告 ${r.issues.length - r.errors.length}`);
console.log(summarize(r));
for (const i of r.issues) console.log(`[${i.type}] ${decodeURIComponent(i.path)} ${i.detail}`);
const j = process.argv.indexOf("--json");
if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify(r, null, 1));
process.exit(r.errors.length ? 1 : 0);
