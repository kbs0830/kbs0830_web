import { expect, test, type Locator, type Page } from "@playwright/test";

// 答案摘要列（shared/tool-kit/AnswerBar，2026-12-13，工具頁四種重複毛病的模式 1「改了看不到」）。
// 完成條件：390×844 手機上改一個輸入後，不手動捲動就看得到新結論——結論本身在畫面內，或底部摘要列浮出新結論。
// 工具頁沒有 data-hydrated：互動用 toPass 等 hydration（照 power-bank.spec 的寫法）。租屋、買房的合計條在 tools-rent-cost-bar／japan-home-cost.spec。
test.use({ viewport: { width: 390, height: 844 } });

/** 把元素捲到畫面頂端（模擬往下捲到輸入區） */
const toTop = (l: Locator) => l.evaluate((el) => el.scrollIntoView({ block: "start" }));

/** 結論（answer）露出在畫面內，或摘要列浮出且內容符合 */
async function seesAnswer(page: Page, answer: Locator, name: string, text: RegExp) {
  await expect
    .poll(async () => {
      const bar = page.locator(`.${name}-bar`);
      if ((await bar.getAttribute(`data-${name}-bar`)) === "show") return text.test((await page.getByTestId(`${name}-bar-total`).textContent()) ?? "") ? "bar" : "bar-wrong";
      return (await answer.evaluate((el) => {
        const r = el.getBoundingClientRect();
        return r.top >= 48 && r.top + Math.min(48, r.height) <= innerHeight - 64; // 同 answer-in-view.ts 的 answerVisible：結論卡開頭在畫面內
      }))
        ? "answer"
        : "none";
    })
    .toMatch(/^(bar|answer)$/);
}

test("行動電源：還沒動過不浮；捲到輸入區改 mAh，結論在上面捲出去 → 底部浮新 Wh，點按鈕捲回結論", async ({ page }) => {
  await page.goto("/tools/power-bank");
  const bar = page.locator(".pb-bar");
  await toTop(page.locator("#pb-inputs"));
  await expect(bar).toHaveAttribute("data-pb-bar", "hide");
  const mah = page.getByRole("spinbutton", { name: /容量/ });
  await expect(async () => {
    await mah.fill("30000");
    await expect(page.getByTestId("pb-wh")).toHaveText(/111\s*Wh/, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await toTop(page.locator("#pb-inputs"));
  await expect(bar).toHaveAttribute("data-pb-bar", "show");
  await expect(page.getByTestId("pb-bar-total")).toHaveText(/111\s*Wh · 先問航空公司/);
  // 按鈕至少 44px、條在畫面底部
  expect((await bar.getByRole("button").boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await expect.poll(async () => Math.round(((await bar.boundingBox())?.y ?? 9999) + ((await bar.boundingBox())?.height ?? 0))).toBeLessThanOrEqual(844);
  await bar.getByRole("button").click();
  await expect(page.getByTestId("pb-result")).toBeInViewport();
  await expect(bar).toHaveAttribute("data-pb-bar", "hide");
});

test("回台灣海關：加一瓶酒時結論在頂端、看得到新判定", async ({ page }) => {
  await page.goto("/tools/taiwan-customs");
  await expect(page.locator(".cc-bar")).toHaveAttribute("data-cc-bar", "hide");
  await toTop(page.locator("#cc-alcohol"));
  const plus = page.getByRole("button", { name: /\+1$/ }).first();
  await expect(async () => {
    await plus.click();
    await expect(page.getByTestId("customs-result")).toContainText(/綠線|紅線|超過/, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await toTop(page.locator("#cc-alcohol"));
  await seesAnswer(page, page.getByTestId("customs-result"), "cc", /綠線|紅線|超過|不能帶/);
  await expect(page.locator(".cc-bar")).toHaveAttribute("data-cc-bar", "show");
});

test("留學生活費：結論在第一屏（不浮）；往下改房租時浮月預算，數字跟著變、畫面不捲", async ({ page }) => {
  await page.goto("/tools/japan-living-cost");
  await expect(page.getByTestId("lc-headline")).toBeInViewport();
  await expect(page.locator(".lc-bar")).toHaveAttribute("data-lc-bar", "hide");
  const total = page.getByTestId("lc-bar-total");
  const rent = page.locator('input[name="rent"]');
  await toTop(rent);
  await expect(page.locator(".lc-bar")).toHaveAttribute("data-lc-bar", "show");
  await expect(total).toHaveText(/約 ¥[\d,]+/);
  const before = await total.textContent();
  await expect(async () => {
    await rent.fill("90000");
    await expect(total).not.toHaveText(before ?? "", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await page.getByRole("button", { name: "看明細" }).click();
  await expect(page.getByTestId("lc-headline")).toBeInViewport();
  await expect(page.locator(".lc-bar")).toHaveAttribute("data-lc-bar", "hide");
});

test("紅葉：輸入區在畫面頂端時換城市，判定在下面 → 底部浮新城市的判定", async ({ page }) => {
  await page.goto("/tools/koyo?d=11-25");
  await expect(page.locator(".sk-bar")).toHaveAttribute("data-sk-bar", "hide");
  await toTop(page.locator("#sk-inputs"));
  await expect(async () => {
    await page.getByTestId("sk-select").selectOption("sapporo");
    await expect(page.getByTestId("sk-headline")).toContainText("札幌", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await toTop(page.locator("#sk-inputs"));
  await seesAnswer(page, page.getByTestId("sk-result"), "sk", /札幌/);
});

test("櫻花：在第一屏底部換城市、點快速日期，看得到新判定（點日期會捲到判定）", async ({ page }) => {
  await page.goto("/tools/sakura");
  const city = page.getByTestId("sd-city");
  await city.evaluate((el) => el.scrollIntoView({ block: "end" }));
  await expect(async () => {
    await city.selectOption("sapporo");
    await expect(page.getByTestId("sd-result")).toContainText("札幌", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await seesAnswer(page, page.getByTestId("sd-result"), "sd", /札幌/);
  await page.getByRole("button", { name: /5 月上旬/ }).click();
  await expect(page.getByTestId("sd-result")).toContainText("你去的時候");
  await expect(page.getByTestId("sd-result")).toBeInViewport();
});

test("電器相容：在自訂判斷改目的地，結果在 4 個選單下面 → 看得到新判定；條上不重複結論句", async ({ page }) => {
  await page.goto("/tools/plug-check");
  // 第一個選單剛捲進畫面底部（真人往下捲、看到選單就改的位置）：結果在 4 個選單下面、畫面外
  const to = page.getByLabel("要去（插座在）");
  const toBottom = () => to.evaluate((el) => el.scrollIntoView({ block: "end" }));
  await toBottom();
  await expect(async () => {
    await to.selectOption("kr");
    await expect(page.getByTestId("plug-custom-result")).toContainText("有一項不行", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await toBottom();
  await seesAnswer(page, page.getByTestId("plug-custom-result"), "plug", /✕ 不行/);
  await expect(page.locator(".plug-bar")).toHaveAttribute("data-plug-bar", "show");
  await expect(page.getByTestId("plug-bar-total")).toContainText("插頭不行");
  await expect(page.getByText(/三項都可以|能用，但有要注意|有一項不行/)).toHaveCount(1);
  // 點電器回到快速答案：條收起來（快速答案自己會捲回畫面）
  await page.getByRole("button", { name: /醫療/ }).click();
  await expect(page.locator(".plug-bar")).toHaveAttribute("data-plug-bar", "hide");
  await expect(page.getByRole("status", { name: "判斷結果" })).toBeInViewport();
});

test("日本新年：點日期後那天的細節捲進畫面，時間軸還留一截", async ({ page }) => {
  await page.goto("/tools/japan-new-year");
  const day = page.locator("[data-ny-day]").nth(2);
  await toTop(page.locator("[data-ny-timeline]"));
  await expect(async () => {
    await day.click();
    await expect(day).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  const id = await day.getAttribute("data-ny-day");
  await expect(page.locator(`[data-ny-panel="${id}"]`)).toBeInViewport();
});

test("深色模式：摘要列底色跟著主題、字看得清楚", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/tools/japan-living-cost");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  const bar = page.locator(".lc-bar");
  await toTop(page.locator('input[name="rent"]'));
  await expect(bar).toHaveAttribute("data-lc-bar", "show");
  const bg = await bar.evaluate((el) => getComputedStyle(el).backgroundColor);
  // 深色主題的 --bg 是暗色：r、g、b 都低
  const [r, g, b] = (bg.match(/[\d.]+/g) ?? []).map(Number);
  expect(Math.max(r, g, b)).toBeLessThan(80);
});

test("桌機不浮", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/tools/japan-living-cost");
  await expect(page.locator(".lc-bar")).toBeHidden();
});
