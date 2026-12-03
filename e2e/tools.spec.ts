import { test, expect } from "@playwright/test";

// 小工具（決策表 J 系列，2026-11-24）。子頁面沒有 data-hydrated 標記，用 toPass／自動重試等 hydration。

test("/tools 總覽列出所有工具", async ({ page }) => {
  await page.goto("/tools");
  // 2026-12-01 改版：最上面「常用」會跟分組重複出現同一個工具，所以只在分組清單（data-tools-list）裡找
  const list = page.getByRole("main").locator("[data-tools-list]");
  // 2026-12-03：機場、日本旅行指南、開放資料各收成一個總覽入口（成員頁收在總覽裡，tools-hubs.spec.ts 檢查）
  for (const name of ["日幣換匯比價", "機場與航班", "日本旅行指南", "台灣開放資料", "日本天氣與穿搭", "日本消費稅・退稅", "爬蟲檢查", "日文漢字", "自架網站檢查", "時間戳記"]) {
    await expect(list.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
});

test("機場距離：網址帶的航線直接算出來", async ({ page }) => {
  await page.goto("/tools/airport-distance?from=TPE&to=NRT");
  await expect(page.getByText(/桃園（TPE）→/)).toBeVisible({ timeout: 15_000 });
  // 桃園—成田約 2,180 km
  await expect(page.getByText(/^2,1\d\d km$/)).toBeVisible();
});

test("日本消費稅：未稅 1000 日圓、10% → 含稅 1100", async ({ page }) => {
  await page.goto("/tools/japan-tax?yen=1000&mode=excl&rate=10");
  await expect(page.getByText("¥1,100")).toBeVisible();
  await expect(page.getByText("¥100", { exact: true })).toBeVisible();
});

// 2026-11-30 併進「爬蟲檢查」（/tools/ai-crawlers）的 UA 分頁：開舊網址，順便驗證轉址跟 #ua 會打開那個分頁；斷言只看那個分頁
test("UA 判斷：ClaudeBot 是 AI 爬蟲", async ({ page }) => {
  await page.goto("/tools/user-agent");
  await expect(page).toHaveURL(/\/tools\/ai-crawlers#ua$/);
  const panel = page.getByRole("tabpanel", { name: /User-Agent/ });
  const box = panel.getByRole("textbox", { name: "User-Agent" });
  await expect(async () => {
    await box.fill("Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; ClaudeBot/1.0; +claudebot@anthropic.com)");
    await expect(panel.getByText("（ClaudeBot）")).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(panel.getByText("AI 爬蟲", { exact: true })).toBeVisible();
});

test("AI 爬蟲檢查：不收內網名稱（防 SSRF）", async ({ request }) => {
  for (const domain of ["localhost", "127.0.0.1", "printer.local", "example.com:8080"]) {
    const res = await request.get(`/api/tools/robots?domain=${encodeURIComponent(domain)}`);
    expect(res.status(), domain).toBe(400);
  }
});

test("可用率徽章（B15）是 SVG", async ({ request }) => {
  const res = await request.get("/api/badge/uptime");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("image/svg+xml");
  expect(await res.text()).toMatch(/uptime 90d/);
});

test("發文標記 ?ref=（I9）：記錄後從網址拿掉，其他參數保留", async ({ page }) => {
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.url().endsWith("/api/visitor-stats") && r.method() === "POST") sent.push(r.postData() ?? "");
  });
  await page.goto("/tools/japan-tax?yen=500&ref=reddit-selfhosted");
  await expect(page).toHaveURL(/\/tools\/japan-tax\?yen=500/);
  await expect(page).not.toHaveURL(/ref=/);
  await expect.poll(() => sent.some((b) => b.includes('"ref":"ref:reddit-selfhosted"'))).toBe(true);
});

test("Tailwind v4 變數檢查：預設範例找到要改的地方", async ({ page }) => {
  await page.goto("/tools/tailwind-v4-vars");
  await expect(page.getByText(/找到 \d+ 處在 v4 會失效的寫法/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("bg-(--accent)").first()).toBeVisible();
});

test("PowerShell 亂碼檢查：沒有 BOM 的中文 .ps1 → 要修、可以下載", async ({ page }) => {
  await page.goto("/tools/ps1-encoding");
  await page.locator('input[type="file"]').setInputFiles({ name: "deploy.ps1", mimeType: "text/plain", buffer: Buffer.from('Write-Host "部署完成"', "utf8") });
  await expect(page.getByText("要修")).toBeVisible({ timeout: 15_000 });
  await expect(page.getByRole("button", { name: "下載加好 BOM 的版本" })).toBeVisible();
});

test("CSP 標頭解讀：預設範例找到高風險、逐條解讀", async ({ page }) => {
  await page.goto("/tools/csp");
  await expect(page.getByText(/共 \d+ 條指令/)).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("高風險").first()).toBeVisible();
  await page.getByRole("textbox").fill("script-src 'nonce-abc' 'strict-dynamic'; object-src 'none'; base-uri 'self'");
  await expect(page.getByText("嚴格 CSP")).toBeVisible();
});

test("METAR 翻譯機：預設範例翻成白話、貼別的電報會重新解碼", async ({ page }) => {
  await page.goto("/tools/metar");
  await expect(page.getByText("從西南偏南（200°）吹來").first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("VFR", { exact: true }).first()).toBeVisible();
  await page.getByRole("textbox").fill("METAR RJTT 010000Z 02005KT 0800 FG VV002 12/12 Q1015");
  await expect(page.getByText("垂直能見度 200 呎").first()).toBeVisible();
  await expect(page.getByText("LIFR", { exact: true }).first()).toBeVisible();
});
