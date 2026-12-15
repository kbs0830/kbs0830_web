import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

// 日本城市天氣頁的英文版＋日出日落（2026-12-02，流量研究 #19）：9 城各 1＋12 頁＝117 頁英文頁。
//   - <html lang="en">、canonical 指自己、hreflang 中・英・日三向互指、x-default 指英文
//   - 英文頁看得到的文字沒有漢字（標了 lang="ja" 的不算）；標題照英文搜尋寫法「Sapporo weather in December: average temps & what to wear」
//   - 日出日落一排三格（圖示＋時間），390px 一行排得下、不橫向溢出；中日英三種語言都有
//   - sitemap 有英文網址（每城 13 頁）；月份不合法回 404
const CITIES = [
  { slug: "fukuoka-weather", en: "Fukuoka", zh: "福岡" },
  { slug: "osaka-weather", en: "Osaka", zh: "大阪" },
  { slug: "tokyo-weather", en: "Tokyo", zh: "東京" },
  { slug: "sapporo-weather", en: "Sapporo", zh: "札幌" },
  { slug: "okinawa-weather", en: "Okinawa", zh: "沖繩" },
  { slug: "kyoto-weather", en: "Kyoto", zh: "京都" },
  { slug: "nagoya-weather", en: "Nagoya", zh: "名古屋" },
  { slug: "hiroshima-weather", en: "Hiroshima", zh: "廣島" },
  { slug: "sendai-weather", en: "Sendai", zh: "仙台" },
  { slug: "kumamoto-weather", en: "Kumamoto", zh: "熊本" },
  { slug: "kagoshima-weather", en: "Kagoshima", zh: "鹿兒島" },
  { slug: "hakodate-weather", en: "Hakodate", zh: "函館" },
  { slug: "kanazawa-weather", en: "Kanazawa", zh: "金澤" },
  { slug: "okayama-weather", en: "Okayama", zh: "岡山" },
  { slug: "yonago-weather", en: "Yonago", zh: "米子" },
  { slug: "miyazaki-weather", en: "Miyazaki", zh: "宮崎" },
  { slug: "saga-weather", en: "Saga", zh: "佐賀" },
  { slug: "takamatsu-weather", en: "Takamatsu", zh: "高松" },
  { slug: "matsuyama-weather", en: "Matsuyama", zh: "愛媛松山" },
  { slug: "niigata-weather", en: "Niigata", zh: "新潟" },
];

// 工具頁沒有 KeyboardShortcuts，不會有 data-hydrated（gotoReady 只給首頁類用）：直接 goto，要看的東西靠 expect 自動等
const gotoReady = async (page: Page, path: string) => {
  await page.goto(path);
  await expect(page.locator("main").first()).toBeVisible();
};

const attr = (html: string, re: RegExp) => html.match(re)?.[1];
const hreflang = (html: string, lang: string) => attr(html, new RegExp(`<link rel="alternate" hrefLang="${lang}" href="([^"]+)"`, "i"));
const abs = (p: string) => `https://kbs0830.com${p}`;

async function leftovers(page: Page) {
  return page.evaluate(() => {
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, [lang='ja'], [lang='zh-Hant'], [hidden], dialog:not([open])")) continue;
      if (!el.checkVisibility() && !el.closest(".sr-only")) continue;
      if (/\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
    }
    for (const el of document.body.querySelectorAll("[aria-label], [placeholder], [title]")) {
      if (el.closest("[lang='ja'], [lang='zh-Hant']")) continue;
      for (const a of ["aria-label", "placeholder", "title"]) {
        const v = el.getAttribute(a);
        if (v && /\p{Script=Han}|\p{Script=Hiragana}|\p{Script=Katakana}/u.test(v)) out.push(`[${a}] ${v.slice(0, 40)}`);
      }
    }
    return out;
  });
}

for (const c of CITIES) {
  for (const sub of ["", "/12"]) {
    const zh = `/tools/${c.slug}${sub}`;
    const en = `/en${zh}`;
    const ja = `/ja${zh}`;

    test(`${en}：html lang、canonical、hreflang 中・英・日三向互指、x-default 指英文`, async ({ page }) => {
      const [zhHtml, enHtml, jaHtml] = await Promise.all([zh, en, ja].map((u) => page.request.get(u).then((r) => r.text())));
      expect(attr(zhHtml, /<html[^>]*\blang="([^"]+)"/)).toBe("zh-Hant");
      expect(attr(enHtml, /<html[^>]*\blang="([^"]+)"/)).toBe("en");
      for (const [html, self] of [[zhHtml, zh], [enHtml, en], [jaHtml, ja]] as const) {
        expect(attr(html, /<link rel="canonical" href="([^"]+)"/), `${self} canonical`).toBe(abs(self));
        expect(hreflang(html, "zh-Hant"), `${self} zh-Hant`).toBe(abs(zh));
        expect(hreflang(html, "en"), `${self} en`).toBe(abs(en));
        expect(hreflang(html, "ja"), `${self} ja`).toBe(abs(ja));
        expect(hreflang(html, "x-default"), `${self} x-default`).toBe(abs(en));
      }
      expect(attr(enHtml, /<meta property="og:locale" content="([^"]+)"/)).toBe("en_US");
      const title = attr(enHtml, /<title>([^<]+)<\/title>/)!;
      expect(title).not.toMatch(/\p{Script=Han}|李秉威/u);
    });

    test(`${en}：看得到的文字沒有漢字、假名`, async ({ page }) => {
      await gotoReady(page, en);
      await page.waitForLoadState("networkidle"); // 串流進來的即時天氣段也要檢查
      expect(await leftovers(page)).toEqual([]);
    });
  }

  test(`${c.en}：英文月頁——標題照搜尋寫法、第一句是答案、有日出日落、氣象廳／Open-Meteo 出處、其他月份與其他城市連結`, async ({ page }) => {
    await gotoReady(page, `/en/tools/${c.slug}/12`);
    expect(await page.title()).toMatch(new RegExp(`^${c.en} weather in December: temperature & what to wear — `));
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${c.en} in December: weather & what to wear`);
    await expect(page.getByText(new RegExp(`${c.en} in December averages a low of -?[0-9.]+°C \\(-?[0-9]+°F\\) and a high of`))).toBeVisible();
    const sun = page.getByRole("region", { name: /Sunrise & sunset/ });
    await expect(sun.getByText("Sunrise", { exact: true })).toBeVisible();
    await expect(sun.getByText("Sunset", { exact: true })).toBeVisible();
    await expect(sun.getByText("Daylight", { exact: true })).toBeVisible();
    await expect(sun.getByText(/^\d{1,2}:\d{2} (am|pm)$/)).toHaveCount(2);
    await expect(sun.getByText(/^\d+h \d+m$/)).toHaveCount(1);
    await expect(page.getByRole("navigation", { name: "Other months" }).getByRole("link")).toHaveCount(13); // 其他 11 個月＋上一月、下一月
    // 其他 12 城＋「全日本這個月」（/en/tools/japan-month/12，2026-12-09 英文版日本幾月去上線後加的）
    const sameMonth = page.getByRole("navigation", { name: "Same month in other cities" });
    await expect(sameMonth.getByRole("link")).toHaveCount(20);
    await expect(sameMonth.locator('a[href="/en/tools/japan-month/12"]')).toHaveCount(1);
    // 氣象廳平年值的城市有氣象廳的出處連結；福岡、大阪、東京是 Open-Meteo 近 10 年平均（沒有外部連結，數字來源寫在說明文字裡）
    if (!["fukuoka-weather", "osaka-weather", "tokyo-weather"].includes(c.slug)) await expect(page.locator("main a[href^='https://www.data.jma.go.jp/']").first()).toBeAttached();
    else await expect(page.locator("main")).toContainText("Open-Meteo Historical Weather API");
    expect(await page.locator('script[type="application/ld+json"]').allInnerTexts()).toEqual(expect.arrayContaining([expect.stringContaining("FAQPage")]));
    for (const bad of ["0", "13", "03", "abc"]) expect((await page.request.get(`/en/tools/${c.slug}/${bad}`)).status()).toBe(404);
  });

  test(`${c.en}：英文城市頁——標題、12 顆月份按鈕、今天日出日落、其他城市`, async ({ page }) => {
    await gotoReady(page, `/en/tools/${c.slug}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${c.en} weather now: temperature & what to wear`);
    await expect(page.getByRole("navigation", { name: `${c.en} weather by month` }).getByRole("link")).toHaveCount(12);
    await expect(page.getByRole("heading", { name: /^Sunrise & sunset today/i })).toBeVisible();
    await expect(page.getByRole("heading", { name: `Best time to visit ${c.en}` })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Weather in other Japanese cities" }).getByRole("link")).toHaveCount(19);
    await expect(page.getByRole("link", { name: "All tools" }).first()).toHaveAttribute("href", "/en/tools");
  });
}

test("sitemap：每城 13 個英文網址，且有 hreflang", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const c of CITIES) {
    expect((xml.match(new RegExp(`<loc>https://kbs0830.com/en/tools/${c.slug}(/[0-9]+)?</loc>`, "g")) ?? []).length, c.slug).toBe(13);
  }
  expect(xml).toContain('hreflang="en" href="https://kbs0830.com/en/tools/sapporo-weather/12"');
});

test("日出日落：中文、日文頁也有（札幌 12 月下午 4 點天就黑）；數字跟日出日落排的一樣", async ({ page }) => {
  await gotoReady(page, "/tools/sapporo-weather/12");
  const zh = page.getByRole("region", { name: /日出日落/ });
  await expect(zh.getByText("日出", { exact: true })).toBeVisible();
  await expect(zh.getByText("日落", { exact: true })).toBeVisible();
  await expect(zh.getByText("06:59", { exact: true })).toBeVisible(); // 國立天文台 2026-12-15 札幌：日出 6:59、日落 16:00
  await expect(zh.getByText("16:00", { exact: true })).toBeVisible();
  await expect(page.locator('section[aria-labelledby="month-sun"]').getByText(/下午 4 點多天就開始暗了/)).toBeVisible();
  await gotoReady(page, "/ja/tools/sapporo-weather/12");
  const ja = page.getByRole("region", { name: /日の出・日の入り/ });
  await expect(ja.getByText("日の入り", { exact: true })).toBeVisible();
  await expect(page.locator('section[aria-labelledby="month-sun"]').getByText(/午後4時台には暗くなり始める/)).toBeVisible();
  await gotoReady(page, "/en/tools/sapporo-weather/12");
  await expect(page.locator('section[aria-labelledby="month-sun"]').getByText(/getting dark by 4 pm/)).toBeVisible();
  await expect(page.locator('section[aria-labelledby="month-sun"]').getByText("6:59 am", { exact: true })).toBeVisible();
  await expect(page.locator('section[aria-labelledby="month-sun"]').getByText("4:00 pm", { exact: true })).toBeVisible();
});

test.describe("手機 390px", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("月頁：日出日落一排三格排在同一列、不溢出；英文月份按鈕每顆 ≥ 44px", async ({ page }) => {
    for (const path of ["/en/tools/sapporo-weather/12", "/tools/sapporo-weather/12", "/ja/tools/okinawa-weather/6"]) {
      await gotoReady(page, path);
      const cells = page.locator('section[aria-labelledby="month-sun"] dl > div');
      await expect(cells).toHaveCount(3);
      const boxes = await cells.evaluateAll((els) => els.map((e) => e.getBoundingClientRect()));
      expect(new Set(boxes.map((b) => Math.round(b.top))).size, `${path} 三格同一列`).toBe(1);
      for (const b of boxes) expect(b.height, path).toBeLessThan(80);
      // 三格裡的文字不能被截斷或換行
      const wraps = await page.locator('section[aria-labelledby="month-sun"] dd').evaluateAll((els) => els.map((e) => e.scrollWidth > e.clientWidth || e.getBoundingClientRect().height > 30));
      expect(wraps, path).toEqual([false, false, false]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), path).toBe(true);
    }
    await gotoReady(page, "/en/tools/sapporo-weather/12");
    const links = page.getByRole("navigation", { name: "Other months" }).locator("ul a");
    await expect(links).toHaveCount(11);
    for (const h of await links.evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) expect(h).toBeGreaterThanOrEqual(44);
  });

  test("英文城市頁：第一屏（390×844）是「現在幾度」，日出日落在預報表後面、不佔第一屏", async ({ page }) => {
    await gotoReady(page, "/en/tools/sapporo-weather");
    const h = page.getByRole("heading", { name: /^Sunrise & sunset today/i });
    await expect(h).toBeVisible();
    const top = await h.evaluate((e) => e.getBoundingClientRect().top + window.scrollY);
    // 預報讀得到時在表格後面（> 一個螢幕高）；外部天氣 API 連不上（沙盒）時預報表不畫，至少要排在「現在幾度」那段後面
    const now = await page.getByText(/It is -?\d+(\.\d)?°C in Sapporo right now|The current weather is temporarily unavailable|How warm is Sapporo right now/).first().evaluate((e) => e.getBoundingClientRect().bottom + window.scrollY);
    expect(top).toBeGreaterThan(now);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});

test("axe：英文城市頁、月頁沒有 serious／critical（淺色、深色）", async ({ page }) => {
  for (const path of ["/en/tools/sapporo-weather", "/en/tools/okinawa-weather/6"]) {
    for (const theme of ["light", "dark"] as const) {
      await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
      await page.addInitScript((t) => localStorage.setItem("theme", t), theme);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
      await page.waitForLoadState("networkidle");
      const result = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("canvas").analyze();
      const problems = result.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}（${v.impact}）× ${v.nodes.length}：${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`);
      expect(problems, `${path} ${theme}`).toEqual([]);
    }
  }
});
