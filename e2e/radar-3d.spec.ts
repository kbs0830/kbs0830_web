import { expect, test, type Page } from "@playwright/test";
import { gotoIsland } from "./helpers";

// /radar/3d 3D 立體雷達（2026-12-15）。測試站沒有雷達資料（RADAR_HOST 空），所以「有飛機」的情境用 page.route 換掉 /api/radar/live：
// 一架從小港 09 起飛往東爬升、一架從西邊進場下降。座標都是 3 位小數，跟正式 API 一樣。

function mockFrame() {
  const now = Date.now();
  const samples = [];
  for (let k = 0; k <= 24; k++) {
    const t = now - (24 - k) * 5_000;
    samples.push({
      t,
      ok: true,
      p: [
        ["dep1", 22.577, +(120.36 + k * 0.006).toFixed(3), 800 + k * 300, 170 + k * 3, 90, 2400],
        ["arr2", 22.578, +(120.1 + k * 0.006).toFixed(3), 6000 - k * 200, 180, 90, -900],
      ],
    });
  }
  return {
    now,
    delayMs: 0,
    samples,
    info: {
      dep1: { f: "CAL123", al: "CAL", an: "中華航空", ty: "A321", tn: "A321neo", rt: { fi: "CI123", o: { i: "KHH", n: "高雄" }, d: { i: "NRT", n: "東京成田" } } },
      arr2: { f: "EVA456", al: "EVA", an: "長榮航空", ty: "A21N", tn: "A321neo" },
    },
    online: true,
  };
}

// 這頁沒有 KeyboardShortcuts（沒有 data-hydrated）：等操作列的按鈕被 React 接管
const ISLAND = "[role=toolbar] button";

function watchErrors(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  return errors;
}

test("有飛機：canvas 出現、列表兩班、點一班看到高度與階段，沒有 console 錯誤", async ({ page }) => {
  const errors = watchErrors(page);
  await page.route("**/api/radar/live", (r) => r.fulfill({ json: mockFrame() }));
  await gotoIsland(page, "/radar/3d", ISLAND);
  await expect(page.getByRole("heading", { level: 1 })).toContainText("立體雷達");
  const stage = page.getByTestId("radar3d-stage");
  await expect(stage.locator("canvas")).toBeVisible({ timeout: 20_000 });
  // R3F 量到容器大小之前是預設的 300×150，等它撐滿
  await expect(async () => {
    const box = await stage.locator("canvas").boundingBox();
    expect(box!.width).toBeGreaterThan(300);
    expect(box!.height).toBeGreaterThan(300);
  }).toPass({ timeout: 10_000 });

  const list = page.getByTestId("radar3d-list");
  await expect(list.getByRole("button")).toHaveCount(2);
  await list.getByRole("button", { name: /CI123/ }).click();
  const detail = page.getByTestId("radar3d-detail");
  await expect(detail).toContainText("CI123");
  await expect(detail).toContainText("中華航空");
  await expect(detail).toContainText("起飛爬升");
  await expect(detail).toContainText("ft");
  await expect(page.getByText("即時 · Live")).toBeVisible();
  // 高度誇張切換
  await page.getByRole("button", { name: "×8" }).click();
  await expect(page.getByRole("button", { name: "×8" })).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("真的 API（測試站沒雷達）：canvas 照樣出現、顯示沒有飛機的狀態，沒有 console 錯誤", async ({ page }) => {
  const errors = watchErrors(page);
  await gotoIsland(page, "/radar/3d", ISLAND);
  await expect(page.getByTestId("radar3d-stage").locator("canvas")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/空域安靜中|接收器暫時離線/)).toBeVisible();
  expect(errors).toEqual([]);
});

test("減少動態：不載 3D，給俯視＋側視的 2D 圖，可以自己選擇仍要看 3D", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("**/api/radar/live", (r) => r.fulfill({ json: mockFrame() }));
  await gotoIsland(page, "/radar/3d", ISLAND);
  const stage = page.getByTestId("radar3d-stage");
  await expect(stage.getByRole("img", { name: /俯視圖/ })).toBeVisible();
  await expect(stage.getByRole("img", { name: /側視圖/ })).toBeVisible();
  await expect(stage.locator("canvas")).toHaveCount(0);
  await expect(page.getByTestId("radar3d-list").getByRole("button")).toHaveCount(2);
  await stage.getByRole("button", { name: /仍要看 3D/ }).click();
  await expect(stage.locator("canvas")).toBeVisible({ timeout: 20_000 });
});

test("/radar 有 3D 入口（中文版），英文版沒有", async ({ page }) => {
  await page.goto("/radar");
  await expect(page.getByTestId("radar-3d-entry")).toHaveAttribute("href", "/radar/3d");
  await page.goto("/en/radar");
  await expect(page.getByTestId("radar-3d-entry")).toHaveCount(0);
});

test("手機 390：畫面與列表都在、沒有橫向捲動", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/radar/live", (r) => r.fulfill({ json: mockFrame() }));
  await gotoIsland(page, "/radar/3d", ISLAND);
  await expect(page.getByTestId("radar3d-stage").locator("canvas")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId("radar3d-list").getByRole("button")).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
});
