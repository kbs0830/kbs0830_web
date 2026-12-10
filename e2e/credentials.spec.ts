import { expect, test } from "@playwright/test";

// 公開的證照與獲獎清單 /credentials 與驗證頁 /credentials/<隨機 ID>（2026-12-10）。
// 資料在 data/credentials/credentials.json（不進 git）：測試站用自己的暫存 data，通常是空清單，所以這裡的斷言不依賴有幾筆；
// 有資料時（用 CREDENTIALS_DIR 指到假資料）才多檢查每一列、每一頁。真正的欄位白名單在 public-credentials.test.ts。
// 只讀文字、不做互動，所以直接 page.goto（跟 privacy.spec 一樣）。

test("清單頁：有標題、沒有圖片與下載連結、不是 noindex、有 canonical", async ({ page }) => {
  const res = await page.goto("/credentials");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 }).first()).toContainText("證照與獲獎");
  await expect(page.locator("main img")).toHaveCount(0);
  await expect(page.locator('main a[href$=".pdf"], main a[download]')).toHaveCount(0);
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).not.toMatch(/noindex/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/credentials$/);
});

test("清單頁：每一列都連到 /credentials/<10 碼隨機 ID>，點進去只有 名稱、日期、發證單位（研習另有時數）、類別", async ({ page }) => {
  await page.goto("/credentials");
  const links = page.locator('main a[href^="/credentials/"]');
  const n = await links.count();
  test.skip(n === 0, "測試站沒有證照資料（空清單）");
  const hrefs = await links.evaluateAll((as) => as.map((a) => a.getAttribute("href")));
  for (const h of hrefs) expect(h).toMatch(/^\/credentials\/[a-z0-9]{10}$/);
  await page.goto(hrefs[0]!);
  // 研習／培訓多一列「訓練時數」；前三列和最後一列固定
  const dts = await page.locator("main dt").allTextContents();
  expect(dts.slice(0, 3)).toEqual(["名稱", "日期", "發證單位"]);
  expect(dts.at(-1)).toBe("類別");
  expect(dts.length).toBeLessThanOrEqual(5);
  await expect(page.locator("main img")).toHaveCount(0);
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toMatch(/noindex/);
  // 只看資料欄位（說明文字本來就寫了「不含證書影本與證號」）：欄位裡不能有證號、身分證字號、電話這類東西
  expect(await page.locator("main dl").innerText()).not.toMatch(/證號|身分證|[A-Z]\d{9}|\d{4}-\d{3}-\d{3}/);
});

test("不存在的驗證網址：顯示找不到、noindex、沒有任何證照內容", async ({ page }) => {
  await page.goto("/credentials/zzzzzzzzzz");
  await expect(page.getByRole("heading", { level: 1 }).first()).toContainText("找不到這一項");
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toMatch(/noindex/);
  await expect(page.locator("main dt")).toHaveCount(0);
});

test("驗證網址用證照 id 或亂字串都找不到（不能靠猜）", async ({ page }) => {
  for (const id of ["tech-c-hardware", "..%2F..%2Fetc", "ABCDEFGHJK"]) {
    await page.goto(`/credentials/${id}`);
    await expect(page.getByRole("heading", { level: 1 }).first()).toContainText("找不到這一項");
  }
});

test("sitemap 有 /credentials、沒有驗證頁", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toMatch(/\/credentials<\/loc>/);
  expect(xml).not.toMatch(/\/credentials\/[a-z0-9]{10}/);
});
