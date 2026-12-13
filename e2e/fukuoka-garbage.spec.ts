import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// 福岡垃圾怎麼丟（2026-12-12）：/tools/fukuoka-garbage。純靜態內容；看四張卡、粗大ごみ步驟、查品項導向、2027-02 預告、
// 官方連結、頁尾收合、手機 390 不溢出、axe（淺色、深色）。
const OFFICIAL = /^https:\/\/www\.city\.fukuoka\.lg\.jp\//;

test("四個分類：頻率、時間、袋子、官方連結", async ({ page }) => {
  await page.goto("/tools/fukuoka-garbage");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "福岡垃圾怎麼丟",
  );
  const burn = page.getByTestId("fg-card-burn");
  await expect(burn).toContainText("每週 2 次");
  await expect(burn).toContainText("日落後");
  await expect(page.getByTestId("fg-card-nonburn")).toContainText("每月 1 次");
  await expect(page.getByTestId("fg-card-bottle")).toContainText("22 日圓");
  await expect(page.getByTestId("fg-cards").locator("> li")).toHaveCount(4);
  await expect(page.getByTestId("fg-card-bulky")).toContainText("粗大ごみ");
  for (const a of await page.getByTestId("fg-cards").getByRole("link").all())
    await expect(a).toHaveAttribute("href", OFFICIAL);
});

test("粗大ごみ要預約：四個步驟，電話與官方連結", async ({ page }) => {
  await page.goto("/tools/fukuoka-garbage");
  const bulky = page.getByTestId("fg-bulky");
  await expect(
    bulky.getByRole("listitem").filter({ hasText: "092-731-1153" }),
  ).toHaveCount(1);
  await expect(bulky.locator("ol > li")).toHaveCount(4);
  await expect(bulky.getByRole("link")).toHaveAttribute(
    "href",
    /sodaigomi\.html$/,
  );
});

test("第一屏：今晚怎麼丟＋七個區的官方收集日連結", async ({ page }) => {
  await page.goto("/tools/fukuoka-garbage");
  await expect(page.getByTestId("fg-now")).toContainText("日落後");
  const links = page.getByTestId("fg-wards").getByRole("link");
  await expect(links).toHaveCount(7);
  for (const a of await links.all())
    await expect(a).toHaveAttribute(
      "href",
      /^https:\/\/www\.city\.fukuoka\.lg\.jp\/kankyo\/kateigomi\/life\//,
    );
});

test("選區後重新整理：首屏仍顯示你的區與官方連結，可清除", async ({ page }) => {
  await page.goto("/tools/fukuoka-garbage");
  await expect(page.getByTestId("fg-my-ward")).toHaveCount(0);
  const hakata = page
    .getByTestId("fg-wards")
    .getByRole("link", { name: "博多區" });
  await hakata.evaluate((a) =>
    a.addEventListener("click", (e) => e.preventDefault()),
  );
  await hakata.click();
  await page.reload();
  const mine = page.getByTestId("fg-my-ward");
  await expect(mine).toContainText("博多區");
  await expect(mine.getByRole("link")).toHaveAttribute(
    "href",
    /007hakata\.html$/,
  );
  await expect(mine).toContainText("以官方查詢為準");
  expect((await mine.boundingBox())!.y).toBeLessThan(844);
  await mine.getByRole("button", { name: /清除/ }).click();
  await expect(page.getByTestId("fg-my-ward")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("fg-my-ward")).toHaveCount(0);
});

test("換一區：選了博多再換成東區，重新整理後是東區", async ({ page }) => {
  await page.goto("/tools/fukuoka-garbage");
  const wards = page.getByTestId("fg-wards");
  const prevent = (a: Element) =>
    a.addEventListener("click", (e) => e.preventDefault());
  const hakata = wards.getByRole("link", { name: "博多區" });
  await hakata.evaluate(prevent);
  await hakata.click();
  const mine = page.getByTestId("fg-my-ward");
  await expect(mine).toContainText("博多區");
  await expect(wards.getByRole("link")).toHaveCount(1); // 只剩「你的區」那條官方連結，七區清單收起
  await page.getByTestId("fg-change-ward").click();
  await expect(wards.getByRole("link")).toHaveCount(8);
  const east = wards.getByRole("link", { name: "東區", exact: true });
  await east.evaluate(prevent);
  await east.click();
  await expect(mine).toContainText("東區");
  await expect(mine).not.toContainText("博多區");
  await page.reload();
  await expect(page.getByTestId("fg-my-ward")).toContainText("東區");
});

test("2027 年 2 月預告、查品項導向官方（不做品項查詢）", async ({ page }) => {
  await page.goto("/tools/fukuoka-garbage");
  await expect(page.getByTestId("fg-notice")).toContainText("2027/01/31");
  await expect(page.getByTestId("fg-notice")).toContainText("プラスチック");
  const find = page.getByTestId("fg-find");
  await expect(find.getByRole("link")).toHaveCount(2);
  await expect(find.getByRole("link").nth(0)).toHaveAttribute(
    "href",
    /gomi-download\.html$/,
  );
  await expect(find.getByRole("link").nth(1)).toHaveAttribute(
    "href",
    /aigomi_pp\.html$/,
  );
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

test("頁尾：問答與說明預設收合", async ({ page }) => {
  await page.goto("/tools/fukuoka-garbage");
  await expect(page.locator("details.group\\/faq[open]")).toHaveCount(0);
  await expect(page.locator("details[data-tool-footer][open]")).toHaveCount(0);
});

test("手機 390：不溢出、連結夠大、axe 沒有違規（淺色、深色）", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const dark of [false, true]) {
    await page.emulateMedia({ colorScheme: dark ? "dark" : "light" });
    await page.goto("/tools/fukuoka-garbage");
    if (dark)
      await page.evaluate(() =>
        document.documentElement.setAttribute("data-theme", "dark"),
      );
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
    for (const a of await page.getByTestId("fg-find").getByRole("link").all()) {
      const box = await a.boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(43);
    }
    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      axe.violations.map((v) => `${v.id}: ${v.nodes.length}`),
      `dark=${dark}`,
    ).toEqual([]);
  }
});
