import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
// 工具頁沒有 data-hydrated（只有首頁有），不能用 gotoReady：用 page.goto，互動用 toPass 等 hydration（照 taiwan-customs.spec 的寫法）

// 台灣請假攻略 × 日本連假人潮（2026-12-10）：/tools/leave-planner、/en/tools/leave-planner。
// 演算法與官方日曆數字在 features/leave-planner/lib/planner.test.ts 驗；這裡看畫面：預設有答案、選天數結果會變、月曆圖可以點、網址可分享、英文頁沒有漢字、手機不溢出、axe（淺色＋深色）。

const summary = (page: Page) => page.getByTestId("lp-summary");
const plans = (page: Page) => page.getByTestId("lp-plan");

/** 按到 hydration 完成為止：按一下看結果有沒有變 */
async function chooseUntil(page: Page, name: string | RegExp, expectText: string | RegExp) {
  await expect(async () => {
    await page.getByRole("button", { name, exact: typeof name === "string" }).click();
    await expect(summary(page)).toContainText(expectText, { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
}

test("中文：預設 2027 請 3 天，答案句在第一屏；改請 5 天變 16 天；網址帶著選擇、重新整理還在", async ({ page }) => {
  await page.goto("/tools/leave-planner");
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("請假攻略");
  // 官方日曆：春節 2/4～2/10 放 7 天，請 3 天（2/1～2/3）往前接 1/30～1/31 的週末＝12 天
  await expect(summary(page)).toContainText("最長可以連休 12 天（1/30（六） → 2/10（三）），請 3 天假");
  await expect(summary(page)).toBeInViewport();
  // 預設是「請 3 天」那顆按下去
  await expect(page.getByRole("button", { name: "3 天", exact: true })).toHaveAttribute("aria-pressed", "true");

  await chooseUntil(page, "5 天", "最長可以連休 16 天（1/30（六） → 2/14（日）），請 5 天假");
  await expect(page).toHaveURL(/y=2027&n=5/);
  await page.reload();
  await expect(summary(page)).toContainText("16 天");
  await expect(page.getByRole("button", { name: "5 天", exact: true })).toHaveAttribute("aria-pressed", "true");

  // 不請假：只剩官方連假（春節 7 天最長），元旦與勞動節連假撞日本人潮 → 標「避開」
  await chooseUntil(page, "不請", "最長可以連休 7 天（2/4（四） → 2/10（三））");
  await expect(plans(page).first()).toBeVisible();
  const text = await plans(page).allInnerTexts();
  expect(text.some((t) => t.includes("開國紀念日") && t.includes("避開"))).toBe(true);
  expect(text.some((t) => t.includes("勞動節") && t.includes("避開"))).toBe(true);
  expect(text.some((t) => t.includes("小年夜") && t.includes("推薦"))).toBe(true);
});

test("中文：點方案看月曆圖說，點日期看台灣與日本各是什麼日子；圖例有五種樣式", async ({ page }) => {
  await page.goto("/tools/leave-planner?y=2027&n=3");
  await expect(summary(page)).toContainText("12 天");
  // 第二個方案（照連休天數排：春節 12、清明 9…）
  const second = plans(page).nth(1);
  await expect(async () => {
    await second.click();
    await expect(second).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(page.getByTestId("lp-detail")).toContainText("4/3（六） → 4/11（日）");
  await expect(page.getByTestId("lp-detail")).toContainText("9 天");

  // 4/5 是清明節：台灣放假，日本一般日子；4/7 是要請的假
  const day = page.getByTestId("lp-detail").getByRole("button", { name: /2027\/4\/5（一）/ });
  await day.click();
  await expect(page.getByTestId("lp-dayinfo")).toContainText("台灣：放假（清明節）");
  await expect(page.getByTestId("lp-dayinfo")).toContainText("日本：一般日子");
  await page.getByTestId("lp-detail").getByRole("button", { name: /2027\/4\/7（三）/ }).click();
  await expect(page.getByTestId("lp-dayinfo")).toContainText("台灣：要請假");

  // 台灣國慶 10/9～10/11 剛好是日本スポーツの日連休：點到 10/10 日本欄要寫一般三連休
  await page.goto("/tools/leave-planner?y=2027&n=0");
  const nat = plans(page).filter({ hasText: "國慶日" });
  await expect(async () => {
    await nat.click();
    await expect(nat).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(nat).toContainText("普通");
  await page.getByTestId("lp-detail").getByRole("button", { name: /2027\/10\/10（日）/ }).click();
  await expect(page.getByTestId("lp-dayinfo")).toContainText("日本：一般三連休");
  await expect(page.getByTestId("lp-detail")).toContainText("重疊 3 天");

  await expect(page.getByRole("list", { name: "圖例" }).first().getByRole("listitem")).toHaveCount(5);
  // 全年一覽有替代文字，12 個月
  await expect(page.getByTestId("lp-year")).toHaveAttribute("aria-label", /2027 年全年月曆圖/);
  await expect(page.getByTestId("lp-year").locator("> div")).toHaveCount(12);
});

test("中文：2026 只剩今天以後的方案；排序可以切方向；官方清單與出處連結", async ({ page }) => {
  // 固定「今天」＝2026-12-10（台灣）：不然過了 2027-01-03，這個方案整個過期、測試會壞
  await page.clock.setFixedTime(new Date("2026-12-10T12:00:00+08:00"));
  await page.goto("/tools/leave-planner?y=2026&n=4");
  // 2026 年已經過去的連假不列：剩 12/25（五）行憲紀念日開始的方案
  await expect(async () => {
    const t = await plans(page).allInnerTexts();
    expect(t.length).toBeGreaterThan(0);
    expect(t.every((x) => x.includes("12/25"))).toBe(true);
  }).toPass({ timeout: 15_000 });

  // 排序切換：2027 請 5 天，連休天數 長→短 第一個是 16 天，切成 短→長 第一個比較短
  await page.goto("/tools/leave-planner?y=2027&n=5");
  const firstDays = async () => Number((await plans(page).first().innerText()).match(/^(\d+)/)?.[1]);
  await expect(async () => {
    expect(await firstDays()).toBe(16);
  }).toPass({ timeout: 15_000 });
  await page.getByRole("button", { name: "切換排序方向" }).click();
  await expect.poll(firstDays).toBeLessThan(16);

  // 官方日曆清單（收合）：展開看得到 2027-02-04 小年夜與出處連結
  await page.getByText("台灣放假日清單（官方公告）").click();
  await expect(page.getByRole("table").getByText("小年夜")).toBeVisible();
  await expect(page.locator('a[href="https://www.dgpa.gov.tw/information?uid=30&pid=12982"]').first()).toBeAttached();
});

test("中文：2026 剩餘請 1 天——第一名是請 1 天連休 4 天（12/24 或 12/31），不用請假的另列在下面", async ({ page }) => {
  // 使用者 2026-12-12 實玩回報：以前只給「3 天不用請假」，漏掉 12/25（五）前後請 1 天連休 4 天
  await page.clock.setFixedTime(new Date("2026-12-12T12:00:00+08:00"));
  await page.goto("/tools/leave-planner?y=2026&n=1");
  await expect(summary(page)).toContainText("最長可以連休 4 天（12/24（四） → 12/27（日）），請 1 天假", { timeout: 15_000 });
  const t = await plans(page).allInnerTexts();
  expect(t).toHaveLength(2);
  expect(t.every((x) => x.includes("請 1 天假"))).toBe(true);
  expect(t.some((x) => x.includes("12/31"))).toBe(true);
  // 不用請假的連休另外列、標明不用請假，不排在上面的清單裡
  const free = page.getByTestId("lp-plan-free");
  await expect(free).toHaveCount(1);
  await expect(free.first()).toContainText("不用請假");
  await expect(free.first()).toContainText("12/25");
  await expect(page.getByRole("heading", { name: "不用請假的連休" })).toBeVisible();
  // 不請：只有不用請假的連休、不另外再列一次
  await page.goto("/tools/leave-planner?y=2026&n=0");
  await expect(plans(page)).toHaveCount(1, { timeout: 15_000 });
  await expect(page.getByTestId("lp-plan-free")).toHaveCount(0);
});

test("中文：FAQPage JSON-LD、canonical、hreflang、2027 沒有補班的說明", async ({ page }) => {
  await page.goto("/tools/leave-planner");
  const ld = await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.map((e) => e.textContent ?? ""));
  expect(ld.some((t) => t.includes('"FAQPage"') && t.includes("2027 年有補班嗎"))).toBe(true);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/leave-planner$/);
  await expect(page.locator('link[rel="alternate"][hreflang="en"]')).toHaveAttribute("href", /\/en\/tools\/leave-planner$/);
  await expect(page.getByText("2026、2027 年都沒有補班日").first()).toBeAttached();
});

test("English: lang=en, best stretch in the first screen, rating names, no Han characters", async ({ page }) => {
  await page.goto("/en/tools/leave-planner");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Leave Planner");
  await expect(summary(page)).toContainText("The longest is 12 days off (Jan 30 (Sat) → Feb 10 (Wed)) using 3 leave days.");
  await expect(summary(page)).toBeInViewport();
  await chooseUntil(page, "None", "The longest is 7 days off");
  const t = await plans(page).allInnerTexts();
  expect(t.some((x) => x.includes("Lunar New Year") && x.includes("Go"))).toBe(true);
  expect(t.some((x) => x.includes("Labor Day") && x.includes("Avoid"))).toBe(true);
  await page.goto("/en/tools/leave-planner?y=2027&n=0");
  await expect(plans(page).first()).toBeVisible();
  const nat = plans(page).filter({ hasText: "National Day" });
  await expect(async () => {
    await nat.click();
    await expect(nat).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(nat).toContainText("So-so");
  await page.getByTestId("lp-detail").getByRole("button", { name: /2027 Oct 10 \(Sun\)/ }).click();
  await expect(page.getByTestId("lp-dayinfo")).toContainText("Japan: Regular long weekend");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/tools\/leave-planner$/);
  await expect(page.locator('link[rel="alternate"][hreflang="zh-Hant"]')).toHaveAttribute("href", /\/tools\/leave-planner$/);
  const text = await page.locator("main").innerText();
  expect(text).not.toMatch(/\p{Script=Han}/u);
  expect(text).not.toMatch(/[぀-ヿ]/);
  // 日曆格的 aria-label 也是英文（螢幕閱讀器會念）
  const labels = await page.locator("main button[aria-label]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-label") ?? ""));
  expect(labels.length).toBeGreaterThan(5);
  for (const l of labels) expect(l).not.toMatch(/\p{Script=Han}/u);
});

test("English: FAQPage JSON-LD is in English", async ({ page }) => {
  await page.goto("/en/tools/leave-planner");
  const ld = await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.map((e) => e.textContent ?? ""));
  const faq = ld.find((x) => x.includes('"FAQPage"')) ?? "";
  expect(faq).toContain("Are there make-up workdays in 2027?");
  expect(faq).not.toMatch(/\p{Script=Han}/u);
});

for (const path of ["/tools/leave-planner?y=2027&n=3", "/tools/leave-planner?y=2026&n=4", "/en/tools/leave-planner?y=2027&n=5"]) {
  test(`手機 390：${path} 不溢出、按鈕夠大、axe 淺色＋深色沒有違規`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((th) => localStorage.setItem("theme", th), theme);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(plans(page).first()).toBeVisible();
      // 點一個方案、一個日期，axe 掃的是展開後的狀態
      await plans(page).first().click();
      await page.getByTestId("lp-detail").getByRole("button").first().click();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${path} ${theme}`).toBeLessThanOrEqual(0);
      for (const b of await page.getByRole("button", { name: /^(不請|None|\d+ days?|\d+ 天|2027|2026)/ }).all()) {
        const box = await b.boundingBox();
        expect(box?.height ?? 0, `${path} chip`).toBeGreaterThanOrEqual(44);
      }
      const day = await page.getByTestId("lp-detail").getByRole("button").first().boundingBox();
      expect(day?.height ?? 0).toBeGreaterThanOrEqual(44);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), `${path} ${theme}`).toEqual([]);
    }
  });
}

test("桌機 1280：axe 淺色＋深色沒有違規", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const theme of ["light", "dark"] as const) {
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
    await page.addInitScript((th) => localStorage.setItem("theme", th), theme);
    await page.goto("/tools/leave-planner");
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(plans(page).first()).toBeVisible();
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.length}`), theme).toEqual([]);
  }
});

// 2026-12-13：帶網址參數載入時，水合那一刻答案句換成新答案，年份／天數按鈕的「亮底」不能還停在預設（2027／3 天）。
// 原因是 chip 的 transition-colors：aria-pressed 同一刻就對了，但底色從舊的漸變過來要幾百毫秒（慢機更久）。
// 所以不只看 aria-pressed，也看算出來的底色：答案句變成新答案的「同一個瞬間」，被按下的兩顆按鈕底色就要是實心強調色。
for (const c of [
  { path: "/tools/leave-planner?y=2026&n=1", summary: "請 1 天假", year: "2026 剩餘", leave: "1 天", off: ["2027", "3 天"] },
  { path: "/en/tools/leave-planner?y=2026&n=1", summary: "using 1 leave day.", year: "2026 (rest of year)", leave: "1 day", off: ["2027", "3 days"] },
]) {
  test(`${c.path}：水合那一刻答案句與按鈕亮底一致`, async ({ page }) => {
    await page.goto(c.path);
    // 答案句一換成新答案，同一個 rAF 裡就量按鈕：被按下的要是實心強調色、沒按的不能是
    const probe = (names: { on: string[]; off: string[] }) =>
      page.waitForFunction(
        ({ text, names }) => {
          const s = document.querySelector('[data-testid="lp-summary"]');
          if (!s?.textContent?.includes(text)) return false;
          const bg = (n: string, exact: boolean) => {
            const b = [...document.querySelectorAll("button[aria-pressed]")].find((x) => (exact ? x.textContent?.trim() === n : false));
            return b ? { pressed: b.getAttribute("aria-pressed"), bg: getComputedStyle(b).backgroundColor } : null;
          };
          return { on: names.on.map((n) => bg(n, true)), off: names.off.map((n) => bg(n, true)) };
        },
        { text: c.summary, names },
        { polling: "raf", timeout: 20_000 },
      );
    const solid = /^rgb\(\d+, \d+, \d+\)$/;
    const check = async () => {
      const r = (await (await probe({ on: [c.year, c.leave], off: c.off })).jsonValue()) as {
        on: ({ pressed: string; bg: string } | null)[];
        off: ({ pressed: string; bg: string } | null)[];
      };
      for (const x of r.on) {
        expect(x?.pressed).toBe("true");
        expect(x?.bg).toMatch(solid);
      }
      for (const x of r.off) {
        expect(x?.pressed).toBe("false");
        expect(x?.bg).not.toMatch(solid);
      }
    };
    await check(); // 立即
    await page.waitForTimeout(1500);
    await check(); // 穩定後
    await expect(page.getByRole("button", { name: c.year, exact: true })).toHaveAttribute("aria-pressed", "true");
  });
}

test("手機 390px：點方案卡後，詳細自動捲進視野", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/tools/leave-planner?y=2027&n=3");
  await expect(summary(page)).toContainText("12 天");
  const last = plans(page).last();
  await last.scrollIntoViewIfNeeded();
  await expect(async () => {
    await last.click();
    await expect(last).toHaveAttribute("aria-pressed", "true", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(async () => {
    const top = await page.locator("#lp-detail").evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    expect(top).toBeLessThan(500);
  }).toPass({ timeout: 5_000 });
});
