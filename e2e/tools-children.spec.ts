import { expect, test } from "@playwright/test";

// 小工具整理：清單合併（2026-12-10，站長：「幫我整理 tools，能合併就合併」）。
// 同一個情境的工具 /tools 只留一張主卡、其他變成卡片底下一行小連結（網址、頁面都不動）：
//   luggage-rules ＋ power-bank、taiwan-customs、japan-entry；sakura ＋ koyo；japan-intercity ＋ jr-pass
// 規則在 src/shared/registry/tool-registry.ts 的 TOOL_CHILD_PAGES；網址合併（308）的測試在 e2e/tools-merge.spec.ts。

const KIDS: Record<string, string[]> = {
  "/tools/luggage-rules": ["/tools/power-bank", "/tools/taiwan-customs", "/tools/japan-entry"],
  "/tools/sakura": ["/tools/koyo"],
  "/tools/japan-intercity": ["/tools/jr-pass"],
};
const ALL_KIDS = Object.values(KIDS).flat();

test("主卡底下有小連結、子頁不再是獨立一張卡、主卡之外的卡照舊", async ({ page }) => {
  await page.goto("/tools");
  const list = page.locator("[data-tools-list]");
  for (const [parent, kids] of Object.entries(KIDS)) {
    const row = list.locator(`[data-tool="${parent}"]`);
    await expect(row, parent).toHaveCount(1);
    await expect(row.locator("[data-tool-kid]"), parent).toHaveCount(kids.length);
    for (const kid of kids) {
      await expect(row.locator(`a[data-tool-kid="${kid}"]`), kid).toHaveAttribute("href", kid);
      await expect(list.locator(`[data-tool="${kid}"]`), `${kid} 不該再是一張卡`).toHaveCount(0);
    }
  }
  // 沒被合併的照舊一張卡
  for (const t of ["/tools/jpy", "/tools/jp-holidays", "/tools/metar", "/tools/vram", "/tools/ski-weather"]) await expect(list.locator(`[data-tool="${t}"]`), t).toHaveCount(1);
  // 併進別頁的、拆掉的主題頁不在清單
  for (const gone of ["/tools/power-cost", "/tools/fukuoka-day-trips", "/tools/air-tools", "/tools/japan-guide", "/tools/open-data"]) {
    await expect(list.locator(`[data-tool="${gone}"], a[href="${gone}"]`), gone).toHaveCount(0);
  }
});

test("小連結點了到自己的頁（網址照舊、不是 /tools 的錨點）", async ({ page }) => {
  await page.goto("/tools");
  await page.locator('[data-tools-list] a[data-tool-kid="/tools/power-bank"]').click();
  await expect(page).toHaveURL(/\/tools\/power-bank$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("「N 個工具」說的數字＝清單上的主卡數；分類膠囊的數字加起來也一樣", async ({ page }) => {
  await page.goto("/tools");
  const cards = await page.locator("[data-tools-list] [data-tool]").count();
  const intro = await page.getByRole("main").getByText(/個旅行跟寫程式時自己會用的小工具/).first().innerText();
  expect(Number(intro.match(/(\d+) 個旅行/)?.[1])).toBe(cards);
  // 搜尋框的提示與搜尋結果的「共 N 個」也是同一個數字（2026-12-12：標題 41、搜尋 46 的不一致）
  const hint = await page.getByText(/個工具裡即時篩選/).first().innerText();
  expect(Number(hint.match(/(\d+) 個工具裡/)?.[1])).toBe(cards);
  const chips = await page.getByRole("navigation", { name: "工具分類" }).locator("a span").allInnerTexts();
  expect(chips.map(Number).reduce((a, b) => a + b, 0)).toBe(cards);
  // 子頁有 7 組（含季節）：每組 ≥ 4 張卡，不會因為收走子頁變空蕩
  for (const g of await page.locator("[data-tools-list] section[data-group]").all()) expect(await g.locator("[data-tool]").count()).toBeGreaterThanOrEqual(4);
});

test("搜尋子頁的字：留下主卡那一列（同一張主卡只算 1 個，不是子頁一個＋主卡一個）", async ({ page }) => {
  await page.goto("/tools");
  const box = page.getByRole("searchbox", { name: /找工具/ });
  await expect(async () => {
    await box.fill("");
    await box.focus();
    await page.keyboard.type("行動電源");
    // my-trip 的說明本來就提到行動電源，所以不寫死 1：重點是 power-bank＋luggage-rules 只算一列
    await expect(page.getByRole("status")).toHaveText(/^搜尋「行動電源」：找到 [12] 個，共 \d+ 個$/, { timeout: 1000 });
  }).toPass();
  await expect(page.locator("[data-tools-list] [data-tool]:visible")).toHaveCount(await page.getByRole("status").innerText().then((t) => Number(/找到 (\d+) 個/.exec(t)![1])));
  await expect(page.locator('[data-tools-list] [data-tool="/tools/luggage-rules"]')).toBeVisible();
  await expect(page.locator('[data-tools-list] [data-tool="/tools/jpy"]')).toBeHidden();
  // Enter 開的是命中的那一頁（power-bank 或說明也提到的 my-trip），不會多繞一層
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tools\/(power-bank|luggage-rules|my-trip)$/, { timeout: 15_000 });
});

test("收藏：子頁以前被收藏過，現在仍在「我的收藏」（key：tool-favs，空格分隔）", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tool-favs", "/tools/koyo /tools/power-bank"));
  await page.goto("/tools");
  const favs = page.locator("section[aria-labelledby='tools-favs']");
  await expect(favs.locator('[data-tool="/tools/koyo"]')).toHaveCount(1);
  await expect(favs.locator('[data-tool="/tools/power-bank"]')).toHaveCount(1);
});

test("手機 390px：小連結 ≥ 44px、一行放得下、沒有橫向捲動", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools");
  const r = await page.evaluate((kids) => {
    const links = kids.map((k) => document.querySelector<HTMLElement>(`a[data-tool-kid="${k}"]`)!).filter(Boolean);
    const boxes = links.map((a) => a.getBoundingClientRect());
    const row = (href: string) => document.querySelector(`[data-tools-list] [data-tool="${href}"]`)!.getBoundingClientRect();
    return {
      count: links.length,
      small: boxes.filter((b) => b.height < 44 || b.width < 44).length,
      // 行李規定那張卡三個小連結要在同一行（top 相同）
      sameLine: new Set(boxes.slice(0, 3).map((b) => Math.round(b.top))).size,
      luggageHeight: row("/tools/luggage-rules").height,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  }, ALL_KIDS);
  expect(r.count).toBe(ALL_KIDS.length);
  expect(r.small).toBe(0);
  expect(r.sameLine).toBe(1);
  // 卡片不要變很長：名稱＋一句話＋一行小連結，約 100px 上下
  expect(r.luggageHeight).toBeLessThan(130);
  expect(r.overflow).toBeLessThanOrEqual(0);
});

test("右上角選單跟著登記表：只列主卡，不列子頁", async ({ page }) => {
  await page.goto("/tools");
  const inMenu = await page.evaluate((hrefs) => Object.fromEntries(hrefs.map((h) => [h, [...document.querySelectorAll(`a[href="${h}"]`)].filter((a) => !a.closest("main")).length])), [...Object.keys(KIDS), ...ALL_KIDS, "/tools/vram", "/tools/power-cost", "/tools/fukuoka-day-trips"]);
  for (const parent of Object.keys(KIDS)) expect(inMenu[parent], `${parent} 在選單`).toBeGreaterThan(0);
  for (const kid of ALL_KIDS) expect(inMenu[kid], `${kid} 不該在選單`).toBe(0);
  expect(inMenu["/tools/vram"]).toBeGreaterThan(0);
  for (const gone of ["/tools/power-cost", "/tools/fukuoka-day-trips"]) expect(inMenu[gone], gone).toBe(0);
});

test.describe("英文 /en/tools", () => {
  test("主卡沒有英文頁的子頁各自升成卡片；沒有英文頁的子頁不出現；一日遊英文頁還在清單", async ({ page }) => {
    await page.goto("/en/tools");
    const list = page.locator("[data-tools-list]");
    await expect(list.locator('[data-tool="/tools/luggage-rules"]')).toHaveCount(0); // 沒有英文版
    for (const t of ["/tools/taiwan-customs", "/tools/japan-entry"]) await expect(list.locator(`[data-tool="${t}"]`), t).toHaveCount(1);
    await expect(list.locator('[data-tool="/tools/power-bank"]')).toHaveCount(0); // 只有中日文
    await expect(list.locator('[data-tool="/tools/sakura"]')).toHaveCount(1);
    await expect(list.locator('[data-tool="/tools/koyo"]')).toHaveCount(0); // koyo 沒有英文版
    await expect(list.locator('[data-tool="/tools/fukuoka-day-trips"] a[href="/en/tools/fukuoka-day-trips"]')).toHaveCount(1);
    expect(await page.getByRole("main").innerText()).not.toMatch(/[぀-ヿ㐀-鿿]/);
  });
});

test("搜尋後進工具頁再返回：列表上方寫明搜尋條件，「清除搜尋」一鍵還原完整清單", async ({ page }) => {
  await page.goto("/tools");
  const box = page.getByRole("searchbox", { name: /找工具/ });
  await expect(async () => {
    await box.fill("");
    await box.focus();
    await page.keyboard.type("行動電源");
    await expect(page.getByRole("status")).toHaveText(/^搜尋「行動電源」：找到 \d+ 個，共 \d+ 個$/, { timeout: 1000 });
  }).toPass();
  const clear = page.getByRole("button", { name: "清除搜尋" });
  expect((await clear.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await clear.click();
  await expect(box).toHaveValue("");
  await expect(page.getByRole("status")).toHaveText("");
  expect(await page.locator("[data-tools-list] [data-tool]:visible").count()).toBeGreaterThan(30);
});
