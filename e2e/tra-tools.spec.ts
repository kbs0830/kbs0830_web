import { test, expect, type Page } from "@playwright/test";

// 2026-12-02：台鐵小工具（/tools/tra，有 /en/tools/tra）。2026-12-03 改「台灣交通共用版型」（parts/18.md §10）：
// 5 個分頁併成 4 個——即時誤點（預設）、交會、車次與車種（車次解讀＋車種辨識）、注音略號；舊的 #trains 轉到 #numbers/type。
// 即時誤點、交會的計算在伺服器（TDX、台鐵開放資料），畫面測試用 page.route 假資料＋page.clock 定時間，免得依賴外部網站；API 本身另有直接打的測試。
// 判讀規則與資料在 src/features/tra/lib/*.test.ts（結論句模板在 lead.test.ts），這裡看頁面接得對、手機版輸入框與結論句在第一屏、英文版沒有漏翻。

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

const hanLeftovers = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden], dialog:not([open])")) continue;
      if (!el.checkVisibility() && !el.closest(".sr-only")) continue;
      if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
    }
    return out;
  });

// ── 假資料 ──────────────────────────────────────────────────────────────────────────────────────────
const nm = (zh: string, en: string) => ({ zh, en });
const LOCAL = { cls: "1131", clsName: nm("區間車", "Local"), rank: 8, group: "local" };
const EMU = { cls: "110G", clsName: nm("自強 EMU3000", "Tze-Chiang EMU3000"), rank: 3, group: "express" };
const liveMeta = { date: "2026-12-03", live: true, dataTime: Date.parse("2026-12-03T12:34:00+08:00"), stale: false, scheduleStale: false, nowMin: 754 };
const runner = (no: string, delay: number) => ({ no, ...LOCAL, origin: nm("臺北", "Taipei"), dest: nm("基隆", "Keelung"), at: nm("七堵", "Qidu"), status: 2, delay });

/** 即時誤點的假 API；回傳「打了幾次」的計數器 */
async function mockLive(page: Page) {
  const calls = { n: 0 };
  await page.route("**/api/tra/live**", (route) => {
    calls.n++;
    const u = new URL(route.request().url());
    if (u.searchParams.has("station")) {
      return route.fulfill({ json: { ...liveMeta, station: nm("臺北", "Taipei"), rows: [{ no: "1178", ...LOCAL, dest: nm("基隆", "Keelung"), sched: 766, est: 770, delay: 4, terminal: false }, { no: "408", ...EMU, dest: nm("臺東", "Taitung"), sched: 780, est: 780, delay: 0, terminal: false }] } });
    }
    if (u.searchParams.has("train")) {
      return route.fulfill({
        json: {
          ...liveMeta,
          train: { no: "1178", clsName: nm("區間車", "Local"), group: "local", origin: nm("臺北", "Taipei"), dest: nm("基隆", "Keelung") },
          running: { ...runner("1178", 4), next: { name: nm("基隆", "Keelung"), eta: 790 } },
          stops: [{ name: nm("臺北", "Taipei"), sched: 740, est: 740, passed: true }, { name: nm("七堵", "Qidu"), sched: 780, est: 784, passed: false }, { name: nm("基隆", "Keelung"), sched: 786, est: 790, passed: false }],
        },
      });
    }
    return route.fulfill({ json: { ...liveMeta, trains: [runner("1001", 0), runner("1002", 12), runner("1003", 5)] } });
  });
  return calls;
}

/**
 * 全線概況的第一屏是伺服器算好的（2026-12-04 LiveFirst，A21s LCP 修正），page.route 換不到；
 * 要用假資料就讓時間走過一輪輪詢（3 分鐘），之後的資料來自瀏覽器抓的 /api/tra/live（假的）。要先 page.clock.install()
 */
const pollOnce = (page: Page) => page.clock.fastForward(181_000);

// ── 即時誤點（預設分頁）──────────────────────────────────────────────────────────────────────────────
test("全線概況的結論句在 HTML 裡就有（伺服器先算好，不等瀏覽器抓資料）", async ({ request }) => {
  const html = await (await request.get("/tools/tra")).text();
  // 外殼裡先放「讀取中…」（Suspense 的 fallback），伺服器算好的那份串流在後面（最後一個 lv-out）：
  // 裡面是結論句（不管有沒有即時資料都是一句話＋資料時間）
  const at = html.lastIndexOf('id="lv-out"');
  expect(html.indexOf('id="lv-out"')).toBeLessThan(at);
  const out = html.slice(at, at + 3000);
  expect(out).toMatch(/現在全線有|即時看板上現在沒有列車|TDX 的即時資料現在抓不到/);
  expect(out).toContain("交通部 TDX");
});

test("預設分頁是即時誤點：手機上四個分頁都放得下、結論句在第一屏、不用輸入就有全線概況", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install({ time: new Date("2026-12-03T12:34:00+08:00") });
  await mockLive(page);
  await page.goto("/tools/tra", { waitUntil: "networkidle" });
  await pollOnce(page);
  await expect(page.getByRole("tab", { name: /即時誤點/ })).toHaveAttribute("aria-selected", "true");
  const tabs = await page.getByRole("tab").all();
  expect(tabs).toHaveLength(4);
  for (const t of tabs) {
    const b = (await t.boundingBox())!;
    expect(b.x + b.width).toBeLessThanOrEqual(390);
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  const lead = page.getByText("現在全線有 3 班車在跑，2 班誤點");
  await expect(lead).toBeVisible();
  const box = (await lead.boundingBox())!;
  expect(box.y + box.height).toBeLessThan(844);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("台鐵");
  await expect(page.getByText("即時資料時間 12:34（台北時間）")).toBeVisible();
  await expect(page.locator("#tool-faq-title")).toBeVisible();
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("即時誤點：誤點分布圖可點、清單可排序、點車次看那班、點站看那站的車、狀態有圖示與文字", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-03T12:34:00+08:00") });
  await mockLive(page);
  await page.goto("/tools/tra#live", { waitUntil: "networkidle" });
  await pollOnce(page);
  const rows = page.locator('ul[aria-label="現在在跑的列車"] > li');
  await expect(rows).toHaveCount(3);
  await expect(rows.first()).toContainText("1002"); // 預設晚最多在前
  await expect(rows.first()).toContainText("✕"); // 大誤點：圖示＋文字，不只靠顏色
  await expect(rows.first()).toContainText("晚 12 分");
  await expect(rows.last()).toContainText("✓");
  await expect(rows.last()).toContainText("準點");
  // 點誤點分布的長條：只列那一組
  await page.getByRole("button", { name: /晚 6～15 分/ }).click();
  await expect(rows).toHaveCount(1);
  await expect(page.getByText("只列：晚 6～15 分（1 班）")).toBeVisible();
  await page.getByRole("button", { name: "看全部" }).click();
  await expect(rows).toHaveCount(3);
  // 排序：車次、再切方向
  await page.getByRole("button", { name: "車次", exact: true }).click();
  await page.getByRole("button", { name: /晚最多|大到小/ }).first().click();
  await expect(rows.first()).toContainText("1001");
  // 點車次 → 那一班，網址記下來
  await page.getByRole("button", { name: /1002/ }).click();
  await expect(page.getByText("1178 次區間車已離開七堵站，晚 4 分；下一站基隆預計 13:10 到。")).toBeVisible();
  expect(page.url()).toContain("#live/train/1002");
  // 點沿途的站 → 那一站的看板
  await page.getByRole("button", { name: "看這站的車" }).first().click();
  await expect(page.getByText(/臺北站接下來 90 分鐘有 2 班車停靠/)).toBeVisible();
  expect(page.url()).toContain("#live/station/1000");
  // 點看板上的車次 → 回到那一班
  await page.getByRole("button", { name: /408/ }).first().click();
  expect(page.url()).toContain("#live/train/408");
  expect(errors).toEqual([]);
});

test("即時誤點：網址 #live/station/<站號> 與 #live/train/<車次> 還原；車站可用中文、英文、注音略號搜尋", async ({ page }) => {
  await mockLive(page);
  await page.goto("/tools/tra#live/station/1000", { waitUntil: "networkidle" });
  await expect(page.getByText(/臺北站接下來 90 分鐘有 2 班車停靠/)).toBeVisible();
  const st = page.getByRole("combobox", { name: "車站" });
  await expect(st).toHaveValue("臺北");
  await st.fill("Taichung");
  await expect(page.getByRole("option").first()).toContainText("臺中");
  await st.fill("ㄊㄓ");
  await expect(page.getByRole("option").first()).toContainText("臺中");
  await page.goto("/tools/tra#live/train/1178", { waitUntil: "networkidle" });
  await expect(page.getByLabel("車次（車票上有）")).toHaveValue("1178");
  await expect(page.getByText("1178 次區間車已離開七堵站")).toBeVisible();
});

test("即時誤點：每 3 分鐘更新一次，不更頻繁", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-03T12:34:00+08:00") });
  const calls = await mockLive(page);
  await page.goto("/tools/tra#live", { waitUntil: "networkidle" });
  // 第一屏是伺服器給的，載入時不用再抓（伺服器那邊太慢、1.5 秒內沒算好時才會由瀏覽器抓 1 次）
  const first = calls.n;
  expect(first).toBeLessThanOrEqual(1);
  await page.clock.fastForward(150_000);
  expect(calls.n).toBe(first); // 2 分 30 秒：還沒到
  await page.clock.fastForward(40_000);
  await expect.poll(() => calls.n).toBe(first + 1); // 3 分 10 秒：更新一次
  await expect(page.getByText("現在全線有 3 班車在跑")).toBeVisible();
  await page.clock.fastForward(150_000);
  expect(calls.n).toBe(first + 1);
});

test("即時誤點：沒有即時資料時有說明與重試鈕；車次查不到有說明", async ({ page }) => {
  await page.clock.install({ time: new Date("2026-12-03T12:34:00+08:00") });
  await page.route("**/api/tra/live**", (route) => {
    const u = new URL(route.request().url());
    if (u.searchParams.has("train")) return route.fulfill({ status: 404, json: { error: "no-train" } });
    return route.fulfill({ json: { ...liveMeta, live: false, dataTime: null, trains: [] } });
  });
  await page.goto("/tools/tra#live", { waitUntil: "networkidle" });
  await pollOnce(page); // 第一屏是伺服器的真資料（CI 上可能有即時資料），走一輪輪詢換成假的「沒有即時資料」
  await expect(page.getByText(/TDX 的即時資料現在抓不到/)).toBeVisible();
  await expect(page.getByRole("button", { name: "重試" })).toBeVisible();
  await page.getByRole("group", { name: "看什麼" }).getByRole("button", { name: "一班車" }).click();
  await page.getByLabel("車次（車票上有）").fill("9999");
  await expect(page.getByText("今天的時刻表裡沒有這班車")).toBeVisible();
  expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
});

// ── 交會分頁 ─────────────────────────────────────────────────────────────────────────────────────────
const fixture = {
  date: "2026-12-02",
  updated: "2026-11-24 13:51:48",
  stale: false,
  compared: 906,
  train: {
    no: "111", ...EMU, origin: nm("七堵", "Qidu"), dest: nm("枋寮", "Fangliao"), start: 443, end: 772,
    stops: [{ name: nm("七堵", "Qidu"), arr: 443, dep: 443 }, { name: nm("臺北", "Taipei"), arr: 475, dep: 480 }, { name: nm("桃園", "Taoyuan"), arr: 520, dep: 520 }],
  },
  route: [
    { name: nm("七堵", "Qidu"), pos: 0, stop: true, t: 443 },
    { name: nm("臺北", "Taipei"), pos: 22.3, stop: true, t: 480 },
    { name: nm("板橋", "Banqiao"), pos: 29.5, stop: false, t: 485 },
    { name: nm("浮洲", "Fuzhou"), pos: 31.9, stop: false, t: 489 },
    { name: nm("桃園", "Taoyuan"), pos: 51.4, stop: true, t: 520 },
    { name: nm("香山", "Xiangshan"), pos: 80, stop: false, t: 590 },
    { name: nm("崎頂", "Qiding"), pos: 86, stop: false, t: 603 },
  ],
  lines: {
    "1128": [[2, 478], [2, 484], [1, 497]],
    "408": [[3, 484], [1, 496]],
    "2153": [[3, 512], [4, 520], [4, 524]],
    "2514~": [[5, 596], [6, 601]],
  },
  events: [
    { kind: "cross", time: 483.4, key: "1128", pos: 29.5, at: nm("板橋", "Banqiao"), xStops: false, yStops: true, other: { no: "1128", ...LOCAL, origin: nm("新竹", "Hsinchu"), dest: nm("基隆", "Keelung"), ghost: false } },
    { kind: "cross", time: 487.2, key: "408", pos: 30.5, between: [nm("板橋", "Banqiao"), nm("浮洲", "Fuzhou")], other: { no: "408", ...EMU, origin: nm("樹林", "Shulin"), dest: nm("臺東", "Taitung"), ghost: false } },
    { kind: "overtakes", time: 520, key: "2153", pos: 51.4, at: nm("桃園", "Taoyuan"), xStops: false, yStops: true, other: { no: "2153", ...LOCAL, origin: nm("桃園", "Taoyuan"), dest: nm("嘉義", "Chiayi"), ghost: false } },
    { kind: "cross", time: 600, key: "2514~", pos: 83, between: [nm("香山", "Xiangshan"), nm("崎頂", "Qiding")], other: { no: "2514", ...LOCAL, origin: nm("竹南", "Zhunan"), dest: nm("新竹", "Hsinchu"), ghost: true } },
  ],
};

async function openCrossing(page: Page, path: string) {
  await page.clock.install({ time: new Date("2026-12-02T08:00:00+08:00") });
  await mockLive(page);
  const calls = { urls: [] as string[] };
  await page.route("**/api/tra/crossing**", (route) => {
    const u = new URL(route.request().url());
    calls.urls.push(u.search);
    if (u.searchParams.get("train") === "9999") return route.fulfill({ status: 404, json: { error: "no-train" } });
    return route.fulfill({ json: fixture });
  });
  await page.goto(path, { waitUntil: "networkidle" });
  return calls;
}

test("交會：預設 111 就有結論句、接下來 10 分鐘、路線條、時空圖、清單；車次輸入框在手機第一屏", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openCrossing(page, "/tools/tra#crossing");
  const input = page.getByLabel("你搭的車次（車票上有）");
  const box = await input.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(844);
  await expect(input).toHaveValue("111");
  await expect(page.getByText("111 次沿途會跟 3 班對向車交會、超過 1 班車。第一個是約 08:03 在板橋站的 1128 次區間車。")).toBeVisible();
  const soon = page.getByRole("heading", { name: /接下來 10 分鐘/ });
  await expect(soon).toBeVisible();
  const soonBox = soon.locator("xpath=..");
  await expect(soonBox).toContainText("1128");
  await expect(soonBox).toContainText("408");
  await expect(soonBox).not.toContainText("2153"); // 08:40 超過 10 分鐘
  await expect(page.locator("svg[role=group]")).toBeVisible();
  const rows = page.locator('ul[aria-label="交會與超車"] > li');
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toContainText("板橋站");
  await expect(rows.first()).toContainText("你這班通過・對方有停");
  await expect(rows.nth(1)).toContainText("板橋 ～ 浮洲 之間");
  await expect(rows.last()).toContainText("用前一天或後一天的班表近似");
  await expect(page.getByText("資料日期 2026-12-02")).toBeVisible();
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("交會：篩選、排序、點路線條的站、點時空圖的線；選取狀態寫進網址", async ({ page }) => {
  const calls = await openCrossing(page, "/tools/tra#crossing");
  const rows = page.locator('ul[aria-label="交會與超車"] > li');
  await expect(rows).toHaveCount(4);
  // 種類篩選
  await page.getByRole("button", { name: /超車・待避 1/ }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("2153");
  await page.getByRole("button", { name: /^全部/ }).click();
  // 排序：車種（快車優先）→ 第一個是 EMU3000；再切成晚到早
  await page.getByRole("button", { name: "車種", exact: true }).click();
  await expect(rows.first()).toContainText("408");
  await page.getByRole("button", { name: "時間", exact: true }).click();
  await page.getByRole("button", { name: /早到晚/ }).click();
  await expect(rows.first()).toContainText("2514");
  await page.getByRole("button", { name: /晚到早/ }).click();
  // 路線條：點「臺北」→ 只看臺北到桃園之間
  await page.getByRole("button", { name: /只看這站之後的事件：臺北/ }).click();
  await expect(rows).toHaveCount(2);
  await expect(page.getByText(/只看「臺北」之後那一段（2 筆）/)).toBeVisible();
  await page.getByRole("button", { name: "看全部" }).click();
  await expect(rows).toHaveCount(4);
  // 時空圖：點 408 的線 → 說明列有「改查這班」；點了改查 408，網址記下來
  await page.locator('g[data-train="408"]').first().dispatchEvent("click"); // 線互相交疊，用座標點會點到上面那條；鍵盤與觸控走同一個 onClick
  await expect(page.getByText(/板橋 – 浮洲|板橋～浮洲 之間|板橋 ～ 浮洲/).first()).toBeVisible();
  await page.locator("figure").getByRole("button", { name: "改查這班", exact: true }).click();
  await expect(page.getByLabel("你搭的車次（車票上有）")).toHaveValue("408");
  expect(page.url()).toContain("#crossing/408/0");
  // 日期：明天 → 網址有 /1，API 帶 date（假時鐘今天是 12-02）
  await page.getByRole("button", { name: "明天" }).click();
  expect(page.url()).toContain("#crossing/408/1");
  await expect.poll(() => calls.urls.some((u) => u.includes("train=408") && u.includes("date=2026-12-03"))).toBe(true);
  for (const b of await page.locator("main [role=tabpanel]:visible button:visible").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  expect(errors).toEqual([]);
});

test("交會：網址 #crossing/<車次>/<日期> 還原；查不到的車次、格式不對都有說明", async ({ page }) => {
  const calls = await openCrossing(page, "/tools/tra#crossing/3132/2");
  await expect(page.getByLabel("你搭的車次（車票上有）")).toHaveValue("3132");
  await expect.poll(() => calls.urls.some((u) => u.includes("train=3132") && u.includes("date=2026-12-04"))).toBe(true);
  const input = page.getByLabel("你搭的車次（車票上有）");
  await input.fill("9999");
  await expect(page.getByText("這一天的時刻表裡沒有這班車")).toBeVisible();
  await input.fill("");
  await expect(page.getByText("輸入車票上的車次")).toBeVisible();
  expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
});

test("交會：英文版用英文站名與車種，頁面上沒有漢字", async ({ page }) => {
  await openCrossing(page, "/en/tools/tra#crossing");
  await expect(page.getByText("Train 111 crosses 3 oncoming trains and passes 1 train. The first crossing is train 1128 (Local) at about 08:03, at Banqiao.")).toBeVisible();
  await expect(page.getByRole("heading", { name: /next 10 minutes/i })).toBeVisible();
  await expect(page.getByText("Banqiao – Fuzhou").first()).toBeVisible();
  await expect(page.getByText("Tze-Chiang EMU3000").first()).toBeVisible();
  expect(await hanLeftovers(page)).toEqual([]);
  expect(errors).toEqual([]);
});

// ── 車次與車種 ───────────────────────────────────────────────────────────────────────────────────────
test("車次：輸入 111 → 自強號、逆行；1006 → 區間快車；號段圖亮對的那一段、點一段帶入例子；輸入框在手機第一屏", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tra#numbers", { waitUntil: "networkidle" });
  const input = page.getByLabel("車次號碼（1～4 位數）");
  const box = await input.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(844);
  await expect(page.getByText("111 次是自強號（奇數：逆行）：西幹線專用。")).toBeVisible();
  await expect(page.getByRole("button", { name: /自強號.*101–399/ })).toHaveAttribute("aria-pressed", "true");
  await input.fill("1006");
  await expect(page.getByText(/1006 次是區間快車/)).toBeVisible();
  await expect(page.getByText("1006、1038 次實際行駛")).toBeVisible();
  await expect(page.getByRole("button", { name: /區間車.*1001–4899/ })).toHaveAttribute("aria-pressed", "true");
  await input.fill("6001");
  await expect(page.getByText("看不出是什麼車")).toBeVisible();
  await expect(page.getByText("原則裡沒有列出的 4 位數").first()).toBeVisible();
  // 點「莒光號」那一段 → 帶入 511
  await page.getByRole("button", { name: /莒光號.*501–799/ }).click();
  await expect(input).toHaveValue("511");
  expect(page.url()).toContain("#numbers/511");
  await expect(page.locator("#tool-faq-title")).toBeVisible();
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("車次：完整號段對照表收在摺疊裡，可排序、點一列帶入那段第一個車次", async ({ page }) => {
  await page.goto("/tools/tra#numbers", { waitUntil: "networkidle" });
  const det = page.locator("details", { hasText: "完整號段對照表" }).first();
  await det.locator("summary").click();
  const rows = det.locator("ul > li button");
  const top = await rows.first().textContent();
  await det.getByRole("button", { name: /小到大/ }).click();
  await expect(det.getByRole("button", { name: /大到小/ })).toBeVisible();
  expect(await rows.first().textContent()).not.toBe(top);
  await det.getByRole("button", { name: /大到小/ }).click();
  await det.locator("button", { hasText: "501–599" }).click();
  await expect(page.getByLabel("車次號碼（1～4 位數）")).toHaveValue("501");
});

test("車種：回答問題 → 結果；上一步／重新開始；全部車種收在摺疊裡、可排序", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tra#numbers", { waitUntil: "networkidle" });
  const quiz = page.locator("#tra-type");
  await quiz.getByRole("button", { name: "有（對號座）" }).click();
  await quiz.getByRole("button", { name: /整列像電車/ }).click();
  await quiz.getByRole("button", { name: /白底、車窗下兩條紅線/ }).click();
  await expect(quiz.getByText("自強號：普悠瑪").first()).toBeVisible();
  await quiz.getByRole("button", { name: "← 上一步" }).click();
  await quiz.getByRole("button", { name: "重新開始" }).click();
  await quiz.getByRole("button", { name: "沒有，隨便坐" }).click();
  await quiz.getByRole("button", { name: "每站都停" }).click();
  await expect(quiz.getByText("最可能是")).toBeVisible();
  const all = quiz.locator("details", { hasText: "全部車種" }).first();
  await all.locator("summary").first().click();
  const cards = all.locator("details > summary");
  await expect(cards.first()).toBeVisible();
  // 排序：對號與否 → 對號的在前；遞減 → 不對號在前
  await all.getByRole("button", { name: "對號與否" }).click();
  await expect(cards.first()).toContainText("對號座");
  await all.getByRole("button", { name: /↑/ }).click();
  await expect(cards.first()).toContainText("不對號");
  // 每個選項點擊範圍 ≥ 44px
  await quiz.getByRole("button", { name: "重新開始" }).click();
  for (const b of await quiz.locator("section button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("舊網址 #trains 轉到「車次與車種」分頁的認車種段落；舊的 #numbers #codes #crossing #live 照舊", async ({ page }) => {
  await mockLive(page);
  await page.goto("/tools/tra#trains", { waitUntil: "networkidle" });
  await expect(page.getByRole("tab", { name: /車次與車種/ })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#tra-type")).toBeVisible();
  expect(page.url()).toContain("#numbers/type");
  for (const [hash, tab] of [["numbers", /車次與車種/], ["codes", /注音略號/], ["crossing", /交會/], ["live", /即時誤點/]] as const) {
    await page.goto(`/tools/tra#${hash}`, { waitUntil: "networkidle" });
    await expect(page.getByRole("tab", { name: tab })).toHaveAttribute("aria-selected", "true");
  }
});

// ── 注音略號 ─────────────────────────────────────────────────────────────────────────────────────────
test("注音略號：臺北 → ㄊㄞ；反查 ㄊㄓ → 臺中；沒略號的站標「來源表上沒有略號」；全部車站在摺疊裡可展開、可排序", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tra#codes", { waitUntil: "networkidle" });
  const input = page.getByLabel("站名或注音略號");
  await expect(page.getByText("臺北站的注音略號是 ㄊㄞ。")).toBeVisible();
  const hits = page.locator("#cd-out ul.space-y-2 > li");
  await expect(hits.first()).toContainText("臺北");
  await expect(hits.first()).toContainText("ㄊㄞ");
  await input.fill("ㄊㄓ");
  await expect(hits.first()).toContainText("臺中");
  await input.fill("台南站");
  await expect(hits.first()).toContainText("ㄊㄋ");
  await input.fill("新烏日");
  await expect(page.getByText("來源表上沒有略號")).toBeVisible();
  await input.fill("ㄅㄅㄅㄅ");
  await expect(page.getByText("沒有這個略號").first()).toBeVisible();
  // 全部車站
  const all = page.locator("details", { hasText: "全部車站" }).first();
  await all.locator("summary").first().click();
  const group = all.locator("details", { hasText: "宜蘭線" }).first();
  await group.locator("summary").click();
  await expect(group).toContainText("礁溪");
  // 點清單裡的站 → 上面查那一站
  await group.getByRole("button", { name: /礁溪/ }).click();
  await expect(input).toHaveValue("礁溪");
  // 排序：依注音略號 → 第一個是ㄅ開頭；沒略號的站排最後
  await all.getByRole("button", { name: "注音略號", exact: true }).click();
  const items = all.locator("ul.divide-y > li");
  await expect(items.first()).toContainText("ㄅ");
  await expect(items.last()).toContainText("—");
  await all.getByRole("button", { name: /遞增/ }).click();
  await expect(items.first()).not.toContainText("ㄅㄉ");
  await expect(items.last()).toContainText("—");
  await noOverflow(page);
  expect(errors).toEqual([]);
});

// ── 英文版、sitemap ───────────────────────────────────────────────────────────────────────────────────
test("英文版：標題、hreflang 互指、四個分頁都沒有漏翻的漢字（站名標 lang=zh-Hant）", async ({ page, request }) => {
  const zh = await (await request.get("/tools/tra")).text();
  const en = await (await request.get("/en/tools/tra")).text();
  expect(zh.toLowerCase()).toContain('hreflang="en" href="https://kbs0830.com/en/tools/tra"');
  expect(en.toLowerCase()).toContain('hreflang="zh-hant" href="https://kbs0830.com/tools/tra"');
  expect(en).toContain('"@type":"FAQPage"');
  await mockLive(page);
  for (const tab of ["live", "live/train/1178", "live/station/1000", "crossing", "numbers", "numbers/type", "codes"]) {
    await page.goto(`/en/tools/tra#${tab}`, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    expect(await hanLeftovers(page), tab).toEqual([]);
  }
  await page.goto("/en/tools/tra#numbers", { waitUntil: "networkidle" });
  await page.getByLabel("Train number (1–4 digits)").fill("111");
  await expect(page.getByText("Train 111 is a Tze-Chiang Limited Express").first()).toBeVisible();
  await page.goto("/en/tools/tra#codes", { waitUntil: "networkidle" });
  await expect(page.locator("#cd-out")).toContainText("The Bopomofo code of");
  await page.goto("/en/tools/tra#live/list", { waitUntil: "networkidle" });
  await expect(page.getByText("3 trains running on the network right now and 2 are late (1 by more than 5 min). The latest is train 1002, Local to Keelung, 12 min late.")).toBeVisible();
  expect(errors).toEqual([]);
});

test("sitemap 與 llms.txt 有台鐵頁（中英）", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const llms = await (await request.get("/llms.txt")).text();
  expect(xml).toContain("/tools/tra<");
  expect(xml).toContain("/en/tools/tra<");
  expect(llms).toContain("/tools/tra");
});

test("交會 API：格式錯誤回 400；抓得到台鐵資料時 111 次有事件、站名與車種齊全", async ({ request }) => {
  expect((await request.get("/api/tra/crossing?train=abc")).status()).toBe(400);
  expect((await request.get("/api/tra/crossing?train=111&date=nope")).status()).toBe(400);
  const r = await request.get("/api/tra/crossing?train=111");
  test.skip(r.status() === 503, "測試環境連不上台鐵開放資料");
  expect(r.status()).toBe(200);
  const j = await r.json();
  expect(j.train.no).toBe("111");
  expect(j.events.length).toBeGreaterThan(10);
  expect(j.events[0].other.clsName.zh).toBeTruthy();
  expect(j.events[0].at?.zh ?? j.events[0].between[0].zh).toBeTruthy();
});

// 2026-12-03：即時誤點的 API 格式錯誤直接打（畫面測試在上面，用假資料）
test("即時誤點 API：格式錯誤回 400", async ({ request }) => {
  const a = await request.get("/api/tra/live?train=abc");
  test.skip(a.status() === 503, "測試環境連不上台鐵開放資料");
  expect(a.status()).toBe(400);
  expect((await request.get("/api/tra/live?station=9x")).status()).toBe(400);
});
