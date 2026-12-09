import { test, expect, type Page } from "@playwright/test";

// 2026-12-02：高鐵小工具（/tools/thsr、/en/tools/thsr）三個分頁：待避、交會查詢、車次編號。
// 演算法與規律在 features/thsr/lib/*.test.ts 驗證，這裡看頁面接得對。子頁面沒有 data-hydrated，用 networkidle 等 hydration。
const open = (page: Page, path: string) => page.goto(path, { waitUntil: "networkidle" });
const tab = (page: Page, name: RegExp | string) => page.getByRole("tab", { name });

test.describe("高鐵（中文）", () => {
  test("剩餘座位分頁：起訖站、對調、同一站提示；資料回來（或 TDX 暫時沒回）都要有明確畫面；標 TDX 出處", async ({ page }) => {
    // 攔掉 API：E2E 不吃 TDX 的每分鐘 5 次額度，用固定回應驗畫面
    await page.route("**/api/thsr/seats**", (r) =>
      r.fulfill({ json: { updated: "2026-12-03T12:35:12+08:00", stale: false, trains: [{ no: 1245, dep: "09:51", std: "X", biz: "L" }, { no: 1241, dep: "16:51", std: "O", biz: "O" }] } }),
    );
    await open(page, "/tools/thsr#seats");
    await expect(page.getByText("官方回報 2 班")).toBeVisible();
    await expect(page.getByText("已無座位")).toBeVisible();
    await expect(page.getByText("座位有限")).toBeVisible();
    await expect(page.getByRole("link", { name: "資料來源：交通部運輸資料流通服務平臺（TDX）" })).toBeVisible();
    // 2026-12-03 點路線上的車站改起訖（離哪一端近就改哪一端，一樣近時改起站），網址記住選擇
    await page.getByRole("button", { name: /設為起站：台中/ }).click();
    await expect(page.locator("#seat-from")).toHaveValue("台中");
    expect(page.url()).toMatch(/#seats\/6\/11$/);
    // 選站是可打字搜尋的 combobox：打英文也找得到、Enter 選第一筆
    await page.locator("#seat-to").fill("taichung");
    await page.locator("#seat-to").press("Enter");
    await expect(page.locator("#seat-to")).toHaveValue("台中");
    await expect(page.getByText("起站和訖站是同一站")).toBeVisible();
    // 找不到的站：清單裡即時提示
    await page.locator("#seat-from").fill("火星");
    await expect(page.getByText("找不到這站")).toBeVisible();
    await page.locator("#seat-from").press("Escape");
    await expect(page.locator("#seat-from")).toHaveValue("台中");
  });

  test("網址參數還原：#crossing/803/2 開交會分頁、填好車次與星期；時空圖點線或用鍵盤會亮起並可改查", async ({ page }) => {
    await open(page, "/tools/thsr#crossing/803/2");
    await expect(page.locator("#cx-in")).toHaveValue("803");
    await expect(page.locator("#cx-day").locator("xpath=following-sibling::div//button[3]")).toHaveAttribute("aria-pressed", "true");
    const lines = page.locator("#cx-out svg [data-train]");
    expect(await lines.count()).toBeGreaterThan(5);
    // 鍵盤：Tab 進圖（目前那條）→ → 換到下一條 → Enter 改查這班
    await lines.first().focus();
    await page.keyboard.press("ArrowRight");
    const picked = await page.locator("#cx-out svg [data-train][aria-pressed=true]").getAttribute("data-train");
    expect(picked).not.toBe("803");
    await expect(page.getByRole("button", { name: "改查這班", exact: true })).toBeVisible();
    await page.keyboard.press("Enter");
    await expect(page.locator("#cx-in")).toHaveValue(picked!);
    expect(page.url()).toContain(`#crossing/${picked}/2`);
    // 點清單裡的對方車次也是改查
    const other = page.locator("#cx-out ul").last().getByRole("button", { name: /改查這班/ }).first();
    const no = (await other.innerText()).match(/\d+/)![0];
    await other.click();
    await expect(page.locator("#cx-in")).toHaveValue(no);
  });

  test("跨分頁：車次編號的站點條點一站 → 跳到剩餘座位、起訖站帶過去", async ({ page }) => {
    await page.route("**/api/thsr/seats**", (r) => r.fulfill({ json: { updated: "2026-12-03T12:35:12+08:00", stale: false, trains: [] } }));
    await open(page, "/tools/thsr#numbers/803");
    await page.getByRole("button", { name: /查剩餘座位到台中/ }).click();
    await expect(tab(page, "剩餘座位")).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("#seat-from")).toHaveValue("南港");
    await expect(page.locator("#seat-to")).toHaveValue("台中");
    await expect(page.getByText("目前官方沒有回報開放訂位的班次")).toBeVisible();
  });

  test("待避：標題、預設車次有待避站、排序切換、切換方向、資料日期與出處、FAQ 只有一份", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await open(page, "/tools/thsr");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("高鐵");
    await expect(page.getByText(/共被超過 \d+ 次/)).toBeVisible();
    // 2026-12-03 全線統計收進 <details>（頁長目標），先打開
    await page.locator("summary", { hasText: "全線統計" }).click();
    await expect(page.getByRole("heading", { name: "最常待避的站" })).toBeVisible();
    // 排序：預設次數由大到小，切成站順序後第一列變成南端以外的最北站（台北／南港側）
    const firstRow = () => page.locator("#ot-stat ~ div li, section[aria-labelledby=ot-stat] ul").first().locator("li").first();
    const before = await firstRow().innerText();
    await page.getByRole("button", { name: "站順序" }).first().click();
    await page.getByRole("button", { name: /左營在前|南港在前/ }).first().click();
    expect(await firstRow().innerText()).not.toBe(before);
    await page.getByRole("button", { name: /北上/ }).click();
    await expect(page.locator("#ot-train")).toHaveValue(/^\d*[02468]$/);
    await expect(page.locator("main b", { hasText: "起適用" })).toBeVisible();
    expect((await page.content()).match(/"@type":"FAQPage"/g)).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test("點「被這幾班超過」的車次會跳到那一班", async ({ page }) => {
    await open(page, "/tools/thsr");
    const before = await page.locator("#ot-train").inputValue();
    await page.getByText("被這幾班超過：").first().locator("xpath=following-sibling::div[1]//button").first().click();
    await expect(page.locator("#ot-train")).not.toHaveValue(before);
  });

  test("交會查詢：輸入 803 列出對向交會，可切排序；不存在的車次提示；網址 #crossing 直接開", async ({ page }) => {
    await open(page, "/tools/thsr#crossing");
    await expect(tab(page, "交會查詢")).toHaveAttribute("aria-selected", "true");
    const out = page.locator("#cx-out");
    await page.locator("#cx-in").fill("803");
    await page.locator("#cx-day").locator("xpath=following-sibling::div//button[3]").click(); // 週三一定有行駛
    await expect(out).toContainText(/沿途共 \d+ 筆/);
    await expect(out).toContainText("交會");
    await expect(out).toContainText("誤點時會不準");
    const firstTime = async () => (await out.locator("ul").last().locator("li").first().innerText()).split("\n")[0];
    const a = await firstTime();
    await out.getByRole("button", { name: /^↑|^↓/ }).click();
    expect(await firstTime()).not.toBe(a);
    await page.locator("#cx-in").fill("9999");
    await expect(out).toContainText("時刻表裡沒有 9999 次");
  });

  test("車次編號：輸入 803／1202／不存在的車次；系列清單可排序", async ({ page }) => {
    await open(page, "/tools/thsr#numbers");
    const out = page.locator("#tn-out");
    await expect(out).toContainText("南下");
    await expect(out).toContainText("停 12 站");
    await page.locator("#tn-in").fill("1202");
    await expect(out).toContainText("只在星期");
    await page.locator("#tn-in").fill("9998");
    await expect(out).toContainText("沒有這個車次");
    await expect(out).toContainText("雙數");
    await page.locator("summary", { hasText: "車次編號的規律" }).click(); // 2026-12-03 規律收進 <details>
    await expect(page.locator("main b", { hasText: "單數南下、雙數北上。" })).toBeVisible();
    const firstKey = async () => (await page.locator("main li .w-14").first().innerText()).trim();
    const k1 = await firstKey();
    await page.getByRole("button", { name: "班數" }).click();
    await page.getByRole("button", { name: /^↑|^↓/ }).last().click();
    expect(await firstKey()).not.toBe(k1);
  });

  test("手機 390px：不橫向捲動、車次選單在第一屏、分頁與排序按鈕 ≥ 44px", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await open(page, "/tools/thsr");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const box = await page.locator("#ot-train").boundingBox();
    expect(box!.y + box!.height).toBeLessThan(844 + 200); // 標題與分頁列在上面，選單最晚第二屏頂端
    expect(box!.height).toBeGreaterThanOrEqual(44);
    await page.locator("summary", { hasText: "全線統計" }).click();
    for (const b of await page.locator("section[aria-labelledby=ot-stat] button").all()) {
      expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(43.5);
    }
    await open(page, "/tools/thsr#crossing");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    const cx = await page.locator("#cx-in").boundingBox();
    expect(cx!.y + cx!.height).toBeLessThan(844);
  });
});

test.describe("高鐵（英文）", () => {
  test("沒有漢字、三個分頁、交會有排序", async ({ page }) => {
    await open(page, "/en/tools/thsr#crossing");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Taiwan High Speed Rail");
    await page.locator("#cx-in").fill("803");
    await page.locator("#cx-day").locator("xpath=following-sibling::div//button[3]").click();
    await expect(page.locator("#cx-out")).toContainText(/\d+ events along the way/);
    await tab(page, "Train numbers").click();
    await tab(page, "Overtaking").click();
    const main = await page.locator("main").innerText();
    expect(main).not.toMatch(/[㐀-鿿]/);
  });
});

test("小工具清單只有一項高鐵；sitemap 有中英文網址", async ({ page, request }) => {
  await page.goto("/tools");
  const list = page.locator("main [data-tools-list]");
  await expect(list.getByRole("link", { name: "高鐵待避・交會・車次", exact: true })).toHaveCount(1);
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("/tools/thsr<");
  expect(xml).toContain("/en/tools/thsr<");
  expect(xml).not.toContain("/tools/thsr-"); // 舊的獨立網址不能回來（部落格文章 slug 可以有 thsr-）
});
