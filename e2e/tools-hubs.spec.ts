import { test, expect } from "@playwright/test";

// 小工具整併第二輪（2026-12-03）：機場與航班、日本旅行指南、台灣開放資料三個總覽入口。
// 成員頁網址一個都不能掉（有搜尋曝光的航線頁、季節頁）：直接開仍是 200、不轉址，sitemap 還在。
// 2026-12-03 包 B：入口拆掉、成員直接列在 /tools 的組裡，這三頁改叫「主題頁」（網址留給搜尋），/tools 組尾有一個「主題整理」連結過來。

const HUBS = [
  { path: "/tools/air-tools", group: "air", h1: "機場與航班", en: "Airports & flights", members: ["/tools/taiwan-fukuoka", "/airports/khh", "/tools/airport-distance", "/tools/airport-to-city", "/tools/metar", "/tools/flight-poster"] },
  { path: "/tools/japan-guide", group: "jp-trip", h1: "日本旅行指南", en: "Japan travel guide", members: ["/tools/japan-entry", "/tools/plug-check", "/tools/jp-holidays", "/tools/japan-new-year", "/tools/sakura", "/tools/sapporo-snow-festival", "/tools/fukuoka-day-trips"] },
  { path: "/tools/open-data", group: "data", h1: "台灣開放資料", en: "Taiwan open data", members: ["/tools/election-map", "/tools/water-hardness", "/tools/kaohsiung-accidents", "/tools/air-travel-stats"] },
];

// U11（2026-12-08）：/tools 把這四頁從 jp-trip 拆到「季節與活動」組（data-group="jp-season"）；主題頁、選單的分組不變
const SEASONAL = ["/tools/sakura", "/tools/ski-weather", "/tools/sapporo-snow-festival", "/tools/japan-new-year"];

for (const hub of HUBS) {
  test(`${hub.path}：標題、每個成員一張卡且連到原本的網址、有常見問答`, async ({ page }) => {
    await page.goto(hub.path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(hub.h1);
    for (const m of hub.members) await expect(page.getByRole("main").locator(`a[href="${m}"]`).first(), m).toBeVisible();
    await expect(page.getByRole("heading", { name: /常見問答/ })).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", new RegExp(`${hub.path}$`));
  });

  test(`${hub.path}：成員頁網址照舊（200、不轉址），返回連結回到 /tools 的那一組`, async ({ page, request }) => {
    for (const m of hub.members) {
      const res = await request.get(m, { maxRedirects: 0 });
      expect(res.status(), m).toBe(200);
    }
    await page.goto(hub.path);
    await expect(page.locator(`a[href="/tools#g-${hub.group}"]`).first()).toBeAttached();
  });

  test(`/en${hub.path}：英文版、沒有漢字、只列有英文頁的成員`, async ({ page }) => {
    await page.goto(`/en${hub.path}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(new RegExp(hub.en, "i"));
    const text = await page.getByRole("main").innerText();
    expect(text).not.toMatch(/[぀-ヿ㐀-鿿]/);
    const hrefs = await page.getByRole("main").locator("a[href^='/en/'], a[href^='/']").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href") ?? ""));
    expect(hrefs.some((h) => h.startsWith("/en/tools/") || h.startsWith("/en/airports"))).toBe(true);
    // 英文頁不能連到中文成員頁（沒有英文版的成員直接不列）
    for (const m of hub.members) {
      if (hrefs.includes(m)) throw new Error(`英文總覽連到中文頁 ${m}`);
    }
  });
}

test("手機 390px：三個總覽沒有橫向捲動、卡片點擊範圍 ≥ 44px", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const hub of HUBS) {
    await page.goto(hub.path);
    const r = await page.evaluate(() => {
      const cards = [...document.querySelectorAll<HTMLAnchorElement>("main ul a")].filter((a) => a.checkVisibility());
      return {
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        small: cards.filter((a) => a.getBoundingClientRect().height < 44).length,
        n: cards.length,
      };
    });
    expect(r.overflow, hub.path).toBeLessThanOrEqual(0);
    expect(r.small, hub.path).toBe(0);
    expect(r.n, hub.path).toBeGreaterThan(3);
  }
});

test("sitemap：三個總覽跟所有成員頁都在（中文、英文有英文頁的）", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const hub of HUBS) {
    expect(xml, hub.path).toContain(`kbs0830.com${hub.path}<`);
    expect(xml, `/en${hub.path}`).toContain(`kbs0830.com/en${hub.path}<`);
    for (const m of hub.members) expect(xml, m).toContain(`kbs0830.com${m}<`);
  }
});

test("/tools 總覽：成員直接列在組裡（點一下就到），主題頁只在組尾出現一次", async ({ page }) => {
  await page.goto("/tools");
  const list = page.locator("[data-tools-list]");
  for (const hub of HUBS) {
    await expect(list.locator(`a[href="${hub.path}"]`), hub.path).toHaveCount(1);
    await expect(list.locator(`[data-tool="${hub.path}"]`), hub.path).toHaveCount(0);
    for (const m of hub.members) await expect(list.locator(`section[data-group="${SEASONAL.includes(m) ? "jp-season" : hub.group}"] [data-tool="${m}"]`), m).toHaveCount(1);
  }
});
