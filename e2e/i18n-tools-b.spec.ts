import { expect, test, type Page } from "@playwright/test";

// 小工具英文版 B 組（2026-12-02，待辦「英文版全部翻譯：工具頁 B 組」）：
// japan-tax、jp-holidays、jpy、kanji-jp、kaohsiung-accidents、metar、plug-check、taiwan-fukuoka（2026-12-02 小工具整併：squawk 併進 metar、tax-free 併進 japan-tax、yen-card 併進 jpy，舊網址轉址）。
// 跟 e2e/i18n.spec.ts 同樣的規則，另外放一支是為了不跟其他翻譯工人改同一份清單：
//   - <html lang> 由伺服器輸出、canonical 指自己、hreflang 兩邊互指、x-default 指英文
//   - 英文頁看得到的文字沒有漢字（標了 lang="ja"／"zh-Hant" 的不算：日文漢字工具的內容、地名路名）
//   - sitemap 有英文網址
const TOOLS = ["japan-tax", "jp-holidays", "jpy", "kanji-jp", "kaohsiung-accidents", "metar", "plug-check", "taiwan-fukuoka", "taiwan-customs"];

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
      if (/\p{Script=Han}/u.test(n.nodeValue ?? "")) out.push((n.nodeValue ?? "").trim().slice(0, 40));
    }
    // 沒有文字節點的地方：aria-label、placeholder、title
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

for (const slug of TOOLS) {
  const zh = `/tools/${slug}`;
  const en = `/en/tools/${slug}`;

  test(`${zh} ⇄ ${en}：html lang、canonical、hreflang 兩邊互指`, async ({ page }) => {
    const [zhHtml, enHtml] = await Promise.all([page.request.get(zh).then((r) => r.text()), page.request.get(en).then((r) => r.text())]);
    expect(attr(zhHtml, /<html[^>]*\blang="([^"]+)"/)).toBe("zh-Hant");
    expect(attr(enHtml, /<html[^>]*\blang="([^"]+)"/)).toBe("en");
    for (const [html, self] of [[zhHtml, zh], [enHtml, en]] as const) {
      expect(attr(html, /<link rel="canonical" href="([^"]+)"/), `${self} canonical`).toBe(abs(self));
      expect(hreflang(html, "zh-Hant"), `${self} hreflang zh-Hant`).toBe(abs(zh));
      expect(hreflang(html, "en"), `${self} hreflang en`).toBe(abs(en));
      expect(hreflang(html, "x-default"), `${self} x-default`).toBe(abs(en));
    }
  });

  test(`${en}：看得到的文字沒有漏翻的中文`, async ({ page }) => {
    await page.goto(en);
    await page.waitForLoadState("networkidle");
    expect(await leftovers(page)).toEqual([]);
  });
}

test("/en/tools/kanji-jp：開始測驗之後、翻開今日漢字之後，英文介面沒有漏出中文", async ({ page }) => {
  await page.goto("/en/tools/kanji-jp");
  await page.getByRole("tab", { name: /N5 daily card/i }).click();
  await page.getByRole("button", { name: /^Start 10 questions/ }).click();
  await expect(page.getByText(/^Question 1 \/ 10/)).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
  // 答一題、看答案
  await page.locator("ul button").filter({ hasText: /./ }).first().click();
  await expect(page.getByRole("status")).not.toBeEmpty();
  expect(await leftovers(page)).toEqual([]);
});

test("/en/tools/metar：預設範例解碼成英文、換機場名稱也是英文", async ({ page }) => {
  await page.goto("/en/tools/metar");
  await expect(page.getByText("Kaohsiung International Airport (Siaogang) (RCKH)").first()).toBeVisible();
  await expect(page.getByText(/Flight category: VFR/)).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
});

test("/en/tools/plug-check：預設（台灣電器去日本西部）有英文判斷", async ({ page }) => {
  await page.goto("/en/tools/plug-check?to=jp-west&v=110&hz=both&plug=A");
  await expect(page.getByText(/about 83% of their rated power/)).toBeVisible();
  expect(await leftovers(page)).toEqual([]);
});

test("sitemap 有 12 個英文工具頁，都帶 hreflang", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const slug of TOOLS) {
    expect(xml, slug).toContain(`https://kbs0830.com/en/tools/${slug}`);
    expect(xml, slug).toMatch(new RegExp(`hreflang="en"\\s+href="https://kbs0830.com/en/tools/${slug}"`));
  }
});

// 小工具整併（2026-12-02）：併進來的分頁平常是 hidden，上面的「沒有漏翻的中文」會跳過；這裡用 #分頁 打開那一頁再掃一次
for (const path of ["/en/tools/japan-tax#refund", "/en/tools/jpy#card", "/en/tools/metar#squawk"]) {
  test(`${path}：併進來的分頁沒有漏翻的中文`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(await leftovers(page)).toEqual([]);
  });
}
