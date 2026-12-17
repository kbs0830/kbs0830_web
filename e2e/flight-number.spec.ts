import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// 班號查詢 /tools/flight-number（2026-12-10）：輸入 → 結果、查不到、看不懂、英文頁無漢字、手機不溢出、a11y、雷達隱私。
// 子頁沒有 data-hydrated，直接 goto。班表（public/air-schedule/tw-jp.json）會每週更新、機場看板與小港歷史是即時／本機資料：
// 測試只斷言「一定有」的東西（CI110 這班一直存在；今天有沒有排班、看板有沒有這班都是兩種狀態都正常的畫面）。

const hanLeft = (page: Page) =>
  page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden]")) continue;
      if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
    }
    return out;
  });

test("沒有輸入：輸入框、範例班號、標題與 canonical", async ({ page, request }) => {
  await page.goto("/tools/flight-number");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("班號查詢");
  await expect(page.getByRole("searchbox", { name: /班號/ })).toBeVisible();
  await expect(page.getByRole("link", { name: "CI110", exact: true })).toBeVisible();
  const html = await (await request.get("/tools/flight-number")).text();
  expect(html).toContain('<link rel="canonical" href="https://kbs0830.com/tools/flight-number"');
  const lds = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map((m) => JSON.parse(m[1])["@type"]);
  expect(lds).toEqual(expect.arrayContaining(["WebApplication", "BreadcrumbList", "FAQPage"]));
});

test("輸入班號（小寫、有空白）→ 結果：航空公司、兩個機場、起降時間、週幾飛", async ({ page }) => {
  await page.goto("/tools/flight-number");
  await page.getByRole("searchbox", { name: /班號/ }).fill("ci 110");
  await page.getByRole("searchbox", { name: /班號/ }).press("Enter");
  await expect(page).toHaveURL(/\?q=ci(\+|%20)110/);
  await expect(page.getByTestId("flight-result-code")).toHaveText("CI 110");
  const leg = page.getByTestId("flight-leg").first();
  await expect(leg).toContainText("TPE");
  await expect(leg).toContainText("FUK");
  await expect(leg).toContainText("中華航空");
  await expect(leg).toContainText("台灣時間");
  await expect(leg).toContainText("日本當地時間");
  await expect(leg).toContainText("週幾飛");
  await expect(leg.getByTestId("today-schedule")).toBeVisible();
  await expect(page.getByTestId("flight-today")).toBeVisible(); // 今天的即時狀態：有看板資料或清楚說沒有，兩種都要有這一塊
  // 輸入框留著剛輸入的字，改查另一班不用重打
  await expect(page.getByRole("searchbox", { name: /班號/ })).toHaveValue("ci 110");
});

test("網址 ?q= 直接帶班號：全形、雷達呼號、前導零都查得到同一班", async ({ page }) => {
  for (const q of ["ＣＩ１１０", "CAL110", "CI0110"]) {
    await page.goto(`/tools/flight-number?q=${encodeURIComponent(q)}`);
    await expect(page.getByTestId("flight-result-code")).toHaveText("CI 110");
  }
});

test("共掛班號查得到，並標出實際營運的班號", async ({ page }) => {
  await page.goto("/tools/flight-number?q=JL5126");
  await expect(page.getByTestId("flight-result-code")).toHaveText("JL 5126");
  await expect(page.getByTestId("flight-found")).toContainText("共掛班號");
  await expect(page.getByTestId("flight-found")).toContainText("CI110");
});

test("查不到：說明涵蓋範圍，列出同一家航空公司相近的班號，點下去可以查", async ({ page }) => {
  await page.goto("/tools/flight-number?q=CI9999");
  const box = page.getByTestId("flight-notfound");
  await expect(box).toContainText("找不到");
  await expect(box).toContainText("涵蓋");
  const first = box.getByRole("link").first();
  await expect(first).toBeVisible();
  const code = (await first.textContent())?.match(/CI\d+/)?.[0];
  expect(code).toBeTruthy();
  await first.click();
  await expect(page).toHaveURL(/\?q=CI\d+/);
  await expect(page.getByTestId("flight-result-code")).toBeVisible();
});

test("沒有這家航空公司：說明航空公司代碼可能打錯", async ({ page }) => {
  await page.goto("/tools/flight-number?q=ZY123");
  await expect(page.getByTestId("flight-notfound")).toContainText("ZY");
});

test("看不懂的輸入：給格式範例，不報錯", async ({ page }) => {
  const res = await page.goto("/tools/flight-number?q=%E9%AB%98%E9%9B%84");
  expect(res?.status()).toBe(200);
  await expect(page.getByTestId("flight-invalid")).toContainText("CI110");
});

test("同航線其他班號是連結，點了查那一班", async ({ page }) => {
  await page.goto("/tools/flight-number?q=CI110");
  const sib = page.getByTestId("flight-siblings").getByRole("link").first();
  await expect(sib).toBeVisible();
  const q = new URL((await sib.getAttribute("href")) ?? "", "http://x").searchParams.get("q") ?? "";
  const m = /^([A-Z0-9]{2})(\d{1,4})$/.exec(q);
  expect(m).not.toBeNull();
  await sib.click();
  await expect(page).toHaveURL(/\?q=/);
  await expect(page.getByTestId("flight-result-code")).toHaveText(`${m?.[1]} ${m?.[2]}`);
});

test("雷達隱私：結果頁不出現位置、涵蓋範圍、距離、時間到分鐘", async ({ page }) => {
  for (const q of ["CI103", "CI110", "IT241"]) {
    await page.goto(`/tools/flight-number?q=${q}`);
    const text = await page.locator("main").innerText();
    expect(text).not.toMatch(/涵蓋範圍|最遠|接收範圍|距離接收器|經度|緯度|latitude|longitude/i);
    // 雷達那一塊只有日期（M/D），不能有「收到的時間」
    const radar = page.getByTestId("flight-radar");
    if (await radar.count()) {
      const t = await radar.innerText();
      expect(t).toContain("高雄機場周圍");
      expect(t).not.toMatch(/\d{1,2}:\d{2}/);
    }
  }
});

test("英文版：沒有漢字、lang=en、查得到、hreflang 指回中文", async ({ page, request }) => {
  await page.goto("/en/tools/flight-number?q=CI110");
  expect(await page.locator("html").getAttribute("lang")).toBe("en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Flight Number Lookup");
  await expect(page.getByTestId("flight-result-code")).toHaveText("CI 110");
  await expect(page.getByTestId("flight-leg").first()).toContainText("Taipei (Taoyuan)");
  await expect(page.getByTestId("flight-leg").first()).toContainText("China Airlines");
  expect(await hanLeft(page)).toEqual([]);
  const html = await (await request.get("/tools/flight-number")).text();
  expect(html).toContain("/en/tools/flight-number");
});

test("英文版：查不到、看不懂、共掛班號也沒有漢字", async ({ page }) => {
  for (const q of ["CI9999", "ZY123", "JL5126", encodeURIComponent("高雄")]) {
    await page.goto(`/en/tools/flight-number?q=${q}`);
    await expect(page.locator("main")).toBeVisible();
    expect(await hanLeft(page), q).toEqual([]);
  }
});

test("手機 390px：沒有橫向溢出、可點的連結夠大", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/tools/flight-number", "/tools/flight-number?q=CI110", "/tools/flight-number?q=CI9999", "/en/tools/flight-number?q=IT241"]) {
    await page.goto(path);
    await expect(page.locator("main")).toBeVisible();
    await page.waitForLoadState("networkidle");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
    const small = await page.evaluate(() =>
      [...document.querySelectorAll("main ul a")].filter((a) => a.getBoundingClientRect().height > 0 && a.getBoundingClientRect().height < 40).length,
    );
    expect(small, path).toBe(0);
  }
});

// 選日期看當天班表（2026-12-17）：班表涵蓋期間每週會變，日期從輸入框的 min／max 讀，不寫死
test("選日期看當天班表：範圍內列出表定班次、明寫不是即時；範圍外說班表只到哪天；網址同步", async ({ page }) => {
  await page.goto("/tools/flight-number");
  const block = page.getByTestId("flight-by-date").first();
  await expect(block).toContainText("不是即時狀態");
  const date = page.locator('input[name="d"]').first();
  const min = await date.getAttribute("min");
  const max = await date.getAttribute("max");
  expect(min).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  await date.fill(min!);
  await block.getByRole("button", { name: "看班表" }).click();
  await expect(page).toHaveURL(new RegExp(`d=${min}`));
  await expect(page.getByTestId("by-date-headline").first()).toContainText(/表定 \d+ 班/);
  const times = await page.getByTestId("by-date-row").evaluateAll((rows) => rows.map((r) => r.querySelector("span")?.textContent ?? ""));
  expect(times.length).toBeGreaterThan(0);
  expect(times).toEqual([...times].sort());
  await page.getByTestId("by-date-row").first().getByRole("link").click();
  await expect(page.getByTestId("flight-result-code")).toBeVisible();
  // 超出範圍：網址直接帶
  await page.goto(`/tools/flight-number?d=2099-01-01&from=TPE&to=FUK`);
  await expect(page.getByTestId("by-date-out").first()).toContainText(/班表只到 \d+ 月 \d+ 日/);
  expect(max).toMatch(/^\d{4}/);
});

test("選日期看當天班表：英文頁沒有漢字、390px 不溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/en/tools/flight-number");
  const min = await page.locator('input[name="d"]').first().getAttribute("min");
  for (const path of [`/en/tools/flight-number?d=${min}&from=TPE&to=FUK`, `/en/tools/flight-number?d=${min}&from=TPE&to=`, `/tools/flight-number?d=${min}&from=TPE&to=`, "/en/tools/flight-number?d=2099-01-01"]) {
    await page.goto(path);
    await expect(page.getByTestId("by-date-result").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), path).toBeLessThanOrEqual(0);
    if (path.startsWith("/en/")) expect(await hanLeft(page), path).toEqual([]);
  }
});

for (const theme of ["light", "dark"] as const) {
  for (const path of ["/tools/flight-number?q=CI110", "/tools/flight-number?q=CI9999", "/en/tools/flight-number?q=IT241"]) {
    test(`a11y ${theme}：${path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForLoadState("networkidle");
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("canvas").analyze();
      const bad = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} × ${v.nodes.length}：${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(bad).toEqual([]);
    });
  }
}
