import { expect, test } from "@playwright/test";

// 小工具整併（2026-12-02，待辦「小工具整併」）：舊網址 308 轉到合併後那頁的指定分頁，沒有轉址迴圈、最後 200、分頁真的被選中。
// 帶查詢參數的舊分享連結（退稅試算 ?yen=…、Squawk ?c=…）轉址後要算出同一個結果；兩個計算機網址參數同名（yen／mode／rate），各認各的。
const CASES = [
  { from: "/tools/tax-free", to: "/tools/japan-tax#refund", tab: /退稅試算/ },
  { from: "/en/tools/tax-free", to: "/en/tools/japan-tax#refund", tab: /Tax-free refund/ },
  { from: "/ja/tools/tax-free", to: "/ja/tools/japan-tax#refund", tab: /免税（リファンド方式）/ },
  { from: "/tools/yen-card", to: "/tools/jpy#card", tab: /速算卡/ },
  { from: "/en/tools/yen-card", to: "/en/tools/jpy#card", tab: /Yen card/ },
  { from: "/tools/squawk", to: "/tools/metar#squawk", tab: /轉頻碼 Squawk/ },
  { from: "/en/tools/squawk", to: "/en/tools/metar#squawk", tab: /Squawk codes/ },
  { from: "/tools/encode", to: "/tools/timestamp#encode", tab: /Base64・JWT/ },
  { from: "/tools/cron", to: "/tools/timestamp#cron", tab: /Cron 排程/ },
  { from: "/en/tools/encode", to: "/en/tools/timestamp#encode", tab: /Base64 \/ JWT/ },
  { from: "/en/tools/cron", to: "/en/tools/timestamp#cron", tab: /Cron/ },
  { from: "/tools/tunnel-config", to: "/tools/csp#tunnel-config", tab: /Tunnel/ },
  { from: "/tools/task-xml", to: "/tools/csp#task-xml", tab: /排程 XML/ },
  { from: "/tools/ps1-encoding", to: "/tools/csp#ps1-encoding", tab: /PS1 亂碼/ },
  { from: "/tools/tailwind-v4-vars", to: "/tools/csp#tailwind-v4-vars", tab: /Tailwind v4/ },
  { from: "/en/tools/tailwind-v4-vars", to: "/en/tools/csp#tailwind-v4-vars", tab: /Tailwind v4/ },
];

for (const c of CASES) {
  test(`${c.from} → ${c.to}：308、最後 200、分頁被選中`, async ({ page, request }) => {
    const r = await request.get(c.from, { maxRedirects: 0 });
    expect(r.status()).toBe(308);
    expect(r.headers()["location"]).toBe(c.to);
    const done = await request.get(c.to.split("#")[0]);
    expect(done.status()).toBe(200);
    await page.goto(c.from);
    await expect(page).toHaveURL(new RegExp(`${c.to.replace("#", "#")}$`));
    await expect(page.getByRole("tab", { name: c.tab })).toHaveAttribute("aria-selected", "true");
  });
}

test("退稅試算：舊分享連結帶的金額在 #refund 分頁算得出來，消費稅分頁不受影響", async ({ page }) => {
  await page.goto("/tools/tax-free?yen=11000&mode=incl&rate=10&date=2026-11-01");
  await expect(page.getByText(/達到免稅門檻/)).toBeVisible();
  await page.getByRole("tab", { name: /消費稅換算/ }).click();
  await expect(page).toHaveURL(/\/tools\/japan-tax#tax$/);
  await expect(page.getByRole("textbox", { name: /標價/ })).toHaveValue("1000");
});

test("Squawk 舊分享連結：?c=7700 轉到 #squawk 後直接解讀", async ({ page }) => {
  await page.goto("/tools/squawk?c=7700");
  await expect(page).toHaveURL(/\/tools\/metar\?c=7700#squawk$/);
  await expect(page.getByText("一般緊急狀況").first()).toBeVisible();
});

test("Cron 舊分享連結：查詢參數帶過去、hash 保留（改輸入也不掉分頁）", async ({ page }) => {
  await page.goto("/tools/cron?e=0+9+*+*+1-5&tz=Asia%2FTaipei");
  await expect(page).toHaveURL(/\/tools\/timestamp\?e=.*#cron$/);
  await expect(page.getByRole("tab", { name: /Cron 排程/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("週一至五 09:00")).toBeVisible({ timeout: 15_000 });
});

test("合併頁的分頁切換：點一下網址 hash 跟著變、手機上分頁按鈕至少 44px 高", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/jpy");
  const tabs = page.getByRole("tab");
  await expect(tabs).toHaveCount(2);
  for (const t of await tabs.all()) expect((await t.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await page.getByRole("tab", { name: /速算卡/ }).click();
  await expect(page).toHaveURL(/\/tools\/jpy#card$/);
  await page.getByRole("tab", { name: /匯率比價/ }).click();
  await expect(page).toHaveURL(/\/tools\/jpy#compare$/);
});
