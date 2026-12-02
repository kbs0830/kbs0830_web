import { test, expect, type Page } from "@playwright/test";

// 2026-12-02：捷運小工具（/tools/mrt 一頁三分頁：站號、月台、平行轉乘；另有 /en/tools/mrt）。資料與規則在 src/lib/mrt/data.test.ts，這裡看頁面接得對。

const hanOnPage = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden]")) continue;
      if (/[぀-ヿ㐀-鿿]/.test(n.textContent ?? "")) out.push((n.textContent ?? "").trim().slice(0, 40));
    }
    return out;
  });

test.describe("捷運站號查詢", () => {
  test("輸入 BL12 → 台北車站、轉乘 R10；R10 同時出現台北與高雄；不補零的 R3", async ({ page }) => {
    await page.goto("/tools/mrt", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("捷運小工具");
    await expect(page.locator("#mrt-code-out")).toContainText("台北車站");
    const input = page.locator("#mrt-code-in");
    await input.fill("R10");
    await expect(page.locator("#mrt-code-out")).toContainText("美麗島");
    await expect(page.locator("#mrt-code-out")).toContainText("台北車站");
    await input.fill("R03");
    await expect(page.locator("#mrt-code-out")).toContainText("小港");
    await input.fill("zzzz");
    await expect(page.locator("#mrt-code-out")).toContainText("找不到");
    await expect(page.locator("#tool-faq-title")).toBeVisible();
  });

  test("手機 390px：查詢框在第一屏、不橫向捲動、按鈕 ≥44px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/mrt", { waitUntil: "networkidle" });
    const box = await page.locator("#mrt-code-in").boundingBox();
    expect(box!.y + box!.height).toBeLessThan(844);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    const sample = await page.getByRole("button", { name: "O5" }).boundingBox();
    expect(sample!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe("捷運月台介紹", () => {
  test("台北轉乘站有出處與「請看站內指標」，高雄全站來自官網", async ({ page }) => {
    await page.goto("/tools/mrt#platforms", { waitUntil: "networkidle" });
    await expect(page.getByText("請看站內指標").first()).toBeVisible();
    await page.getByLabel("用站名或站號篩選").fill("忠孝復興");
    await expect(page.getByRole("heading", { level: 3, name: "忠孝復興" })).toBeVisible();
    await page.getByRole("button", { name: "高雄捷運", exact: true }).click();
    await page.getByLabel("用站名或站號篩選").fill("美麗島");
    await expect(page.locator("#mrt-plat-list")).toContainText("島式月台 / 側式月台");
    await page.getByLabel("用站名或站號篩選").fill("O13");
    await expect(page.locator("#mrt-plat-list")).toContainText("側疊式月台");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe("捷運平行轉乘", () => {
  test("東門：上層迴龍／蘆洲 ↔ 淡水同月台、往象山要換層", async ({ page }) => {
    await page.goto("/tools/mrt#cross", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "東門" }).click();
    await page.getByRole("button", { name: /往 迴龍／蘆洲/ }).click();
    await expect(page.getByText("同月台：走到月台對面")).toBeVisible();
    await expect(page.getByText("要換層：往下到地下四樓")).toBeVisible();
    await page.getByRole("button", { name: "古亭" }).click();
    await page.getByRole("button", { name: /往 南勢角/ }).click();
    await expect(page.getByText("要換層：往上到地下二樓")).toBeVisible();
    await page.getByText("其他轉乘站（不是同月台）").click();
    await page.getByRole("button", { name: "忠孝復興" }).click();
    await expect(page.getByText("不是同月台轉乘：要換月台")).toBeVisible();
  });
});

test("英文頁：lang、hreflang 互指、FAQ、手機不橫向捲動、沒有漏翻的漢字（三個分頁都開過）", async ({ page, request }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/tools/mrt", { waitUntil: "networkidle" });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  for (const name of ["Platforms", "Same-platform transfers", "Station codes"]) {
    await page.getByRole("tab", { name }).click();
    expect(await hanOnPage(page)).toEqual([]);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  const zh = (await (await request.get("/tools/mrt")).text()).toLowerCase();
  const en = (await (await request.get("/en/tools/mrt")).text()).toLowerCase();
  expect(zh).toContain('hreflang="en" href="https://kbs0830.com/en/tools/mrt"');
  expect(en).toContain('hreflang="zh-hant" href="https://kbs0830.com/tools/mrt"');
  expect(en).toContain('"@type":"faqpage"');
});

test("sitemap 有 /tools/mrt 和 /en/tools/mrt", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("https://kbs0830.com/tools/mrt<");
  expect(xml).toContain("https://kbs0830.com/en/tools/mrt<");
});

test("排序切換：台北轉乘站依站名／站號、遞增遞減；按鈕 ≥44px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/mrt#platforms", { waitUntil: "networkidle" });
  const names = () => page.locator("#mrt-plat-list").getByRole("heading", { level: 3 }).allInnerTexts();
  const first = (await names())[0];
  const dir = page.getByRole("button", { name: /目前由小到大/ });
  expect((await dir.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await dir.click();
  const reversed = await names();
  expect(reversed.at(-1)).toBe(first);
  await page.getByRole("button", { name: "站名", exact: true }).click();
  expect((await names()).length).toBe(13);
});

test("英文互動：BL12、Formosa、同月台結果沒有漢字", async ({ page }) => {
  await page.goto("/en/tools/mrt", { waitUntil: "networkidle" });
  await page.locator("#mrt-code-in").fill("Formosa");
  await expect(page.locator("#mrt-code-out")).toContainText("Formosa Boulevard");
  expect(await hanOnPage(page)).toEqual([]);
  await page.goto("/en/tools/mrt#cross", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Dongmen" }).click();
  await expect(page.getByText("Same platform: cross to the other side")).toBeVisible();
  expect(await hanOnPage(page)).toEqual([]);
  await page.goto("/en/tools/mrt#platforms", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Kaohsiung LRT" }).click();
  expect(await hanOnPage(page)).toEqual([]);
});
