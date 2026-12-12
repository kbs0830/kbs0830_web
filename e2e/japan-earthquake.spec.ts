import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

// 日本地震即時・旅客版（2026-12-08）：/tools/japan-earthquake。
// 不打氣象廳：測試站（scripts/test-server.js）設 JMA_QUAKE_OFFLINE=1，頁面只讀暫存 data/jma-quake.json——這裡寫快照決定畫面
// （有資料／氣象廳連不到給舊資料＋臨時情報／從來沒抓到過）。不是 test-server 起的 server（沒有暫存資料夾）就跳過要寫檔的測試。
// 解析與 3 分鐘間隔在 src/features/japan-earthquake/lib/*.test.ts 驗；這裡看畫面、出處、手機、axe、瀏覽器不連 jma.go.jp。
// 同一個快照檔，這支裡的測試要一個一個跑。工具頁沒有 data-hydrated，用 page.goto。

test.describe.configure({ mode: "serial" });

const PAGE = "/tools/japan-earthquake";

function snapshotFile(info: TestInfo) {
  const port = new URL(String(info.project.use.baseURL ?? "http://localhost")).port;
  const dataDir = path.join(os.tmpdir(), "kbs0830-test", port, "data");
  return port && fs.existsSync(dataDir) ? path.join(dataDir, "jma-quake.json") : null;
}

const iso = (msAgo: number) => {
  // 日本時間 ISO（+09:00），跟氣象廳 list.json 一樣
  const d = new Date(Date.now() - msAgo + 9 * 3600_000);
  return `${d.toISOString().slice(0, 19)}+09:00`;
};

const QUAKES = [
  { id: "e2e-1", at: iso(20 * 60_000), place: "石川県能登地方", lat: 37.5, lon: 137.2, depthKm: 10, mag: 5.6, maxInt: "5-", prefs: [{ code: "17", name: "石川縣", maxInt: "5-" }, { code: "16", name: "富山縣", maxInt: "4" }] },
  { id: "e2e-2", at: iso(3 * 3600_000), place: "福島県沖", lat: 37.8, lon: 141.7, depthKm: 60, mag: 4.0, maxInt: "3", prefs: [{ code: "07", name: "福島縣", maxInt: "3" }] },
  { id: "e2e-3", at: iso(26 * 3600_000), place: "熊本県熊本地方", lat: 32.5, lon: 130.6, depthKm: 0, mag: 2.4, maxInt: "1", prefs: [{ code: "43", name: "熊本縣", maxInt: "1" }] },
  { id: "e2e-4", at: iso(2 * 86_400_000), place: null, lat: null, lon: null, depthKm: null, mag: null, maxInt: "2", prefs: [{ code: "01", name: "北海道", maxInt: "2" }] },
];

function write(file: string, snap: Record<string, unknown>) {
  fs.writeFileSync(file, JSON.stringify({ v: 1, checkedAt: Date.now(), at: Date.now() - 60_000, failed: false, quakes: QUAKES, notices: [], ...snap }));
}

/** 瀏覽器有沒有直接連氣象廳（CSP：只能伺服器去抓） */
function watchJma(page: Page) {
  const hits: string[] = [];
  page.on("request", (r) => {
    if (/jma\.go\.jp/.test(r.url())) hits.push(r.url());
  });
  return hits;
}

test("有資料：最新一筆、白話說明附出處、7 天統計、地圖、清單；瀏覽器不連氣象廳", async ({ page }, info) => {
  const file = snapshotFile(info);
  test.skip(!file, "不是 test-server 起的 server：沒有暫存資料夾可以寫快照");
  write(file!, {});
  const jma = watchJma(page);
  await page.goto(PAGE);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("日本地震即時・旅客版");

  const latest = page.getByTestId("quake-latest");
  await expect(latest).toContainText("石川県能登地方");
  await expect(latest).toContainText("規模 M5.6");
  await expect(latest).toContainText("深度約 10 公里");
  await expect(latest).toContainText("石川縣 5 弱、富山縣 4");
  await expect(latest).toContainText("震度 5 弱：會有損害，先保護自己");
  await expect(latest).toContainText("（日本 ");
  await expect(latest.getByRole("link", { name: "氣象廳：震度階級関連解説表" })).toHaveAttribute("href", /jma\.go\.jp\/jma\/kishou\/know\/shindo\/kaisetsu\.html/);
  // 第一屏看得到答案（搜尋進來的人要的就是「哪裡、幾級」）
  await expect(latest.getByLabel("震度 5 弱")).toBeInViewport();

  await expect(page.getByTestId("quake-week")).toContainText("最近 7 天日本有感地震 4 次，震度 4 以上 1 次");
  await expect(page.getByTestId("quake-week-max")).toContainText("最大一次：震度 5 弱，石川県能登地方，台灣 ");
  await expect(latest).toContainText("最近一次有感地震 · 20 分鐘前");
  await expect(latest).toContainText("台灣 ");
  await expect(page.getByTestId("quake-list").locator("li")).toHaveCount(4);
  await expect(page.getByTestId("quake-list")).toContainText("震央調查中（北海道）");
  await expect(page.getByTestId("quake-list")).toContainText("· 福島縣 3"); // 列表補最強的縣
  // 地圖：3 個有震央的點＋最新一筆的外框；沒震央的那筆寫在圖說
  await expect(page.getByRole("heading", { name: "最近 7 天的震央（4 個）" })).toBeVisible();
  const map = page.getByTestId("quake-map");
  await expect(map.locator("circle[data-quake]")).toHaveCount(3);
  await expect(page.getByTestId("quake-map-latest")).toHaveCount(1);
  await expect(page.locator("figure:has([data-testid=quake-map]) figcaption")).toContainText("另有 1 筆震央在圖外或還沒發表");
  await expect(page.getByTestId("quake-updated")).toContainText("1 分鐘前");
  await expect(page.getByTestId("quake-updated")).not.toContainText("連不到");

  // 靜態說明：每段都有官方出處
  await expect(page.getByText("東海道新幹線的停車基準約是震度 4 程度（JR 東海）").first()).toBeVisible();
  for (const host of ["westjr.co.jp", "jr-central.co.jp", "jma.go.jp/jma/kishou/know/jishin/eew", "jma.go.jp/jma/kishou/know/jishin/joho/tsunamiinfo", "jnto.go.jp/safety-tips/chc/app", "boca.gov.tw"]) {
    await expect(page.locator(`a[href*="${host}"]`).first(), host).toBeAttached();
  }
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/japan-earthquake$/);
  expect(jma, "瀏覽器不應該直接連氣象廳").toEqual([]);
});

test("地圖：點震央列出時間、地點、規模；疊在一起的一起列；44px 判定範圍；鍵盤方向鍵；axe", async ({ page }, info) => {
  // 2026-12-12 手機訪客：「點震央也完全沒反應」「九州的點擠成一團」。熊本那顆旁邊再放兩筆（一筆同一點、一筆差 0.1 度）
  const file = snapshotFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  write(file!, {
    quakes: [
      ...QUAKES,
      { id: "e2e-5", at: iso(30 * 3600_000), place: "熊本県熊本地方", lat: 32.5, lon: 130.6, depthKm: 10, mag: 3.1, maxInt: "2", prefs: [{ code: "43", name: "熊本縣", maxInt: "2" }] },
      { id: "e2e-6", at: iso(40 * 3600_000), place: "熊本県天草・芦北地方", lat: 32.4, lon: 130.5, depthKm: 10, mag: 2.2, maxInt: "1", prefs: [{ code: "43", name: "熊本縣", maxInt: "1" }] },
    ],
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(PAGE);
  const map = page.getByTestId("quake-map");
  const detail = page.getByTestId("quake-map-detail");
  const rows = page.getByTestId("quake-map-detail-row");
  await expect(map).toHaveAttribute("role", "group");
  await expect(map.locator("circle[data-quake]")).toHaveCount(5);
  await expect(map.locator('[data-quake="e2e-1"]')).toHaveAttribute("aria-label", /震度 5 弱，石川県能登地方，台灣 .*M5\.6/);
  await expect(detail).toContainText("點地圖上的圓");
  await map.scrollIntoViewIfNeeded();
  // 等 hydration：client 元件掛上之前點了沒反應
  await expect(async () => {
    const b = (await map.locator('[data-quake="e2e-1"]').boundingBox())!;
    // 不點在圓上，點在圓心右下約 18px（44px 判定範圍內）
    await page.mouse.click(b.x + b.width / 2 + 15, b.y + b.height / 2 + 10);
    await expect(rows).toHaveCount(1, { timeout: 1000 });
  }).toPass();
  await expect(detail).toContainText("選到的地震");
  await expect(rows.first()).toContainText("石川県能登地方");
  await expect(rows.first()).toContainText("規模 M5.6");
  await expect(rows.first()).toContainText("深度約 10 公里");
  await expect(rows.first()).toContainText("台灣 ");
  await expect(rows.first()).toContainText("（日本 ");
  await expect(rows.first()).toContainText("最新");
  await expect(rows.first().getByLabel("震度 5 弱")).toBeVisible();
  // 點太遠（離每顆都超過 22px）不會換
  const box = (await map.boundingBox())!;
  await page.mouse.click(box.x + box.width - 5, box.y + box.height - 5);
  await expect(rows.first()).toContainText("石川県能登地方");

  // 熊本：同一點兩筆＋旁邊一筆，一次列出 3 筆（選到的＝同一點裡較新的那筆）
  const k = (await map.locator('[data-quake="e2e-3"]').boundingBox())!;
  await page.mouse.click(k.x + k.width / 2, k.y + k.height / 2);
  await expect(detail).toContainText("這一帶 3 次");
  await expect(rows).toHaveCount(3);
  await expect(rows.nth(0)).toContainText("熊本県熊本地方");
  await expect(rows.nth(0)).toContainText("規模 M2.4");
  await expect(rows.nth(2)).toContainText("熊本県天草・芦北地方");
  await expect(map.locator('[data-quake="e2e-6"]')).toHaveAttribute("stroke", "var(--text)");
  const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length} ${v.nodes[0]?.target}`), "詳細打開時").toEqual([]);

  // 鍵盤：地圖只有一個 Tab 停點；方向鍵新→舊、Esc 收起
  await page.getByRole("button", { name: "收起地震詳細" }).click();
  await expect(detail).toContainText("點地圖上的圓");
  await expect(map.locator('[tabindex="0"]')).toHaveCount(1);
  await expect(map.locator('[tabindex="0"]')).toHaveAttribute("data-quake", "e2e-1"); // 預設停在最新一筆
  await map.locator('[tabindex="0"]').focus();
  await page.keyboard.press("Enter");
  await expect(rows.first()).toContainText("石川県能登地方");
  await page.keyboard.press("ArrowRight");
  await expect(rows.first()).toContainText("福島県沖");
  await expect(map.locator('[data-quake="e2e-2"]')).toBeFocused();
  await expect(map.locator('[tabindex="0"]')).toHaveAttribute("data-quake", "e2e-2");
  await page.keyboard.press("Escape");
  await expect(detail).toContainText("點地圖上的圓");
});

test("地圖取景：日本佔滿寬度，奄美以南在左上小框；陸地輪廓對背景 ≥3:1", async ({ page }, info) => {
  const file = snapshotFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  write(file!, { quakes: [...QUAKES, { id: "e2e-7", at: iso(50 * 3600_000), place: "宮古島近海", lat: 24.6, lon: 125.1, depthKm: 20, mag: 3.4, maxInt: "1", prefs: [{ code: "47", name: "沖繩縣", maxInt: "1" }] }] });
  await page.setViewportSize({ width: 390, height: 844 });
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme });
    await page.goto(PAGE);
    const map = page.getByTestId("quake-map");
    await expect(map.locator("circle[data-quake]")).toHaveCount(4);
    await expect(page.locator("figure:has([data-testid=quake-map]) figcaption")).toContainText("奄美以南在左上小框");
    // 剛換頁時 SVG 可能還沒排版（getBBox 回 0），重試到有寬度
    await expect(async () => {
      const r = await map.evaluate((svg) => {
        const land = svg.querySelector<SVGPathElement>("path")!;
        const lb = land.getBBox();
        const vb = (svg as SVGSVGElement).viewBox.baseVal;
        // 沖繩那顆在左上小框裡
        const mk = svg.querySelector<SVGCircleElement>('[data-quake="e2e-7"]')!;
        const lum = (c: string) => {
          const [r, g, b] = (c.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const a = lum(getComputedStyle(land).stroke);
        const bg = lum(getComputedStyle(document.body).backgroundColor);
        return { landShare: lb.width / vb.width, x: mk.cx.baseVal.value / vb.width, y: mk.cy.baseVal.value / vb.height, contrast: (Math.max(a, bg) + 0.05) / (Math.min(a, bg) + 0.05) };
      });
      expect(r.landShare, scheme).toBeGreaterThan(0.85); // 改版前日本只佔約 65% 寬
      expect(r.x, scheme).toBeLessThan(0.5);
      expect(r.y, scheme).toBeLessThan(0.45);
      expect(r.contrast, scheme).toBeGreaterThanOrEqual(3);
    }).toPass({ timeout: 5000 });
  }
});

test("氣象廳連不到：給上次的資料並標出來；有臨時情報就照抄標題", async ({ page }, info) => {
  const file = snapshotFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  write(file!, { failed: true, at: Date.now() - 12 * 60_000, notices: [{ title: "南海トラフ地震臨時情報", at: iso(30 * 60_000) }] });
  await page.goto(PAGE);
  await expect(page.getByTestId("quake-updated")).toContainText("12 分鐘前");
  await expect(page.getByTestId("quake-updated")).toContainText("氣象廳暫時連不到，這是上次抓到的資料");
  await expect(page.getByTestId("quake-notice")).toContainText("南海トラフ地震臨時情報");
  await expect(page.getByTestId("quake-latest")).toContainText("石川県能登地方");
});

test("從來沒抓到過：後備畫面有官方連結，下面的說明照樣在", async ({ page }, info) => {
  const file = snapshotFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  write(file!, { failed: true, at: 0, quakes: [] });
  await page.goto(PAGE);
  const fb = page.getByTestId("quake-unavailable");
  await expect(fb).toContainText("氣象廳的地震資料暫時讀不到");
  await expect(fb.getByRole("link", { name: "海嘯警報地圖" })).toHaveAttribute("href", /jma\.go\.jp\/bosai\/map\.html#contents=tsunami/);
  await expect(page.getByTestId("quake-latest")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /各震度是什麼感覺/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /遇到地震、看到警報怎麼辦/ })).toBeVisible();
});

test("手機 390／320：不溢出、axe 沒有違規（有資料與後備畫面，淺色與深色）", async ({ page }, info) => {
  const file = snapshotFile(info);
  await page.setViewportSize({ width: 390, height: 844 });
  const states: [string, Record<string, unknown> | null][] = file ? [["有資料", {}], ["後備", { failed: true, at: 0, quakes: [] }]] : [["現況", null]];
  try {
    for (const [name, snap] of states) {
      if (file && snap) write(file, snap);
      for (const scheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme: scheme });
        await page.goto(PAGE);
        await expect(page.getByTestId(name === "後備" ? "quake-unavailable" : "quake-updated")).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${name} ${scheme}`).toBeLessThanOrEqual(0);
        const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length} ${v.nodes[0]?.target}`), `${name} ${scheme}`).toEqual([]);
      }
    }
    // 320px（最窄的手機）：有資料的畫面也不會左右滑（全站 overflow-320 只抽樣，這頁的清單、地圖、長條自己顧）
    if (file) write(file, {});
    await page.setViewportSize({ width: 320, height: 700 });
    await page.emulateMedia({ colorScheme: "light" });
    await page.goto(PAGE);
    await expect(page.getByTestId("quake-updated")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), "320px").toBeLessThanOrEqual(0);
  } finally {
    // 最後一支（serial）：快照收掉，同一個測試站上別的 spec 看到的是「沒資料」的頁面
    if (file) fs.rmSync(file, { force: true });
  }
});
