import { test, expect, type Page } from "@playwright/test";

// 2026-12-02：台鐵小工具三合一（/tools/tra 三個分頁 numbers／codes／trains，有 /en/tools/tra）。
// 判讀規則與資料在 src/lib/tra/*.test.ts，這裡看頁面接得對、手機版輸入框在第一屏、英文版沒有漏翻。

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

test("車次：輸入 111 → 自強號、逆行；1006 → 區間快車；輸入框在手機第一屏", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tra", { waitUntil: "networkidle" });
  const input = page.getByLabel("輸入車次");
  const box = await input.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(844);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("台鐵小工具");
  await expect(page.getByText("自強號", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("奇數：逆行")).toBeVisible();
  await input.fill("1006");
  await expect(page.getByText("區間快車", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("1006、1038 次實際行駛")).toBeVisible();
  await input.fill("6001");
  await expect(page.getByText("原則裡沒有列出的 4 位數")).toBeVisible();
  await expect(page.locator("#tool-faq-title")).toBeVisible();
  // 規則表可排序：小到大／大到小
  const rows = page.locator("main [role=tabpanel]:visible .divide-y > div span.font-mono");
  const top = await rows.first().textContent();
  await page.getByRole("button", { name: "小到大 ↑" }).click();
  await expect(page.getByRole("button", { name: "大到小 ↓" })).toBeVisible();
  expect(await rows.first().textContent()).not.toBe(top);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("注音略號：臺北 → ㄊㄞ；反查 ㄊㄓ → 臺中；沒略號的站標「來源表上沒有略號」；全部車站可展開", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tra#codes", { waitUntil: "networkidle" });
  const input = page.getByLabel("站名或注音略號");
  await expect(page.locator("main [role=tabpanel]:visible ul li").filter({ hasText: "臺北" }).first()).toContainText("ㄊㄞ");
  await input.fill("ㄊㄓ");
  await expect(page.locator("main [role=tabpanel]:visible ul li").first()).toContainText("臺中");
  await input.fill("台南站");
  await expect(page.locator("main [role=tabpanel]:visible ul li").first()).toContainText("ㄊㄋ");
  await input.fill("新烏日");
  await expect(page.getByText("來源表上沒有略號")).toBeVisible();
  await input.fill("ㄅㄅㄅㄅ");
  await expect(page.getByText("沒有這個略號")).toBeVisible();
  const group = page.locator("details", { hasText: "宜蘭線" }).first();
  await group.locator("summary").click();
  await expect(group).toContainText("礁溪");
  // 排序：依注音略號遞增 → 第一個是ㄅ開頭；遞減 → 第一個不是；沒略號的站排最後
  await page.getByRole("button", { name: "注音略號", exact: true }).click();
  const items = page.locator("main [role=tabpanel]:visible ul.divide-y li");
  await expect(items.first()).toContainText("ㄅ");
  await expect(items.last()).toContainText("—");
  await page.getByRole("button", { name: "遞增 ↑" }).click();
  await expect(items.first()).not.toContainText("ㄅㄉ");
  await expect(items.last()).toContainText("—");
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("車種：回答問題 → 結果；上一步／重新開始；總表可展開", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tra#trains", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "有（對號座）" }).click();
  await page.getByRole("button", { name: /整列像電車/ }).click();
  await page.getByRole("button", { name: /白底、車窗下兩條紅線/ }).click();
  await expect(page.getByText("自強號：普悠瑪").first()).toBeVisible();
  await page.getByRole("button", { name: "← 上一步" }).click();
  await page.getByRole("button", { name: "重新開始" }).click();
  await page.getByRole("button", { name: "沒有，隨便坐" }).click();
  await page.getByRole("button", { name: "每站都停" }).click();
  await expect(page.getByText("最可能是")).toBeVisible();
  const all = page.locator("details", { hasText: "莒光號" }).first();
  await all.locator("summary").click();
  await expect(all).toContainText("對號座");
  // 排序：對號與否 → 對號的在前；遞減 → 不對號在前
  await page.getByRole("button", { name: "對號與否" }).click();
  await expect(page.locator("main [role=tabpanel]:visible details > summary").first()).toContainText("對號");
  await page.getByRole("button", { name: "遞增 ↑" }).last().click();
  await expect(page.locator("main [role=tabpanel]:visible details > summary").first()).toContainText("不對號");
  // 每個選項點擊範圍 ≥ 44px
  await page.getByRole("button", { name: "重新開始" }).click();
  for (const b of await page.locator("section button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("英文版：標題、hreflang 互指、三個分頁都沒有漏翻的漢字（站名標 lang=zh-Hant）", async ({ page, request }) => {
  const zh = await (await request.get("/tools/tra")).text();
  const en = await (await request.get("/en/tools/tra")).text();
  expect(zh.toLowerCase()).toContain('hreflang="en" href="https://kbs0830.com/en/tools/tra"');
  expect(en.toLowerCase()).toContain('hreflang="zh-hant" href="https://kbs0830.com/tools/tra"');
  expect(en).toContain('"@type":"FAQPage"');
  for (const tab of ["numbers", "codes", "trains"]) {
    await page.goto(`/en/tools/tra#${tab}`, { waitUntil: "networkidle" });
    const leftovers = await page.evaluate(() => {
      const out: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden], dialog:not([open])")) continue;
        if (!el.checkVisibility() && !el.closest(".sr-only")) continue;
        if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
      }
      return out;
    });
    expect(leftovers, tab).toEqual([]);
  }
  await page.goto("/en/tools/tra#numbers", { waitUntil: "networkidle" });
  await page.getByLabel("Train number").fill("111");
  await expect(page.getByText("Tze-Chiang Limited Express").first()).toBeVisible();
  await page.goto("/en/tools/tra#codes", { waitUntil: "networkidle" });
  await expect(page.locator("main [role=tabpanel]:visible ul li").filter({ hasText: "ㄊㄞ" }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("sitemap 與 llms.txt 有台鐵頁（中英）", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const llms = await (await request.get("/llms.txt")).text();
  expect(xml).toContain("/tools/tra<");
  expect(xml).toContain("/en/tools/tra<");
  expect(llms).toContain("/tools/tra");
});
