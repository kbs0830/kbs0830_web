import { expect, test } from "@playwright/test";

// 小工具整理：清單合併（2026-12-10，站長：「幫我整理 tools，能合併就合併」）把 5 個工具收成主卡底下的小連結；
// 2026-12-13 使用者：「全部都升格，但是 tools 的排列方法稍微改變一下～」→ 5 個各自一張卡，/tools 改成依旅程階段分組。
// 小連結的機制還在（淡季的季節工具：年末年始、札幌雪祭），規則在 src/shared/registry/tool-registry.ts 的 TOOL_CHILD_PAGES 與 tool-details.ts 的 season。
// 網址合併（308）的測試在 e2e/tools-merge.spec.ts。

// 升格的 5 個：各自在哪一組（組的 section id＝g-<組 id>）
const PROMOTED: Record<string, string> = {
  "/tools/jr-pass": "g-jp-life",
  "/tools/japan-entry": "g-jp-money",
  "/tools/power-bank": "g-jp-money",
  "/tools/koyo": "g-jp-trip",
  "/tools/taiwan-customs": "g-jp-money",
};

test("JR Pass、日本入境、行動電源、紅葉、回台免稅額各自一張卡，在對的組；不再是別張卡底下的小連結", async ({ page }) => {
  await page.goto("/tools");
  const list = page.locator("[data-tools-list]");
  for (const [href, group] of Object.entries(PROMOTED)) {
    await expect(list.locator(`section#${group} [data-tool="${href}"]`), href).toHaveCount(1);
    await expect(list.locator(`a[data-tool-kid="${href}"]`), `${href} 不該再是小連結`).toHaveCount(0);
  }
  // 原本的主卡照舊一張卡
  for (const t of ["/tools/luggage-rules", "/tools/sakura", "/tools/japan-intercity", "/tools/jpy", "/tools/metar", "/tools/vram"]) await expect(list.locator(`[data-tool="${t}"]`), t).toHaveCount(1);
  // 併進別頁的、拆掉的主題頁不在清單
  for (const gone of ["/tools/power-cost", "/tools/fukuoka-day-trips", "/tools/air-tools", "/tools/japan-guide", "/tools/open-data"]) {
    await expect(list.locator(`[data-tool="${gone}"], a[href="${gone}"]`), gone).toHaveCount(0);
  }
});

test("升格的卡點了到自己的頁（網址照舊）", async ({ page }) => {
  await page.goto("/tools");
  await page.locator('[data-tools-list] [data-tool="/tools/power-bank"] a').first().click();
  await expect(page).toHaveURL(/\/tools\/power-bank$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("「N 個工具」＝清單上的卡＋小連結＝搜尋框的數字＝分類膠囊加總＝右上角選單的（N）", async ({ page }) => {
  await page.goto("/tools");
  const cards = await page.locator("[data-tools-list] [data-tool]").count();
  const kids = await page.locator("[data-tools-list] [data-tool-kid]").count();
  const intro = await page.getByRole("main").getByText(/個旅行跟寫程式時自己會用的小工具/).first().innerText();
  const n = Number(intro.match(/(\d+) 個旅行/)?.[1]);
  expect(n).toBe(cards + kids);
  // 搜尋框的提示與搜尋結果的「共 N 個」也是同一個數字（2026-12-12：標題 41、搜尋 46 的不一致）
  const hint = await page.getByText(/個工具裡即時篩選/).first().innerText();
  expect(Number(hint.match(/(\d+) 個工具裡/)?.[1])).toBe(n);
  const chips = await page.getByRole("navigation", { name: "工具分類" }).locator("a span").allInnerTexts();
  expect(chips.map(Number).reduce((a, b) => a + b, 0)).toBe(cards);
  // 右上角選單（SiteIndex）「小工具 · Tools（N）」：在 HTML 裡、關著也讀得到（textContent）
  const menu = await page.evaluate(() => [...document.querySelectorAll("summary, p")].map((e) => e.textContent ?? "").find((t) => /小工具 · Tools（\d+）/.test(t)) ?? "");
  expect(Number(menu.match(/Tools（(\d+)）/)?.[1])).toBe(n);
  for (const g of await page.locator("[data-tools-list] section[data-group]").all()) expect(await g.locator("[data-tool]").count()).toBeGreaterThanOrEqual(4);
});

test("搜「行動電源」：行動電源自己那張卡在結果裡，Enter 開得到", async ({ page }) => {
  await page.goto("/tools");
  const box = page.getByRole("searchbox", { name: /找工具/ });
  await expect(async () => {
    await box.fill("");
    await box.focus();
    await page.keyboard.type("行動電源");
    await expect(page.getByRole("status")).toHaveText(/^搜尋「行動電源」：找到 \d+ 個，共 \d+ 個$/, { timeout: 1000 });
  }).toPass();
  await expect(page.locator('[data-tools-list] [data-tool="/tools/power-bank"]')).toBeVisible();
  await expect(page.locator('[data-tools-list] [data-tool="/tools/jpy"]')).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/tools\/(power-bank|luggage-rules|my-trip)$/, { timeout: 15_000 });
});

test("收藏：12/10～12/12 收藏過的子頁，現在在「我的收藏」照樣看得到（key：tool-favs，空格分隔）", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("tool-favs", "/tools/koyo /tools/power-bank"));
  await page.goto("/tools");
  const favs = page.locator("section[aria-labelledby='tools-favs']");
  await expect(favs.locator('[data-tool="/tools/koyo"]')).toHaveCount(1);
  await expect(favs.locator('[data-tool="/tools/power-bank"]')).toHaveCount(1);
});

test("排序切換：少→多／新上線會重排組內順序（組的順序不動），切回預設還原", async ({ page }) => {
  await page.goto("/tools");
  const sort = page.getByRole("group", { name: /排序/ });
  const order = () =>
    page.evaluate(() => {
      const sec = document.querySelector("#g-jp-trip")!;
      return [...sec.querySelectorAll<HTMLElement>("[data-tool]")].toSorted((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top || a.getBoundingClientRect().left - b.getBoundingClientRect().left).map((e) => e.dataset.tool);
    });
  const groupsBefore = await page.locator("[data-tools-list] section[data-group]").evaluateAll((s) => s.map((x) => x.id));
  const before = await order();
  const buttons = sort.getByRole("button");
  expect(await buttons.count()).toBeGreaterThanOrEqual(2);
  for (const b of await buttons.all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
  await expect(async () => {
    await sort.getByRole("button", { name: "新上線" }).click();
    await expect(sort.getByRole("button", { name: "新上線" })).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass();
  const newest = await order();
  expect(newest.toSorted((a, b) => (a ?? "").localeCompare(b ?? ""))).toEqual(before.toSorted((a, b) => (a ?? "").localeCompare(b ?? "")));
  expect(newest).not.toEqual(before);
  expect(await page.locator("[data-tools-list] section[data-group]").evaluateAll((s) => s.map((x) => x.id))).toEqual(groupsBefore);
  await buttons.first().click();
  await expect(buttons.first()).toHaveAttribute("aria-pressed", "true");
  expect(await order()).toEqual(before);
});

test("右上角選單跟著登記表：升格的 5 個都在選單", async ({ page }) => {
  await page.goto("/tools");
  const inMenu = await page.evaluate((hrefs) => Object.fromEntries(hrefs.map((h) => [h, [...document.querySelectorAll(`a[href="${h}"]`)].filter((a) => !a.closest("main")).length])), [...Object.keys(PROMOTED), "/tools/vram", "/tools/power-cost", "/tools/fukuoka-day-trips"]);
  for (const h of Object.keys(PROMOTED)) expect(inMenu[h], `${h} 在選單`).toBeGreaterThan(0);
  expect(inMenu["/tools/vram"]).toBeGreaterThan(0);
  for (const gone of ["/tools/power-cost", "/tools/fukuoka-day-trips"]) expect(inMenu[gone], gone).toBe(0);
});

test.describe("英文 /en/tools", () => {
  test("只列有英文頁的工具；一日遊英文頁還在清單；英文選單（N）＝清單數", async ({ page }) => {
    await page.goto("/en/tools");
    const list = page.locator("[data-tools-list]");
    await expect(list.locator('[data-tool="/tools/luggage-rules"]')).toHaveCount(0); // 沒有英文版
    for (const t of ["/tools/taiwan-customs", "/tools/japan-entry"]) await expect(list.locator(`[data-tool="${t}"]`), t).toHaveCount(1);
    for (const t of ["/tools/power-bank", "/tools/koyo", "/tools/jr-pass"]) await expect(list.locator(`[data-tool="${t}"]`), t).toHaveCount(0); // 只有中（日）文
    await expect(list.locator('[data-tool="/tools/sakura"]')).toHaveCount(1);
    await expect(list.locator('[data-tool="/tools/fukuoka-day-trips"] a[href="/en/tools/fukuoka-day-trips"]')).toHaveCount(1);
    expect(await page.getByRole("main").innerText()).not.toMatch(/[぀-ヿ㐀-鿿]/);
    const n = Number((await page.getByRole("main").getByText(/free tools I use myself/).first().innerText()).match(/^(\d+)/)?.[1]);
    const cards = await list.locator("[data-tool]").count();
    const kids = await list.locator("[data-tool-kid]").count();
    expect(n).toBe(cards + kids);
    const menu = await page.evaluate(() => [...document.querySelectorAll("summary, p")].map((e) => e.textContent ?? "").find((t) => /^Tools（\d+）/.test(t.trim())) ?? "");
    expect(Number(menu.match(/Tools（(\d+)）/)?.[1])).toBe(n);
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
