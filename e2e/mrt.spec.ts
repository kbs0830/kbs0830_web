import { test, expect, type Page } from "@playwright/test";

// 2026-12-02：捷運小工具（/tools/mrt 一頁三分頁：站號、月台、平行轉乘；另有 /en/tools/mrt）。資料與規則在 src/features/mrt/lib/data.test.ts、answers.test.ts，這裡看頁面接得對。
// 2026-12-03：改交通共用版型（選站器、一句結論、圖＋圖說、可排序清單、網址 hash）。選擇器換了，測試的意圖不變。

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

/** 在選站器打字，再點清單裡含 text 的選項 */
async function pickStation(page: Page, input: string, typed: string, option: string | RegExp) {
  const box = page.locator(input);
  await box.click();
  await box.fill(typed);
  await page.getByRole("option", { name: option }).first().click();
}

test.describe("捷運站號查詢", () => {
  test("輸入 BL12 → 台北車站、轉乘 R10；R10 台北與高雄都找得到；R03 也找得到高雄 R3", async ({ page }) => {
    await page.goto("/tools/mrt", { waitUntil: "networkidle" });
    await expect(page.getByRole("heading", { level: 1 })).toContainText("捷運");
    await expect(page.locator("#mrt-code-out")).toContainText("台北車站");
    await expect(page.locator("#mrt-code-out")).toContainText("R10");
    await pickStation(page, "#mrt-code-in", "R10", /美麗島/);
    await expect(page.locator("#mrt-code-out")).toContainText("美麗島");
    await expect(page.locator("#mrt-code-out")).toContainText("台北車站"); // 結論旁邊註明同站號在台北是哪一站
    await expect(page).toHaveURL(/#codes\/krtc-R10$/);
    await pickStation(page, "#mrt-code-in", "R03", /小港/);
    await expect(page.locator("#mrt-code-out")).toContainText("小港");
    await page.locator("#mrt-code-in").fill("zzzz");
    await expect(page.getByText("找不到這站")).toBeVisible();
    await expect(page.locator("#tool-faq-title")).toBeVisible();
  });

  test("站點條：標出這站與轉乘站，點另一站就改查那一站；舊的 ?q= 連結還原", async ({ page }) => {
    await page.goto("/tools/mrt", { waitUntil: "networkidle" });
    const strip = page.getByRole("group", { name: /板南線，共 23 站/ });
    await expect(strip).toBeVisible();
    await strip.getByRole("button", { name: /改查 BL13 /, exact: false }).click();
    await expect(page.locator("#mrt-code-out")).toContainText("BL13 是");
    await page.goto("/tools/mrt?q=G09", { waitUntil: "networkidle" });
    await expect(page.locator("#mrt-code-out")).toContainText("古亭");
  });

  test("手機 390px：查詢框在第一屏、不橫向捲動、按鈕 ≥44px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/tools/mrt", { waitUntil: "networkidle" });
    const box = await page.locator("#mrt-code-in").boundingBox();
    expect(box!.y + box!.height).toBeLessThan(844);
    expect(box!.height).toBeGreaterThanOrEqual(44);
    const sample = await page.getByRole("button", { name: /^O5 / }).boundingBox();
    expect(sample!.height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test.describe("捷運月台介紹", () => {
  test("台北轉乘站有出處與「請看站內指標」，高雄全站來自官網", async ({ page }) => {
    await page.goto("/tools/mrt#platforms", { waitUntil: "networkidle" });
    await pickStation(page, "#mrt-plat-q", "台北車站", /台北車站/);
    await expect(page.getByText("請看站內指標").first()).toBeVisible();
    await pickStation(page, "#mrt-plat-q", "忠孝復興", /忠孝復興/);
    await expect(page.locator("#mrt-plat-out")).toContainText("忠孝復興：文湖線是側式月台、板南線是島式月台");
    await expect(page.getByRole("img", { name: /文湖線.*側式月台/ })).toBeVisible();
    await page.getByRole("button", { name: "高雄捷運", exact: true }).click();
    await expect(page.locator("#mrt-plat-out")).toContainText("紅線是島式月台、橘線是側式月台");
    await pickStation(page, "#mrt-plat-q", "O13", /大東/);
    await expect(page.locator("#mrt-plat-out")).toContainText("側疊式月台");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });

  test("古亭：上下兩層島式月台的示意圖，網址記得選的站", async ({ page }) => {
    await page.goto("/tools/mrt#platforms/trtc/G09", { waitUntil: "networkidle" });
    await expect(page.getByRole("img", { name: /古亭：上下兩層島式月台/ })).toBeVisible();
    await page.getByRole("button", { name: /哪個方向轉哪個方向/ }).click();
    await expect(page).toHaveURL(/#cross\/G09/);
    await expect(page.locator("#mrt-cross-out")).toContainText("古亭");
  });
});

test.describe("捷運平行轉乘", () => {
  test("東門：上層迴龍／蘆洲 ↔ 淡水同月台、往象山要換層", async ({ page }) => {
    await page.goto("/tools/mrt#cross", { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "東門", exact: true }).click();
    const out = page.locator("#mrt-cross-out");
    await out.getByRole("button", { name: /往 迴龍／蘆洲/ }).click();
    await expect(out.getByText("同月台：走到對面").first()).toBeVisible();
    await expect(out.getByText("要換層：往下到地下四樓").first()).toBeVisible();
    await expect(page).toHaveURL(/#cross\/R07\/1$/);
    await page.getByRole("button", { name: "古亭", exact: true }).click();
    await out.getByRole("button", { name: /往 南勢角/ }).click();
    await expect(out.getByText("要換層：往上到地下二樓").first()).toBeVisible();
    await pickStation(page, "#mrt-cross-in", "忠孝復興", /忠孝復興/);
    await expect(out.getByText(/不是同月台轉乘/).first()).toBeVisible();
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
  await page.getByText("全部 13 站的月台").click();
  await page.getByRole("button", { name: /再顯示 5 站/ }).click();
  const items = page.getByRole("list", { name: "各站月台" }).getByRole("listitem");
  const names = () => items.evaluateAll((els) => els.map((e) => e.querySelector("button")?.textContent ?? ""));
  expect(await items.count()).toBe(13);
  const first = (await names())[0];
  const dir = page.getByRole("button", { name: /↑ 小到大/ });
  expect((await dir.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await dir.click();
  expect((await names()).at(-1)).toBe(first);
  await page.getByRole("button", { name: "站名", exact: true }).click();
  expect((await names()).length).toBe(13);
});

test("英文互動：BL12、Formosa、同月台結果沒有漢字", async ({ page }) => {
  await page.goto("/en/tools/mrt", { waitUntil: "networkidle" });
  await pickStation(page, "#mrt-code-in", "Formosa", /Formosa Boulevard/);
  await expect(page.locator("#mrt-code-out")).toContainText("Formosa Boulevard");
  expect(await hanOnPage(page)).toEqual([]);
  await page.goto("/en/tools/mrt#cross", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Dongmen", exact: true }).click();
  await expect(page.getByText("Same platform: cross over").first()).toBeVisible();
  expect(await hanOnPage(page)).toEqual([]);
  await page.goto("/en/tools/mrt#platforms", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Kaohsiung LRT" }).click();
  expect(await hanOnPage(page)).toEqual([]);
});
