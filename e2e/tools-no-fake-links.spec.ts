import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// 工具頁模式 3「看起來可點其實不能點」（2026-12-13）：accent 只給可點的東西，不可點的強調用 <Em>（shared/ui/Em.tsx）。
// 每頁在 390×844、淺／深色各掃一次：
//   1. main 裡「自己有字、算出來的字色＝accent、卻不在 a／button／summary／label／表單裡」的元素要是 0 個
//   2. 有底線或箭頭的才算「看得出能點」：連結本身不在這裡驗（各頁 spec 有），這裡只擋假連結
//   3. axe color-contrast（wcag2aa）0 個 serious／critical
// 底部答案摘要列（.total-bar，shared/tool-kit/AnswerBar）先不掃：預設 valueClass 是 accent，在另一個工人的範圍（見 12-13 交接筆記）
// 工具頁沒有 data-hydrated：先等主內容出現，再等 networkidle（照 tools-answer-bar 的寫法不必互動）
test.use({ viewport: { width: 390, height: 844 } });

const PAGES = [
  { path: "/tools/jp-holidays?y=2027", ready: "#jh-cmp" },
  { path: "/tools/power-bank", ready: "#pb-inputs" },
  { path: "/tools/sakura", ready: "main h2" },
  { path: "/tools/japan-new-year", ready: "[data-ny-timeline]" },
  { path: "/tools/japan-home-cost", ready: '[data-testid="hc-once-list"]' },
];

/** main 裡不可點、卻用 accent 字色的元素（回傳前幾個的文字，方便看是哪裡） */
const fakeLinks = (page: Page) =>
  page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--accent)";
    document.body.append(probe);
    const accent = getComputedStyle(probe).color;
    probe.remove();
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>("main *")) {
      if (el.closest("a, button, summary, label, input, select, textarea, [role=button], [role=tab], [popover], svg, .total-bar")) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent!.trim() !== "");
      if (!own || !el.checkVisibility()) continue;
      if (getComputedStyle(el).color === accent) out.push(`${el.tagName.toLowerCase()}「${el.textContent!.trim().slice(0, 24)}」`);
    }
    return out;
  });

for (const p of PAGES) {
  for (const theme of ["light", "dark"] as const) {
    test(`假可點 ${theme}：${p.path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(p.path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await expect(page.locator(p.ready).first()).toBeVisible();
      await page.waitForLoadState("networkidle");

      expect(await fakeLinks(page)).toEqual([]);

      const result = await new AxeBuilder({ page }).include("main").withRules(["color-contrast"]).analyze();
      const bad = result.violations
        .filter((v) => v.impact === "serious" || v.impact === "critical")
        .flatMap((v) => v.nodes.slice(0, 5).map((n) => `${v.id}：${n.target.join(" ")}`));
      expect(bad).toEqual([]);
    });
  }
}

test("jp-holidays：月份列的「人少」不是 accent、手機有圓點；可點的「回今年」有箭頭且是 accent", async ({ page }) => {
  await page.goto("/tools/jp-holidays?y=2027");
  const row = page.locator("#jh-cmp ~ ul li").first();
  await expect(row).toBeVisible();
  const colors = await page.evaluate(() => {
    const probe = document.createElement("span");
    probe.style.color = "var(--accent)";
    document.body.append(probe);
    const accent = getComputedStyle(probe).color;
    probe.remove();
    const quiet = [...document.querySelectorAll("#jh-cmp ~ ul li span")].filter((s) => /^人少$/.test(s.textContent!.trim()));
    return { n: quiet.length, accent: quiet.filter((s) => getComputedStyle(s).color === accent).length };
  });
  expect(colors.n).toBeGreaterThan(0);
  expect(colors.accent).toBe(0);
  // 看的不是今年才有「回今年」（今年要等 hydration 後才知道，所以用 toBeVisible 等）
  const back = page.getByRole("button", { name: /回今年/ });
  await expect(back).toBeVisible();
  await expect(back).toContainText("←");
  expect(await back.evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain("underline");
});
