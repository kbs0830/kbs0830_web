import { expect, test } from "@playwright/test";
import { audit } from "../scripts/lib/seo-audit.mjs";

// SEO 健檢（2026-12-02）：sitemap 全部網址逐頁檢查 canonical／hreflang／OG／JSON-LD／FAQ 題數／孤兒頁／壞的站內連結／重複標題。
// 只打 HTML、不開瀏覽器，約 1～2 分鐘。title／description 太長只是警告，不擋。邏輯在 scripts/lib/seo-audit.mjs（也能用 node scripts/seo-audit.mjs <網址> 單獨跑）
test("sitemap 全部網址的 SEO 基本功沒有漏", async (_fixtures, testInfo) => {
  test.setTimeout(900_000);
  const base = testInfo.project.use.baseURL;
  expect(base).toBeTruthy();
  const r = await audit(base!, { concurrency: 4 });
  expect(r.fetched).toBeGreaterThan(100);
  expect(r.errors.map((i) => `[${i.type}] ${decodeURIComponent(i.path)} ${i.detail}`)).toEqual([]);
});
