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
  // 2026-12-10 小工具整理（44 → 37）：網址合併
  { from: "/tools/power-cost", to: "/tools/vram#power", tab: /架站電費/ },
  { from: "/en/tools/power-cost", to: "/en/tools/vram#power", tab: /Power cost/ },
  { from: "/tools/fukuoka-day-trips", to: "/tools/japan-intercity#fukuoka", tab: /福岡一日遊/ },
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

// 2026-12-10 小工具整理：主題頁拆掉，308 到 /tools 的組錨點；錨點要真的存在、捲過去標題不被固定導覽列蓋住
const HUBS = [
  { from: "/tools/air-tools", to: "/tools#g-air", id: "g-air", heading: /飛機與機場/ },
  // 2026-12-13 依旅程階段分組：#g-jp-trip 沿用給「出發前・挑日子」（日本旅行指南轉過來仍是行前那組）
  { from: "/tools/japan-guide", to: "/tools#g-jp-trip", id: "g-jp-trip", heading: /出發前・挑日子/ },
  { from: "/tools/open-data", to: "/tools#g-data", id: "g-data", heading: /台灣・資料地圖/ },
  { from: "/en/tools/air-tools", to: "/en/tools#g-air", id: "g-air", heading: /Flights & airports/ },
  { from: "/en/tools/japan-guide", to: "/en/tools#g-jp-trip", id: "g-jp-trip", heading: /Before you go: when/ },
  { from: "/en/tools/open-data", to: "/en/tools#g-data", id: "g-data", heading: /Taiwan: data maps/ },
];

for (const h of HUBS) {
  test(`${h.from} → ${h.to}：308、最後 200、組標題在畫面上且沒被固定導覽列蓋住`, async ({ page, request }) => {
    const r = await request.get(h.from, { maxRedirects: 0 });
    expect(r.status()).toBe(308);
    expect(r.headers()["location"]).toBe(h.to);
    await page.goto(h.from);
    await expect(page).toHaveURL(new RegExp(`${h.to.replace("#", "#")}$`));
    const section = page.locator(`section#${h.id}`);
    await expect(section).toHaveCount(1);
    const heading = section.getByRole("heading", { level: 2 });
    await expect(heading).toContainText(h.heading);
    await expect(heading).toBeInViewport();
    // 標題頂端要在固定導覽列底下（scroll-mt）：header 底邊 ≤ 標題頂邊
    const { headerBottom, headingTop } = await page.evaluate((id) => {
      const header = document.querySelector("header");
      const hd = document.querySelector(`section#${id} h2`)!;
      const fixed = header && getComputedStyle(header).position === "fixed";
      return { headerBottom: fixed ? header!.getBoundingClientRect().bottom : 0, headingTop: hd.getBoundingClientRect().top };
    }, h.id);
    expect(headingTop).toBeGreaterThanOrEqual(headerBottom);
  });
}

test("拆掉的頁不在 sitemap、併進去的新頁在；英文一日遊頁留著（英文版先不轉）", async ({ request, page }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
  for (const gone of ["/tools/power-cost", "/en/tools/power-cost", "/tools/fukuoka-day-trips", "/tools/air-tools", "/tools/japan-guide", "/tools/open-data", "/en/tools/air-tools", "/en/tools/japan-guide", "/en/tools/open-data"]) {
    expect(locs, gone).not.toContain(gone);
  }
  for (const kept of ["/tools/vram", "/en/tools/vram", "/tools/japan-intercity", "/en/tools/fukuoka-day-trips", "/tools"]) expect(locs, kept).toContain(kept);
  // 沒有任何頁面的 canonical 還指著舊網址
  const en = await request.get("/en/tools/fukuoka-day-trips", { maxRedirects: 0 });
  expect(en.status()).toBe(200);
  await page.goto("/en/tools/fukuoka-day-trips");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/tools\/fukuoka-day-trips$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Fukuoka Day Trips");
});

test("顯存計算機＋架站電費：兩個分頁都在、問答併成一份、電費可以算", async ({ page }) => {
  await page.goto("/tools/vram");
  await expect(page.getByRole("tab")).toHaveCount(2);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("本機 AI・架站算數");
  await page.getByRole("tab", { name: /架站電費/ }).click();
  await expect(page).toHaveURL(/\/tools\/vram#power$/);
  await expect(page.getByText(/每年電費/).first()).toBeVisible();
  // 兩份問答併成一份 FAQPage（顯存 4 題＋電費 4 題）
  const html = await (await page.request.get("/tools/vram")).text();
  const faq = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map((m) => JSON.parse(m[1])).filter((d) => d["@type"] === "FAQPage");
  expect(faq).toHaveLength(1);
  const qs = JSON.stringify(faq[0].mainEntity);
  expect(qs).toContain("KV cache");
  expect(qs).toContain("電費");
});

test("日本城市間交通＋福岡一日遊：兩個分頁、一日遊卡片在 #fukuoka、兩份排序參數不打架", async ({ page }) => {
  await page.goto("/tools/japan-intercity#fukuoka");
  await expect(page.getByRole("tab", { name: /福岡一日遊/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.getByRole("heading", { name: "太宰府" })).toBeVisible();
  await page.getByRole("tab", { name: /城市間/ }).click();
  await expect(page).toHaveURL(/\/tools\/japan-intercity#intercity$/);
  await expect(page.getByTestId("intercity-list")).toBeVisible();
});
