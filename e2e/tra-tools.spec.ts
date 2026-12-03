import { test, expect, type Page } from "@playwright/test";

// 2026-12-02：台鐵小工具（/tools/tra 四個分頁 numbers／codes／trains／crossing，有 /en/tools/tra）。
// 交會分頁的計算在 /api/tra/crossing（伺服器抓台鐵開放資料），畫面測試用 page.route 假資料＋page.clock 定時間，免得依賴外部網站；API 本身另有一條直接打的測試。
// 判讀規則與資料在 src/lib/tra/*.test.ts，這裡看頁面接得對、手機版輸入框在第一屏、英文版沒有漏翻。

const errors: string[] = [];
test.beforeEach(({ page }) => {
  errors.length = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
});

const noOverflow = async (page: Page) =>
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);

test("車次：輸入 111 → 自強號、逆行；1006 → 區間快車；輸入框在手機第一屏", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tra", { waitUntil: "networkidle" });
  const input = page.getByLabel("輸入車次");
  const box = await input.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(844);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("台鐵小工具");
  await expect(page.getByText("自強號", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("奇數：逆行")).toBeVisible();
  await input.fill("1006");
  await expect(page.getByText("區間快車", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("1006、1038 次實際行駛")).toBeVisible();
  await input.fill("6001");
  await expect(page.getByText("原則裡沒有列出的 4 位數")).toBeVisible();
  await expect(page.locator("#tool-faq-title")).toBeVisible();
  // 規則表可排序：小到大／大到小
  const rows = page.locator("main [role=tabpanel]:visible .divide-y > div span.font-mono");
  const top = await rows.first().textContent();
  await page.getByRole("button", { name: "小到大 ↑" }).click();
  await expect(page.getByRole("button", { name: "大到小 ↓" })).toBeVisible();
  expect(await rows.first().textContent()).not.toBe(top);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("注音略號：臺北 → ㄊㄞ；反查 ㄊㄓ → 臺中；沒略號的站標「來源表上沒有略號」；全部車站可展開", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tra#codes", { waitUntil: "networkidle" });
  const input = page.getByLabel("站名或注音略號");
  await expect(page.locator("main [role=tabpanel]:visible ul li").filter({ hasText: "臺北" }).first()).toContainText("ㄊㄞ");
  await input.fill("ㄊㄓ");
  await expect(page.locator("main [role=tabpanel]:visible ul li").first()).toContainText("臺中");
  await input.fill("台南站");
  await expect(page.locator("main [role=tabpanel]:visible ul li").first()).toContainText("ㄊㄋ");
  await input.fill("新烏日");
  await expect(page.getByText("來源表上沒有略號")).toBeVisible();
  await input.fill("ㄅㄅㄅㄅ");
  await expect(page.getByText("沒有這個略號")).toBeVisible();
  const group = page.locator("details", { hasText: "宜蘭線" }).first();
  await group.locator("summary").click();
  await expect(group).toContainText("礁溪");
  // 排序：依注音略號遞增 → 第一個是ㄅ開頭；遞減 → 第一個不是；沒略號的站排最後
  await page.getByRole("button", { name: "注音略號", exact: true }).click();
  const items = page.locator("main [role=tabpanel]:visible ul.divide-y li");
  await expect(items.first()).toContainText("ㄅ");
  await expect(items.last()).toContainText("—");
  await page.getByRole("button", { name: "遞增 ↑" }).click();
  await expect(items.first()).not.toContainText("ㄅㄉ");
  await expect(items.last()).toContainText("—");
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("車種：回答問題 → 結果；上一步／重新開始；總表可展開", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/tra#trains", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "有（對號座）" }).click();
  await page.getByRole("button", { name: /整列像電車/ }).click();
  await page.getByRole("button", { name: /白底、車窗下兩條紅線/ }).click();
  await expect(page.getByText("自強號：普悠瑪").first()).toBeVisible();
  await page.getByRole("button", { name: "← 上一步" }).click();
  await page.getByRole("button", { name: "重新開始" }).click();
  await page.getByRole("button", { name: "沒有，隨便坐" }).click();
  await page.getByRole("button", { name: "每站都停" }).click();
  await expect(page.getByText("最可能是")).toBeVisible();
  const all = page.locator("details", { hasText: "莒光號" }).first();
  await all.locator("summary").click();
  await expect(all).toContainText("對號座");
  // 排序：對號與否 → 對號的在前；遞減 → 不對號在前
  await page.getByRole("button", { name: "對號與否" }).click();
  await expect(page.locator("main [role=tabpanel]:visible details > summary").first()).toContainText("對號");
  await page.getByRole("button", { name: "遞增 ↑" }).last().click();
  await expect(page.locator("main [role=tabpanel]:visible details > summary").first()).toContainText("不對號");
  // 每個選項點擊範圍 ≥ 44px
  await page.getByRole("button", { name: "重新開始" }).click();
  for (const b of await page.locator("section button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("英文版：標題、hreflang 互指、三個分頁都沒有漏翻的漢字（站名標 lang=zh-Hant）", async ({ page, request }) => {
  const zh = await (await request.get("/tools/tra")).text();
  const en = await (await request.get("/en/tools/tra")).text();
  expect(zh.toLowerCase()).toContain('hreflang="en" href="https://kbs0830.com/en/tools/tra"');
  expect(en.toLowerCase()).toContain('hreflang="zh-hant" href="https://kbs0830.com/tools/tra"');
  expect(en).toContain('"@type":"FAQPage"');
  for (const tab of ["numbers", "codes", "trains", "crossing"]) {
    await page.goto(`/en/tools/tra#${tab}`, { waitUntil: "networkidle" });
    const leftovers = await page.evaluate(() => {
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
    expect(leftovers, tab).toEqual([]);
  }
  await page.goto("/en/tools/tra#numbers", { waitUntil: "networkidle" });
  await page.getByLabel("Train number").fill("111");
  await expect(page.getByText("Tze-Chiang Limited Express").first()).toBeVisible();
  await page.goto("/en/tools/tra#codes", { waitUntil: "networkidle" });
  await expect(page.locator("main [role=tabpanel]:visible ul li").filter({ hasText: "ㄊㄞ" }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test("sitemap 與 llms.txt 有台鐵頁（中英）", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const llms = await (await request.get("/llms.txt")).text();
  expect(xml).toContain("/tools/tra<");
  expect(xml).toContain("/en/tools/tra<");
  expect(llms).toContain("/tools/tra");
});

// ── 交會分頁（2026-12-02）──────────────────────────────────────────────────────────────────────────
const nm = (zh: string, en: string) => ({ zh, en });
const EMU = { cls: "110G", clsName: nm("自強 EMU3000", "Tze-Chiang EMU3000"), rank: 3, group: "express" };
const LOCAL = { cls: "1131", clsName: nm("區間車", "Local"), rank: 8, group: "local" };
const fixture = {
  date: "2026-12-02",
  updated: "2026-11-24 13:51:48",
  stale: false,
  compared: 906,
  train: {
    no: "111", cls: "110G", clsName: nm("自強 EMU3000", "Tze-Chiang EMU3000"), group: "express",
    origin: nm("七堵", "Qidu"), dest: nm("枋寮", "Fangliao"), start: 443, end: 772,
    stops: [{ name: nm("七堵", "Qidu"), arr: 443, dep: 443 }, { name: nm("臺北", "Taipei"), arr: 475, dep: 480 }],
  },
  events: [
    { kind: "cross", time: 483.4, at: nm("板橋", "Banqiao"), xStops: false, yStops: true, other: { no: "1128", ...LOCAL, origin: nm("新竹", "Hsinchu"), dest: nm("基隆", "Keelung"), ghost: false } },
    { kind: "cross", time: 487.2, between: [nm("板橋", "Banqiao"), nm("浮洲", "Fuzhou")], other: { no: "408", ...EMU, origin: nm("樹林", "Shulin"), dest: nm("臺東", "Taitung"), ghost: false } },
    { kind: "overtakes", time: 520, at: nm("桃園", "Taoyuan"), xStops: false, yStops: true, other: { no: "2153", ...LOCAL, origin: nm("桃園", "Taoyuan"), dest: nm("嘉義", "Chiayi"), ghost: false } },
    { kind: "cross", time: 600, between: [nm("香山", "Xiangshan"), nm("崎頂", "Qiding")], other: { no: "2514", ...LOCAL, origin: nm("竹南", "Zhunan"), dest: nm("新竹", "Hsinchu"), ghost: true } },
  ],
};

async function openCrossing(page: Page, path: string) {
  await page.clock.install({ time: new Date("2026-12-02T08:00:00+08:00") });
  await page.route("**/api/tra/crossing**", (route) => {
    const u = new URL(route.request().url());
    if (u.searchParams.get("train") === "9999") return route.fulfill({ status: 404, json: { error: "no-train" } });
    return route.fulfill({ json: fixture });
  });
  await page.goto(path, { waitUntil: "networkidle" });
}

test("交會：輸入車次 → 接下來 10 分鐘＋沿途清單；可篩選、排序；車次輸入框在手機第一屏", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openCrossing(page, "/tools/tra#crossing");
  const input = page.getByLabel("你搭的車次");
  const box = await input.boundingBox();
  expect(box!.y + box!.height).toBeLessThan(844);
  await expect(page.getByText("依表定時刻加上各車目前的即時誤點（TDX）推算")).toBeVisible();
  await input.fill("111");
  await page.getByRole("button", { name: "查詢", exact: true }).click();
  const soon = page.getByRole("heading", { name: /接下來 10 分鐘/ });
  await expect(soon).toBeVisible();
  const soonBox = soon.locator("xpath=..");
  await expect(soonBox).toContainText("1128");
  await expect(soonBox).toContainText("408");
  await expect(soonBox).not.toContainText("2153"); // 08:40 超過 10 分鐘
  await expect(page.getByText("沿途全部（4）")).toBeVisible();
  const rows = page.locator("main [role=tabpanel]:visible ul.border-y > li");
  await expect(rows).toHaveCount(4);
  await expect(rows.first()).toContainText("板橋站");
  await expect(rows.first()).toContainText("你這班通過・對方有停");
  await expect(rows.nth(1)).toContainText("板橋 ～ 浮洲 之間");
  await expect(rows.last()).toContainText("用前一天或後一天的班表近似");
  // 篩選
  await page.getByRole("button", { name: /超車・待避/ }).click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("2153");
  await page.getByRole("button", { name: /^全部/ }).click();
  // 排序：車種（快車優先）→ 第一個是 EMU3000；晚到早 → 第一個是最晚的
  await page.getByRole("button", { name: "車種", exact: true }).click();
  await expect(rows.first()).toContainText("408");
  await page.getByRole("button", { name: "時間", exact: true }).click();
  await page.getByRole("button", { name: "早到晚 ↑" }).click();
  await expect(rows.first()).toContainText("2514");
  await expect(page.getByText("資料日期 2026-12-02")).toBeVisible();
  for (const b of await page.locator("main [role=tabpanel]:visible button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await noOverflow(page);
  expect(errors).toEqual([]);
});

test("交會：查不到的車次、車次格式不對都有說明", async ({ page }) => {
  await openCrossing(page, "/tools/tra#crossing");
  const input = page.getByLabel("你搭的車次");
  await input.fill("9999");
  await page.getByRole("button", { name: "查詢", exact: true }).click();
  await expect(page.getByText("這一天的時刻表裡沒有這班車")).toBeVisible();
  await input.fill("");
  await page.getByRole("button", { name: "查詢", exact: true }).click();
  await expect(page.getByText("車次要 1～4 位數字")).toBeVisible();
  expect(errors.filter((e) => !/404/.test(e))).toEqual([]);
});

test("交會：英文版用英文站名與車種，頁面上沒有漢字", async ({ page }) => {
  await openCrossing(page, "/en/tools/tra#crossing");
  await page.getByLabel("The train you are on").fill("111");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(page.getByRole("heading", { name: /Next 10 minutes/ })).toBeVisible();
  await expect(page.getByText("between Banqiao and Fuzhou").first()).toBeVisible();
  await expect(page.getByText("Tze-Chiang EMU3000").first()).toBeVisible();
  const leftovers = await page.evaluate(() => {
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
  expect(leftovers).toEqual([]);
  expect(errors).toEqual([]);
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

// 2026-12-03：即時誤點分頁（TDX TrainLiveBoard）。畫面用 page.route 假資料，API 的格式錯誤直接打；真的連 TDX 的另有手動驗證
test("即時誤點：誤點清單可排序、車站看板與車次查詢接得上", async ({ page }) => {
  const nm = (zh: string, en: string) => ({ zh, en });
  const meta = { date: "2026-12-03", live: true, dataTime: Date.parse("2026-12-03T12:34:00+08:00"), stale: false, scheduleStale: false, nowMin: 754 };
  const train = (no: string, delay: number, rank: number) => ({ no, cls: "1131", clsName: nm("區間車", "Local"), rank, group: "local", origin: nm("臺北", "Taipei"), dest: nm("基隆", "Keelung"), at: nm("七堵", "Qidu"), status: 2, delay });
  await page.route("**/api/tra/live**", (route) => {
    const u = new URL(route.request().url());
    if (u.searchParams.has("station")) {
      return route.fulfill({ json: { ...meta, station: nm("臺北", "Taipei"), rows: [{ no: "1178", cls: "1131", clsName: nm("區間車", "Local"), rank: 8, group: "local", dest: nm("基隆", "Keelung"), sched: 766, est: 770, delay: 4, terminal: false }] } });
    }
    if (u.searchParams.has("train")) {
      return route.fulfill({ json: { ...meta, train: { no: "1178", clsName: nm("區間車", "Local"), group: "local", origin: nm("臺北", "Taipei"), dest: nm("基隆", "Keelung") }, running: { ...train("1178", 4, 8), next: { name: nm("基隆", "Keelung"), eta: 790 } }, stops: [{ name: nm("七堵", "Qidu"), sched: 780, est: 784, passed: false }] } });
    }
    return route.fulfill({ json: { ...meta, trains: [train("1001", 0, 8), train("1002", 12, 8), train("1003", 5, 8)] } });
  });
  await page.goto("/tools/tra#live");
  await expect(page.getByRole("heading", { name: /現在在跑 3 班，誤點 2 班/ })).toBeVisible();
  const first = page.locator("ul.divide-y:visible > li").first();
  await expect(first).toContainText("1002"); // 預設誤點多到少
  await page.getByRole("group", { name: "看法" }).getByRole("button", { name: "車次", exact: true }).click();
  await page.locator("#tra-l-no").fill("1178");
  await page.getByRole("button", { name: "查詢", exact: true }).click();
  await expect(page.getByText("誤點 4 分").first()).toBeVisible();
  await page.getByRole("group", { name: "看法" }).getByRole("button", { name: "車站", exact: true }).click();
  await page.locator("#tra-l-st").fill("臺北");
  await page.getByRole("button", { name: "看板", exact: true }).click();
  await expect(page.getByText("臺北站 · 接下來 90 分鐘")).toBeVisible();
  await expect(page.getByText("資料來源：交通部 TDX 運輸資料流通服務").first()).toBeVisible();
});

test("即時誤點 API：格式錯誤回 400", async ({ request }) => {
  const a = await request.get("/api/tra/live?train=abc");
  test.skip(a.status() === 503, "測試環境連不上台鐵開放資料");
  expect(a.status()).toBe(400);
  expect((await request.get("/api/tra/live?station=9x")).status()).toBe(400);
});
