import { test, expect } from "@playwright/test";

// 工具頁的結構化資料、文章 ↔ 工具互相連結（TODO V7、V8，2026-11-27）。子頁面沒有 data-hydrated，直接 goto；這些都是 server 產生的 HTML。

const ldTypes = async (page: import("@playwright/test").Page) =>
  (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t)["@type"] as string);

test("工具頁有 WebApplication 跟 BreadcrumbList", async ({ page }) => {
  await page.goto("/tools/csp");
  const types = await ldTypes(page);
  expect(types).toContain("WebApplication");
  expect(types).toContain("BreadcrumbList");
});

test("工具頁最後列相關記事；文章頁最後列相關工具", async ({ page }) => {
  // 連結只在 <main> 裡找（2026-11-29）：d4a5d26 起選單會列出全部小工具，同名連結在頁首選單也有一個，
  // 不限範圍會點到選單裡看不見的那個、或 strict mode 找到兩個
  const main = page.locator("main");
  await page.goto("/tools/tailwind-v4-vars");
  await expect(main.getByText("相關記事 · Related posts")).toBeVisible();
  await main.getByRole("link", { name: /Tailwind v4/ }).last().click();
  await expect(page).toHaveURL(/\/blog\/tailwind-v4-bracket-var$/);
  await expect(main.getByText("相關工具 · Related tools")).toBeVisible();
  await expect(main.getByRole("link", { name: /Tailwind v4 變數檢查/ })).toBeVisible();
});

test("沒有對應的工具頁不顯示相關記事", async ({ page }) => {
  await page.goto("/tools/jpy");
  await expect(page.getByText("相關記事 · Related posts")).toHaveCount(0);
});

// 開放資料頁的 Dataset 結構化資料＋全站大圖預覽（2026-12-02，流量待辦）
const datasets = async (page: import("@playwright/test").Page) =>
  (await page.locator('script[type="application/ld+json"]').allTextContents()).map((t) => JSON.parse(t)).filter((j) => j["@type"] === "Dataset");

for (const [path, inLanguage] of [
  ["/tools/kaohsiung-accidents", "zh-Hant"],
  ["/en/tools/kaohsiung-accidents", "en"],
  ["/tools/air-travel-stats", "zh-Hant"],
  ["/en/tools/air-travel-stats", "en"],
  ["/tools/election-map", "zh-Hant"],
] as const) {
  test(`${path} 有 Dataset 結構化資料（授權、來源機關、涵蓋期間）`, async ({ page }) => {
    await page.goto(path);
    const [ds, ...rest] = await datasets(page);
    expect(rest).toHaveLength(0);
    expect(ds.inLanguage).toBe(inLanguage);
    expect(ds.name.length).toBeGreaterThan(10);
    expect(ds.description.length).toBeGreaterThan(50);
    expect(ds.license).toBe("https://data.gov.tw/license");
    expect(ds.url).toBe(`https://kbs0830.com${path}`);
    expect(ds.creator).toBeTruthy();
    expect(ds.temporalCoverage).toMatch(/^\d{4}-\d{2}-\d{2}\/\d{4}-\d{2}-\d{2}$/);
    expect(ds.spatialCoverage).toBeTruthy();
    expect(ds.isBasedOn).toBeTruthy();
    expect(ds.publisher.name).toBe("PINGWEI LI");
    // 有放 distribution 的檔案，網址真的要下載得到
    for (const d of ds.distribution ?? []) {
      const res = await page.request.get(new URL(d.contentUrl).pathname);
      expect(res.status(), d.contentUrl).toBe(200);
    }
  });
}

test("全站預設 robots 帶 max-image-preview:large；後台 noindex 不帶", async ({ page }) => {
  await page.goto("/tools/csp");
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toContain("max-image-preview:large");
  await page.goto("/en/tools/csp");
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toContain("max-image-preview:large");
  const res = await page.request.get("/login");
  const html = await res.text();
  expect(html).toMatch(/<meta name="robots" content="noindex/);
  expect(html).not.toMatch(/<meta name="robots" content="[^"]*max-image-preview/);
});
