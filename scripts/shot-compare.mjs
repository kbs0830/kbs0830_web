// 兩個 server 同一頁截圖並排比對（字型、版面有沒有差）：node scripts/shot-compare.mjs --a http://localhost:3201 --b http://localhost:3200 --paths /,/blog/x --out <資料夾>
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";
import { arg } from "./lib/cli.mjs";
const a = arg("a"), b = arg("b"), out = arg("out", "."), paths = arg("paths", "/").split(",");
fs.mkdirSync(out, { recursive: true });
const br = await chromium.launch({ channel: "chrome" });
for (const [i, p] of paths.entries()) {
  for (const [tag, base] of [["a", a], ["b", b]]) {
    const pg = await br.newPage({ viewport: { width: 1000, height: 900 } });
    await pg.goto(base + p, { waitUntil: "networkidle" });
    await pg.evaluate(() => document.fonts.ready);
    await pg.waitForTimeout(1500);
    await pg.addStyleTag({ content: "*{animation:none!important;transition:none!important}canvas{visibility:hidden!important}" });
    await pg.screenshot({ path: path.join(out, `${i}-${tag}.png`), fullPage: true });
    await pg.close();
  }
}
await br.close();
