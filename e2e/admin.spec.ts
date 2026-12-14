import { test, expect } from "@playwright/test";
import os from "node:os";
import { gotoReady } from "./helpers";

// 站長後台（TODO A1）的門禁：本機放行、經過 Cloudflare（帶 cf-connecting-ip）一律 404，而且不能進 sitemap
const PATHS = ["/admin", "/admin/reports", "/admin/traffic", "/admin/ops", "/admin/mail", "/admin/todo", "/admin/workers", "/admin/radar-csv", "/admin/credentials", "/api/admin/workers", "/api/admin/me", "/api/admin/decisions"];

test("站長後台：外部請求 404、本機 200、不進 sitemap", async ({ request }) => {
  for (const p of PATHS) {
    expect((await request.get(p, { headers: { "cf-connecting-ip": "203.0.113.9" } })).status(), p).toBe(404);
    expect((await request.get(p, { headers: { "cf-ipcountry": "JP" } })).status(), p).toBe(404);
    const local = await request.get(p);
    expect(local.status(), p).toBe(200);
    expect(local.headers()["x-robots-tag"]).toContain("noindex");
  }
  expect(await (await request.get("/sitemap.xml")).text()).not.toMatch(/\/admin[\/<"]/);
});

// 後台頁面各自再驗身分（健檢 §5.4-C）：就算 proxy 漏掉某種網址形狀（.rsc、.segments），外部請求也要 404
test("後台：RSC 與 segment 網址形狀外部也是 404", async ({ request }) => {
  for (const p of ["/admin/todo.rsc", "/admin/todo.segments/_tree.segment.rsc", "/admin.rsc", "/admin/ops.rsc"]) {
    expect((await request.get(p, { headers: { "cf-connecting-ip": "203.0.113.9" } })).status(), p).toBe(404);
  }
});

// 區網直連（2026-12-04 資安檢查）：前門監聽所有網卡，區網裡的裝置沒有 Cloudflare 標頭，以前會被當成「本機」直接進後台。
// 用這台機器自己的區網 IP 連回自己（對端位址就不是 loopback），後台、報表、雷達資料頁都要 404；偽造 x-kbs-peer／x-forwarded-for 也不行。沒有區網 IP（CI 只有 loopback）就跳過
const lanIp = Object.values(os.networkInterfaces()).flat().find((i) => i && i.family === "IPv4" && !i.internal && !i.address.startsWith("100."))?.address;
test("後台：從區網 IP 直連（不是 loopback）一律 404，偽造標頭也沒用", async ({ request, baseURL }) => {
  test.skip(!lanIp || !baseURL?.startsWith("http://localhost"), "沒有區網 IP，或不是打本機的測試伺服器");
  const origin = `http://${lanIp}:${new URL(baseURL!).port}`;
  for (const p of ["/admin", "/admin/todo", "/api/admin/me", "/api/admin/workers", "/api/reports?period=day", "/radar-data", "/api/radar-data"]) {
    expect((await request.get(origin + p)).status(), p).toBe(404);
    expect((await request.get(origin + p, { headers: { "x-kbs-peer": "127.0.0.1", "x-forwarded-for": "127.0.0.1" } })).status(), `${p}（偽造標頭）`).toBe(404);
  }
  // 同一個伺服器從 loopback 連照樣是本機
  expect((await request.get("/api/admin/me")).status()).toBe(200);
});

// 決策表的寫入 API：只驗「擋得住」（真的寫入在單元測試 todo-db.test.ts；E2E 不寫，免得蓋掉站長的選擇）
test("決策表 POST：外部 404、沒帶 Origin 403、格式錯 400、不存在的項目 404", async ({ request }) => {
  const url = "/api/admin/decisions";
  const ok = { itemId: "__e2e_not_exist__", choice: "now", note: "" };
  expect((await request.post(url, { data: ok, headers: { "cf-connecting-ip": "203.0.113.9", origin: "https://kbs0830.com" } })).status()).toBe(404);
  expect((await request.post(url, { data: ok, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  const local = { origin: "http://localhost:3100" };
  expect((await request.post(url, { data: { ...ok, choice: "maybe" }, headers: local })).status()).toBe(400);
  expect((await request.post(url, { data: ok, headers: local })).status()).toBe(404);
});

// 訪客參觀（TODO G4）：公開、不用登入，資料是範例；決策表按了不打 API
test("訪客參觀 /demo/admin：外部也是 200、有範例提示、不進 sitemap", async ({ request }) => {
  for (const p of ["/demo/admin", "/demo/admin/ops", "/demo/admin/pi", "/demo/admin/mail", "/demo/admin/traffic", "/demo/admin/todo", "/demo/admin/reports"]) {
    const res = await request.get(p, { headers: { "cf-connecting-ip": "203.0.113.9" } });
    expect(res.status(), p).toBe(200);
    expect(await res.text(), p).toContain("範例資料");
  }
  expect(await (await request.get("/sitemap.xml")).text()).not.toContain("/demo/admin");
});

test("訪客參觀的決策表：按了有變、但不送出", async ({ page }) => {
  const posts: string[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && r.url().includes("/api/admin")) posts.push(r.url()); });
  await page.goto("/demo/admin/todo"); // gotoReady 的 data-hydrated 只有首頁有（KeyboardShortcuts）
  await page.waitForLoadState("networkidle");
  // C9（2026-12-11）：預設篩「還沒決定」，D3 沒決定過 → 三個選項直接在；按了先留在畫面上（換篩選才消失）
  const group = page.getByRole("group", { name: /每月外部連結檢查/ });
  await group.getByRole("button", { name: "先做" }).click();
  await expect(group.getByRole("button", { name: "先做" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("status")).toContainText("示範，不會存");
  // 已決定的（D2＝之後）在「全部」裡收成一行，點開才出現選項
  await page.getByRole("group", { name: "篩選" }).getByRole("button", { name: /全部/ }).click();
  await page.getByRole("button", { name: /作品頁加「技術選擇的理由」.*之後/ }).click();
  await expect(page.getByRole("group", { name: /作品頁加「技術選擇的理由」/ }).getByRole("button", { name: "之後" })).toHaveAttribute("aria-pressed", "true");
  expect(posts).toEqual([]);
});

// 登入入口（TODO G5）＋維持登入 API 的門禁（G6）
// 入口：首頁選單裡的「登入」（2026-12-07 首頁改版第二批：從頁首移進選單，手機頂端列放不下、訪客也用不到；頁尾的「後台」同一天拿掉，站長用網址或書籤）
test("/login 分成站長登入跟訪客參觀，首頁選單裡有登入連結", async ({ page, request }) => {
  await page.goto("/login");
  await expect(page.getByRole("link", { name: "登入後台 →" })).toHaveAttribute("href", "/admin");
  await expect(page.getByRole("link", { name: "訪客參觀 →" })).toHaveAttribute("href", "/demo/admin");
  await expect(page.getByText("內網")).toBeVisible();
  const home = await (await request.get("/")).text();
  expect(home).toContain('href="/login"');
  await gotoReady(page, "/");
  await expect(page.locator("header nav a[href='/login']:not([inert] a)")).toHaveCount(0); // 頁首桌機那排沒有了（選單收著時面板是 inert，不算）
  await page.locator("header nav > ul").getByRole("button", { name: "選單" }).click();
  await expect(page.locator("header").getByRole("link", { name: "登入", exact: true }).first()).toBeVisible();
});

test("/api/admin/session：外部 404、沒帶 Origin 的 POST 403", async ({ request }) => {
  expect((await request.get("/api/admin/session", { headers: { "cf-connecting-ip": "203.0.113.9" } })).status()).toBe(404);
  expect((await request.post("/api/admin/session", { data: { keep: true }, headers: { origin: "https://evil.example" } })).status()).toBe(403);
});

// 完成頁（2026-11-26 加速）：列表不帶全文，點開才抓；搜尋走伺服器
test("/api/admin/done：外部 404、本機 ?q= 回符合的 id、?id= 回全文", async ({ request }) => {
  expect((await request.get("/api/admin/done?q=a", { headers: { "cf-connecting-ip": "203.0.113.9" } })).status()).toBe(404);
  expect((await request.get("/api/admin/done")).status()).toBe(400);
  const res = await request.get("/api/admin/done?q=" + encodeURIComponent("不可能出現的字串zzz"));
  expect(res.status()).toBe(200);
  expect((await res.json()).ids).toEqual([]);
});

// 雷達每小時 CSV 下載：頁面本機 200（上面 PATHS 驗過）；API 外部一律 404、檔名不合格式（路徑穿越）或檔案不存在也 404
test("雷達 CSV 下載 API：外部 404、亂檔名 404", async ({ request }) => {
  const url = "/api/admin/radar-csv";
  expect((await request.get(`${url}?file=2026-01-01-flights.csv`, { headers: { "cf-connecting-ip": "203.0.113.9" } })).status()).toBe(404);
  for (const f of ["", "../radar.json", "..%2Fradar.json", "2026-01-01-flights.csv/../../x", "2026-01-01-secret.csv", "2026-01-01-flights.csv"]) {
    expect((await request.get(`${url}?file=${f}`)).status(), f).toBe(404);
  }
});

// 證照庫檔案 API（2026-12-10）：外部一律 404（連存在的 id 也是）；本機：沒登記的 id、路徑穿越、亂格式也 404，不洩漏任何內容
test("證照庫檔案 API：外部 404、亂 id 404（沒有內容）", async ({ request }) => {
  const url = "/api/admin/credentials/file";
  expect((await request.get(`${url}?id=demo~0`, { headers: { "cf-connecting-ip": "203.0.113.9" } })).status()).toBe(404);
  expect((await request.get(`${url}?id=demo~0&preview=1`, { headers: { "cf-ipcountry": "JP" } })).status()).toBe(404);
  for (const id of ["", "demo", "demo~0", "../credentials.json", "..%2Fcredentials.json", "demo~0/../../credentials.json"]) {
    const res = await request.get(`${url}?id=${id}`);
    expect(res.status(), id).toBe(404);
    expect(await res.text(), id).toBe("");
  }
});

// 2026-12-14 後台整理：手機分頁列在 360px（A21s）切到名字最長的「雷達 CSV」「YouTube」時不撐出螢幕；
// 維運頁的「直播金鑰」在直播暫停中不亮告警色（obs-watch 停了，沒在檢查是正常的）
test("後台：360px 分頁列不超出螢幕；直播暫停中的直播金鑰不是告警", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  for (const path of ["/admin/radar-csv", "/admin/youtube"]) {
    await page.goto(path);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, path).toBeLessThanOrEqual(0);
    await expect(page.getByRole("navigation", { name: "站長後台" }).getByRole("button")).toBeInViewport({ ratio: 1 });
  }
  await page.goto("/admin/ops");
  const tile = page.locator("dl > div").filter({ has: page.locator("dt", { hasText: "直播金鑰" }) });
  await expect(tile.locator("dd")).not.toHaveClass(/text-\(--warn\)/);
});

// 2026-12-14 使用者「照建議」：看板只留在總覽清單（不進分頁列）；寄信併進報表，/admin/mail 先驗身分再轉 /admin/reports#rep-mail（外部照舊 404）
test("後台：看板不在分頁列、在總覽清單；/admin/mail 轉到報表的寄信段", async ({ page, request }) => {
  await page.goto("/admin");
  const nav = page.getByRole("navigation", { name: "站長後台" });
  await expect(nav.getByRole("link", { name: "看板" })).toHaveCount(0);
  await expect(nav.getByRole("link", { name: "寄信" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /看板.*平板全螢幕用/ })).toHaveAttribute("href", "/admin/wall");
  expect((await request.get("/admin/mail", { headers: { "cf-connecting-ip": "203.0.113.9" } })).status()).toBe(404);
  await page.goto("/admin/mail");
  await expect(page).toHaveURL(/\/admin\/reports#rep-mail$/);
  await expect(page.locator("#rep-mail").getByText("下一封月報")).toBeVisible();
});
