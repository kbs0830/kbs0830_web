import { expect, test, type Page } from "@playwright/test";

// 日本租屋初期費用（中英日）、羅馬字轉換（中英）、排程工作 XML 解讀（中英）（2026-12-02）。
// 驗：頁面能用、預設值算得出來、仲介手数料超過法定上限會標紅、英文頁沒有漏中文、hreflang 互指、手機 390px 不溢出、按鈕 ≥44px。
const abs = (p: string) => `https://kbs0830.com${p}`;
const attr = (html: string, re: RegExp) => html.match(re)?.[1];
const hreflang = (html: string, lang: string) => attr(html, new RegExp(`<link rel="alternate" hrefLang="${lang}" href="([^"]+)"`, "i"));

async function leftovers(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden], dialog:not([open])")) continue;
      if (!el.checkVisibility() && !el.closest(".sr-only")) continue;
      if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
    }
    for (const el of document.body.querySelectorAll("[aria-label], [placeholder], [title]")) {
      if (el.closest("[lang='ja'], [lang='zh-Hant']")) continue;
      for (const a of ["aria-label", "placeholder", "title"]) {
        const v = el.getAttribute(a);
        if (v && /\p{Script=Han}/u.test(v)) out.push(`[${a}] ${v.slice(0, 40)}`);
      }
    }
    return out;
  });
}

const PAIRS: [string, string, string | null][] = [
  ["/tools/rent-cost", "/en/tools/rent-cost", "/ja/tools/rent-cost"],
];

for (const [zh, en, ja] of PAIRS) {
  test(`${zh}：canonical、hreflang 互指（中・英${ja ? "・日" : ""}）`, async ({ page }) => {
    const get = async (p: string) => (await page.request.get(p)).text();
    const pages: [string, string][] = [[zh, "zh-Hant"], [en, "en"], ...(ja ? ([[ja, "ja"]] as [string, string][]) : [])];
    for (const [path] of pages) {
      const html = await get(path);
      expect(attr(html, /<link rel="canonical" href="([^"]+)"/), path).toBe(abs(path));
      expect(hreflang(html, "zh-Hant"), path).toBe(abs(zh));
      expect(hreflang(html, "en"), path).toBe(abs(en));
      if (ja) expect(hreflang(html, "ja"), path).toBe(abs(ja));
      expect(html, path).toContain('"@type":"FAQPage"');
    }
  });
  test(`${en}：看得到的文字沒有漏翻的中文`, async ({ page }) => {
    await page.goto(en);
    await page.waitForLoadState("networkidle");
    expect(await leftovers(page)).toEqual([]);
  });
}

test("sitemap 有兩個工具（中英），日文只有租屋（排程 XML 2026-12-02 併進 /tools/csp 的分頁）", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  expect(xml).toContain("https://kbs0830.com/tools/rent-cost");
  expect(xml).toContain("https://kbs0830.com/en/tools/rent-cost");
  // 羅馬字併進 /tools/kanji-jp 的分頁、元號併進 /tools/area：舊網址轉址，不在 sitemap
  expect(xml).not.toContain("kbs0830.com/tools/romaji");
  expect(xml).not.toContain("kbs0830.com/tools/era");
  expect(xml).not.toContain("kbs0830.com/tools/contrast");
  expect(xml).toContain("https://kbs0830.com/ja/tools/rent-cost");
  expect(xml).not.toContain("/ja/tools/romaji");
});

test("租屋：預設值合計 ¥347,000，仲介 2 個月會標出超過上限", async ({ page }) => {
  await page.goto("/tools/rent-cost");
  await expect(page.getByText("¥347,000", { exact: true }).first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/在一方上限 0.55 個月以內|超過 0.5 個月/)).toBeVisible();
  await page.goto("/tools/rent-cost?agent=2");
  await expect(page.getByText(/已經超過雙方合計的法定上限/)).toBeVisible();
  await page.goto("/ja/tools/rent-cost?agent=0.5");
  await expect(page.getByText(/一方の上限0.55か月分以内/)).toBeVisible();
  await page.goto("/en/tools/rent-cost?agent=0.8");
  await expect(page.getByText(/prior consent/).first()).toBeVisible();
});

test("羅馬字：やまだ たろう → YAMADA TARO；漢字會請你輸入讀音", async ({ page }) => {
  await page.goto("/tools/kanji-jp#romaji");
  await expect(page.getByText("YAMADA TARO", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText("Yamada Tarō", { exact: true })).toBeVisible();
  const box = page.getByRole("textbox");
  await expect(async () => {
    await box.fill("山田");
    await expect(page.getByText(/漢字沒有辦法直接轉/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(async () => {
    await box.fill("なんば");
    await expect(page.getByText("NAMBA", { exact: true })).toBeVisible({ timeout: 1000 });
  }).toPass();
});

test("排程 XML：貼上範例標出 72 小時、英文版也有英文解讀", async ({ page }) => {
  await page.goto("/tools/task-xml");
  await expect(async () => {
    await page.getByRole("button", { name: "貼上範例" }).click();
    await expect(page.getByText(/PT72H（72 小時）/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  await page.goto("/en/tools/task-xml");
  await expect(async () => {
    await page.getByRole("button", { name: "Try a sample" }).click();
    await expect(page.getByText(/ExecutionTimeLimit is PT72H/)).toBeVisible({ timeout: 1000 });
  }).toPass();
  expect(await leftovers(page)).toEqual([]);
});

test.describe("手機 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const path of ["/tools/rent-cost", "/en/tools/rent-cost", "/ja/tools/rent-cost", "/tools/kanji-jp#romaji"]) {
    test(`${path}：不橫向捲動、輸入欄 ≥16px、按鈕 ≥44px`, async ({ page }) => {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      const small = await page.evaluate(() => {
        const out: string[] = [];
        for (const el of document.querySelectorAll("main input, main textarea, main select")) {
          if (parseFloat(getComputedStyle(el).fontSize) < 16) out.push(`${el.tagName} font ${getComputedStyle(el).fontSize}`);
          if (el.getBoundingClientRect().height < 44) out.push(`${el.tagName} height ${el.getBoundingClientRect().height}`);
        }
        for (const el of document.querySelectorAll("main button")) if (el.getBoundingClientRect().height < 44) out.push(`button ${el.textContent?.slice(0, 12)} ${el.getBoundingClientRect().height}`);
        return out;
      });
      expect(small).toEqual([]);
    });
  }
});
