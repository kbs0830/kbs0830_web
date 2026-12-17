import { test, expect } from "@playwright/test";

// 小工具（決策表 J 系列，2026-11-24）。子頁面沒有 data-hydrated 標記，用 toPass／自動重試等 hydration。

test("/tools 總覽列出所有工具", async ({ page }) => {
  await page.goto("/tools");
  // 2026-12-01 改版：最上面「常用」會跟分組重複出現同一個工具，所以只在分組清單（data-tools-list）裡找
  const list = page.getByRole("main").locator("[data-tools-list]");
  // 2026-12-10：三個主題總覽頁（機場與航班、日本旅行指南、台灣開放資料）拆掉、改成 /tools 分組錨點，不再是連結
  for (const name of ["日幣換匯比價", "日本天氣與穿搭", "日本消費稅・退稅", "爬蟲檢查", "日文漢字", "自架網站檢查", "時間戳記"]) {
    await expect(list.getByRole("link", { name: new RegExp(name) })).toBeVisible();
  }
});

test("機場距離：網址帶的航線直接算出來", async ({ page }) => {
  await page.goto("/tools/airport-distance?from=TPE&to=NRT");
  await expect(page.getByText(/桃園（TPE）→/)).toBeVisible({ timeout: 15_000 });
  // 桃園—成田約 2,180 km
  await expect(page.getByText(/^2,1\d\d km$/)).toBeVisible();
});

// 2026-12-13：上方改目的地，下方「幾點到」要跟著同一條航線；同頁同一條航線的距離數字一致（使用者手機實玩：上面札幌 2,988、下面表列 2,990）
test("機場距離：上方改成 CTS，下方幾點到跟著 CTS，距離數字一致", async ({ page }) => {
  await page.goto("/tools/airport-distance?from=KHH&to=FUK");
  await expect(page.getByText(/高雄（KHH）→/)).toBeVisible({ timeout: 15_000 });
  const route = page.getByTestId("arrival-route");
  await expect(route).toHaveText(/^KHH → FUK/);
  const to = page.getByLabel(/抵達 · To/);
  await expect(async () => {
    await to.fill("CTS");
    await expect(route).toHaveText(/^KHH → CTS/, { timeout: 1500 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByText(/抵達札幌（新千歲）的當地時間/)).toBeVisible();
  // 上方大數字、下方說明文字、總表 KHH→CTS 那列，都是同一個取整後的數字
  const top = (await page.locator("dd", { hasText: /^[\d,]+ km$/ }).first().textContent())!.replace(" km", "");
  await expect(page.locator("#arrive-quick")).toContainText(`${top} 公里`);
  await expect(page.locator("#taiwan-to-japan").getByText(`${top} km`).first()).toBeVisible();
});

test("日本消費稅：未稅 1000 日圓、10% → 含稅 1100", async ({ page }) => {
  await page.goto("/tools/japan-tax?yen=1000&mode=excl&rate=10");
  await expect(page.getByText("¥1,100").first()).toBeVisible();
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

test("METAR 翻譯機：預設範例明標「範例」；雷雨＋陣風電報最上面先講雷雨與陣風（B-24）", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/metar");
  const badge = page.getByTestId("metar-example-badge");
  await expect(badge).toContainText("範例", { timeout: 15_000 });
  await expect(badge).toContainText("不是現在的天氣");
  const bb = await badge.boundingBox();
  expect(bb!.y + bb!.height).toBeLessThan(844); // 第一屏就看得到
  await expect(async () => {
    await page.getByRole("textbox").fill("METAR RCKH 131700Z 20020G40KT 9999 +TSRA FEW020CB BKN040 25/23 Q1008");
    await expect(page.getByTestId("metar-hazard")).toBeVisible({ timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  await expect(page.getByTestId("metar-hazard")).toContainText("雷雨");
  await expect(page.getByTestId("metar-hazard")).toContainText("強陣風（到 40 節）");
  await expect(page.getByTestId("metar-example-badge")).toHaveCount(0); // 改過內容就不再是範例
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});

test("METAR 翻譯機：貼亂字串只顯示「不是有效的 METAR」＋範例，不輸出天氣結論（中英頁）", async ({ page }) => {
  for (const [path, junk, msg, example] of [
    ["/tools/metar", "hello 今天天氣好嗎", "這不是有效的 METAR", "範例格式"],
    ["/en/tools/metar", "hello world", "This is not a valid METAR", "Example format"],
  ] as const) {
    await page.goto(path);
    const tb = page.getByRole("textbox").first();
    const box = page.getByTestId("metar-invalid");
    await expect(tb).toBeVisible({ timeout: 15_000 });
    // 伺服器輸出的 textarea 在 hydration 前就有預設值，沒有 data-hydrated 可等；hydration 沒好時 fill 會被重設，所以重試到出現錯誤框為止（CPU 忙時也穩）
    await expect(async () => {
      await tb.fill(junk);
      await expect(box).toBeVisible({ timeout: 1000 });
    }).toPass({ timeout: 30_000 });
    await expect(box).toContainText(msg);
    await expect(box).toContainText(example);
    // 說明文章裡本來就會提到 LIFR 等字，所以只看解碼區：沒有摘要標題、沒有飛行規則徽章、沒有天氣結論
    await expect(page.getByRole("heading", { name: /白話摘要|Plain-language summary/ })).toHaveCount(0);
    const text = (await box.innerText()).replace(/\s+/g, " ");
    for (const bad of ["沒有顯著天氣", "No significant weather", "機場不明", "Unknown airport", "LIFR", "VFR"]) expect(text).not.toContain(bad);
    // 貼回正確電報要恢復結論
    await page.getByRole("textbox").first().fill("RJFF 131700Z 32025G40KT 0800 +TSRA BR BKN005 OVC010 12/12 Q1002");
    await expect(box).toHaveCount(0);
    await expect(page.getByText("LIFR", { exact: true }).first()).toBeVisible();
  }
});
