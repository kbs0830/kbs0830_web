import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ZH_ONLY_CHARS } from "../src/shared/i18n/zh-only-chars";
// 工具頁沒有 data-hydrated（只有首頁有），不能用 gotoReady：用 page.goto，互動用 toPass 等 hydration（照 power-bank.spec 的寫法）

// 日文版の台湾交通（2026-12-09）：/ja/tools/thsr（台湾新幹線の料金・乗り方）、/ja/tools/tra（台鉄の乗り方・悠遊カード）。
// 中英文版（待避・交会ツール）とは別内容だが、hreflang は中・英・日で互いに指す。運賃の数字は features/thsr/lib/fares.test.ts で公式の早割表と照合済み。
const abs = (p: string) => `https://kbs0830.com${p}`;
const attr = (html: string, re: RegExp) => html.match(re)?.[1];
const hreflang = (html: string, lang: string) => attr(html, new RegExp(`<link rel="alternate" hrefLang="${lang}" href="([^"]+)"`, "i"));
const get = async (page: Page, path: string) => {
  const res = await page.request.get(path);
  expect(res.status(), path).toBe(200);
  return res.text();
};

for (const t of ["thsr", "tra"]) {
  test(`/ja/tools/${t}：lang、canonical、hreflang 中・英・日互指、x-default は英語版`, async ({ page }) => {
    const [ja, zh, en] = await Promise.all([get(page, `/ja/tools/${t}`), get(page, `/tools/${t}`), get(page, `/en/tools/${t}`)]);
    expect(attr(ja, /<html[^>]*\blang="([^"]+)"/)).toBe("ja");
    expect(attr(ja, /<link rel="canonical" href="([^"]+)"/)).toBe(abs(`/ja/tools/${t}`));
    // 中英文頁的 canonical 沒變
    expect(attr(zh, /<link rel="canonical" href="([^"]+)"/)).toBe(abs(`/tools/${t}`));
    expect(attr(en, /<link rel="canonical" href="([^"]+)"/)).toBe(abs(`/en/tools/${t}`));
    for (const html of [ja, zh, en]) {
      expect(hreflang(html, "zh-Hant")).toBe(abs(`/tools/${t}`));
      expect(hreflang(html, "en")).toBe(abs(`/en/tools/${t}`));
      expect(hreflang(html, "ja")).toBe(abs(`/ja/tools/${t}`));
      expect(hreflang(html, "x-default")).toBe(abs(`/en/tools/${t}`));
    }
    const title = attr(ja, /<title>([^<]+)<\/title>/)!;
    expect(title).toMatch(/[぀-ヿ]/);
    expect(title).not.toMatch(ZH_ONLY_CHARS);
    // 日本語版専用の FAQ は中文・英語のページに出ない
    expect(zh).not.toContain("悠遊カード");
    expect(en).not.toContain("悠遊カード");
  });

  test(`/ja/tools/${t}：見える文字に繁体字専用の字・本名がない`, async ({ page }) => {
    await page.goto(`/ja/tools/${t}`);
    const bad = await page.evaluate((pattern) => {
      const re = new RegExp(pattern, "u");
      const out: string[] = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement;
        if (!el || el.closest("script, style, [lang='zh-Hant'], [hidden], dialog:not([open])")) continue;
        if (!el.checkVisibility()) continue;
        const text = n.nodeValue ?? "";
        if (re.test(text) || text.includes("李秉威")) out.push(text.trim().slice(0, 40));
      }
      return out;
    }, ZH_ONLY_CHARS.source);
    expect(bad).toEqual([]);
  });
}

test("台湾新幹線：初期値は台北→台中、駅を変えると運賃と早割が変わる、入れ替えボタン", async ({ page }) => {
  await page.goto("/ja/tools/thsr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("台湾新幹線の料金・乗り方");
  const box = page.locator("#fare-calc-title").locator("..");
  await expect(box).toContainText("台北 → 台中（大人・片道）");
  await expect(box).toContainText("700元");
  await expect(async () => {
    await page.getByRole("combobox", { name: "降りる駅" }).selectOption({ label: "左営（高雄）" });
    await expect(box).toContainText("台北 → 左営", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(box).toContainText("1,490元");
  await expect(box).toContainText("1,445元");
  await expect(box).toContainText("2,440元");
  await expect(box).toContainText("965元"); // 早割 35%引き（公式の早割表と同じ）
  await page.getByRole("button", { name: "乗る駅と降りる駅を入れ替える" }).click();
  await expect(box).toContainText("左営 → 台北");
  // 運賃表（サーバー側で出る）
  await expect(page.locator("section[aria-labelledby='thsr-table'] tbody tr")).toHaveCount(11);
});

test("台鉄：初期値は自強号（乗れる）、プユマ号は乗れない", async ({ page }) => {
  await page.goto("/ja/tools/tra");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("台鉄（台湾鉄道）の乗り方");
  const ans = page.locator("#card-check-title").locator("..").locator("[aria-live='polite']");
  await expect(ans).toContainText("乗れる");
  await expect(ans).toContainText("50km");
  await expect(async () => {
    await page.getByRole("button", { name: "普悠瑪（プユマ）号" }).click();
    await expect(ans).toContainText("乗れない", { timeout: 1000 });
  }).toPass({ timeout: 15_000 });
  await expect(ans).toContainText("50%");
  await expect(page.getByRole("button", { name: "普悠瑪（プユマ）号" })).toHaveAttribute("aria-pressed", "true");
});

test.describe("320px", () => {
  test.use({ viewport: { width: 320, height: 700 } });
  for (const path of ["/ja/tools/thsr", "/ja/tools/tra"]) {
    test(`${path}：320px で横にはみ出さない`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      const [scrollWidth, clientWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(scrollWidth, path).toBeLessThanOrEqual(clientWidth);
    });
  }
});

for (const path of ["/ja/tools/thsr", "/ja/tools/tra"]) {
  for (const theme of ["light", "dark"] as const) {
    test(`a11y ${theme}：${path}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForLoadState("networkidle");
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("canvas").analyze();
      const problems = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}（${v.impact}）× ${v.nodes.length}：${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(problems).toEqual([]);
    });
  }
}
