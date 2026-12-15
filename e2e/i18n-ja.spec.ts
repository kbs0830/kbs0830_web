import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ZH_ONLY_CHARS, zhOnlyChar } from "../src/shared/i18n/zh-only-chars";
import { gotoReady } from "./helpers";

// 日文版第一階段（2026-12-02，待辦「日文版（先做旅行工具）」）：/ja 首頁＋旅行工具。這支擋住：
//   - <html lang="ja"> 由伺服器輸出、canonical 指自己、hreflang 中・（英）・日互指（只有一邊寫 Google 會整組忽略）、og:locale
//   - 日文頁看得到的文字沒有「繁體中文獨有的字」（們這麼說點與來從對關體讀變學發國會賣灣臺稅價數壓…）、沒有中文本名。
//     日文可以有漢字，所以英文頁那條「不能有任何漢字」的規則（i18n.spec.ts）不套到 /ja；標了 lang="zh-Hant" 的（連到中文版的連結）不算
//   - 語言切換（頁尾、選單）：中・English・日本語三種，點了真的切過去；沒有日文版的頁面連到日文首頁並寫清楚
//   - 沒翻的頁（例：/ja/tools/vram、台灣發的航線）是真的 404，不做假的日文頁
//   - 工具真的能用（算稅、祝日、電器檢查）、320px 不溢出、axe 沒有 serious／critical
// 手法跟 e2e/i18n.spec.ts、i18n-tools-b.spec.ts 一致。

type Row = { zh: string; en: string | null; ja: string };
const WEATHER = ["fukuoka-weather", "osaka-weather", "tokyo-weather", "sapporo-weather", "okinawa-weather", "kyoto-weather", "nagoya-weather", "hiroshima-weather", "sendai-weather", "kumamoto-weather", "kagoshima-weather", "hakodate-weather", "kanazawa-weather", "okayama-weather", "yonago-weather", "miyazaki-weather", "saga-weather", "takamatsu-weather", "matsuyama-weather", "niigata-weather"];
const ROWS: Row[] = [
  { zh: "/", en: "/en", ja: "/ja" },
  { zh: "/tools", en: "/en/tools", ja: "/ja/tools" }, // 2026-12-03 包 B 起有英文總覽
  ...["jpy", "japan-tax", "jp-holidays", "plug-check", "taiwan-fukuoka"].map((t): Row => ({ zh: `/tools/${t}`, en: `/en/tools/${t}`, ja: `/ja/tools/${t}` })),
  { zh: "/tools/japan-compare", en: "/en/tools/japan-compare", ja: "/ja/tools/japan-compare" }, // 2026-12-15 城市比較器（中・英・日）
  { zh: "/tools/japan-stays", en: null, ja: "/ja/tools/japan-stays" }, // 2026-12-15 台灣旅客住宿地圖（只有中・日；x-default 指中文）
  ...WEATHER.map((t): Row => ({ zh: `/tools/${t}`, en: `/en/tools/${t}`, ja: `/ja/tools/${t}` })), // 2026-12-02 天氣頁有英文版了（中・英・日三向）
  { zh: "/tools/fukuoka-weather/3", en: "/en/tools/fukuoka-weather/3", ja: "/ja/tools/fukuoka-weather/3" },
  { zh: "/tools/osaka-weather/12", en: "/en/tools/osaka-weather/12", ja: "/ja/tools/osaka-weather/12" },
  { zh: "/tools/tokyo-weather/7", en: "/en/tools/tokyo-weather/7", ja: "/ja/tools/tokyo-weather/7" },
  { zh: "/tools/sapporo-weather/12", en: "/en/tools/sapporo-weather/12", ja: "/ja/tools/sapporo-weather/12" },
  { zh: "/tools/okinawa-weather/6", en: "/en/tools/okinawa-weather/6", ja: "/ja/tools/okinawa-weather/6" },
  ...["fuk-tpe", "nrt-khh", "oka-tsa", "kix-rmq", "cts-tnn", "hnd-tpe", "ngo-khh"].map((r): Row => ({ zh: `/tools/airport-distance/${r}`, en: `/en/tools/airport-distance/${r}`, ja: `/ja/tools/airport-distance/${r}` })),
];

const attr = (html: string, re: RegExp) => html.match(re)?.[1];
const hreflang = (html: string, lang: string) => attr(html, new RegExp(`<link rel="alternate" hrefLang="${lang}" href="([^"]+)"`, "i"));
const abs = (p: string) => `https://kbs0830.com${p === "/" ? "" : p}`;
const get = async (page: Page, path: string) => {
  const res = await page.request.get(path);
  expect(res.status(), path).toBe(200);
  return res.text();
};

for (const { zh, en, ja } of ROWS) {
  test(`${zh} ⇄ ${ja}：html lang、canonical、hreflang ${en ? "中・英・日" : "中・日"}互指、x-default、og:locale`, async ({ page }) => {
    const jaHtml = await get(page, ja);
    const zhHtml = await get(page, zh);
    expect(attr(jaHtml, /<html[^>]*\blang="([^"]+)"/)).toBe("ja");
    expect(attr(zhHtml, /<html[^>]*\blang="([^"]+)"/)).toBe("zh-Hant");
    expect(attr(jaHtml, /<link rel="canonical" href="([^"]+)"/)).toBe(abs(ja));
    expect(attr(zhHtml, /<link rel="canonical" href="([^"]+)"/)).toBe(abs(zh));
    const pages = [jaHtml, zhHtml];
    if (en) pages.push(await get(page, en));
    for (const html of pages) {
      expect(hreflang(html, "zh-Hant")).toBe(abs(zh));
      expect(hreflang(html, "ja")).toBe(abs(ja));
      if (en) expect(hreflang(html, "en")).toBe(abs(en));
      else expect(hreflang(html, "en")).toBeUndefined();
      expect(hreflang(html, "x-default")).toBe(abs(en ?? zh)); // 有英文版指英文，沒有就指中文
    }
    expect(attr(jaHtml, /<meta property="og:locale" content="([^"]+)"/)).toBe("ja_JP");
    expect(jaHtml).toMatch(/<meta property="og:locale:alternate" content="zh_TW"/);
    // <title>、description 是日文：沒有繁體中文獨有的字；首頁以外一定有假名（首頁的標題「学生開発者 · Portfolio」本來就沒有假名）
    const title = attr(jaHtml, /<title>([^<]+)<\/title>/)!;
    const desc = attr(jaHtml, /<meta name="description" content="([^"]+)"/)!;
    expect(zhOnlyChar(title), title).toBeNull();
    expect(zhOnlyChar(desc), desc).toBeNull();
    expect(title).not.toContain("李秉威");
    if (ja !== "/ja") expect(title).toMatch(/[぀-ヿ]/);
    expect(desc).toMatch(/[぀-ヿ]/);
  });
}

// 看得到的文字：不能有繁體中文獨有的字、沒有中文本名；至少有假名（不是整頁中文）
async function zhLeftovers(page: Page) {
  return page.evaluate((pattern) => {
    const re = new RegExp(pattern, "u");
    const out: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || el.closest("script, style, [lang='zh-Hant'], [hidden], dialog:not([open])")) continue;
      if (!el.checkVisibility() && !el.closest(".sr-only")) continue;
      const text = n.nodeValue ?? "";
      if (re.test(text) || text.includes("李秉威")) out.push(text.trim().slice(0, 40));
    }
    for (const el of document.body.querySelectorAll("[aria-label], [placeholder], [title]")) {
      if (el.closest("[lang='zh-Hant']")) continue;
      for (const a of ["aria-label", "placeholder", "title"]) {
        const v = el.getAttribute(a);
        if (v && (re.test(v) || v.includes("李秉威"))) out.push(`[${a}] ${v.slice(0, 40)}`);
      }
    }
    return out;
  }, ZH_ONLY_CHARS.source);
}

for (const { ja } of ROWS) {
  test(`${ja}：看得到的文字沒有繁體中文獨有的字／本名，且是日文`, async ({ page }) => {
    if (ja === "/ja") await gotoReady(page, ja);
    else await page.goto(ja);
    expect(await zhLeftovers(page)).toEqual([]);
    const main = await page.getByRole("main").innerText();
    expect(main).toMatch(/[぀-ヿ]/);
    // 日文頁沒有中文的「小工具」「返回」這類頁框字
    await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  });
}

test("日文首頁：頁尾語言切換有中文・English、日文頁的 JSON-LD 是日文 Person", async ({ page }) => {
  await gotoReady(page, "/ja");
  const footer = page.locator("footer");
  const zhLink = footer.getByRole("link", { name: "中文", exact: true });
  const enLink = footer.getByRole("link", { name: "English", exact: true });
  await expect(zhLink).toHaveAttribute("href", "/");
  await expect(zhLink).toHaveAttribute("lang", "zh-Hant");
  await expect(enLink).toHaveAttribute("href", "/en");
  await expect(enLink).toHaveAttribute("hreflang", "en");
  await expect(footer.getByRole("link", { name: "日本語", exact: true })).toHaveCount(0); // 自己這一種不列
  // 桌機頁首沒有語言切換（使用者：只放選單和頁尾；2026-12-07 C5 起手機頂端列有精簡版，桌機 display:none，見 navbar.spec）
  const exposed = await page.locator("header a[hreflang]").evaluateAll((els) => els.filter((e) => !e.closest("[inert]") && e.checkVisibility()).length);
  expect(exposed).toBe(0);
  // 選單裡有
  await page.getByRole("button", { name: "メニュー" }).first().click();
  await expect(page.getByRole("link", { name: "English", exact: true }).first()).toBeVisible();

  const html = await get(page, "/ja");
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map((m) => JSON.parse(m[1]));
  const graph = blocks.flatMap((b) => b["@graph"] ?? [b]);
  const person = graph.find((n) => n["@type"] === "Person");
  expect(person["@id"]).toBe("https://kbs0830.com/#person");
  expect(person.description).toMatch(/^高雄出身の学生開発者/);
  expect(person.alternateName).toContain("李秉威"); // 本名は不可視の JSON-LD だけ
  expect(graph.find((n) => n["@type"] === "ProfilePage")?.url).toBe("https://kbs0830.com/ja");
});

test("語言切換：中文工具頁 → 日本語 → 中文／English，來回都切到同一個工具", async ({ page }) => {
  await gotoReady(page, "/");
  await page.goto("/tools/jpy");
  const toJa = page.locator("footer").getByRole("link", { name: "日本語", exact: true });
  await expect(toJa).toHaveAttribute("href", "/ja/tools/jpy");
  await expect(toJa).toHaveAttribute("hreflang", "ja");
  await expect(toJa).toHaveAttribute("lang", "ja");
  await toJa.click();
  await expect(page).toHaveURL(/\/ja\/tools\/jpy$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("台湾の銀行 日本円レート比較");
  await expect(page.locator("footer").getByRole("link", { name: "English", exact: true })).toHaveAttribute("href", "/en/tools/jpy");
  await expect(page.locator("footer").getByRole("link", { name: "中文", exact: true })).toHaveAttribute("href", "/tools/jpy");
  await page.locator("footer").getByRole("link", { name: "中文", exact: true }).click();
  await expect(page).toHaveURL(/\/tools\/jpy$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
});

test("英文頁的語言切換也有日本語；沒有日文版的頁面連到日文首頁、title 寫清楚", async ({ page }) => {
  await page.goto("/en/tools/japan-tax");
  await expect(page.locator("footer").getByRole("link", { name: "日本語", exact: true })).toHaveAttribute("href", "/ja/tools/japan-tax");
  await page.goto("/tools/vram");
  const link = page.locator("footer").getByRole("link", { name: "日本語", exact: true });
  await expect(link).toHaveAttribute("href", "/ja");
  await expect(link).toHaveAttribute("title", /日本語版がありません/);
  // 日文頁看不到「這頁沒有日文版」的連結：沒翻的頁在日文選單裡連到英文／中文版並標語言
  await page.goto("/ja/tools/jpy");
  await page.getByRole("button", { name: "メニュー" }).first().click();
  const panel = page.locator("a[lang='en'][href='/en']").first();
  await expect(panel).toBeVisible();
  await expect(panel).toHaveText("English");
  await expect(page.locator("a[lang='zh-Hant'][href='/']").filter({ hasText: "中文（繁體）" }).first()).toBeVisible();
});

test("/ja/tools：日文工具一覧と、英語版・中国語版への案内（言語を明記、偽の日文頁なし）", async ({ page }) => {
  await page.goto("/ja/tools");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("旅行ツール");
  const jaLinks = page.locator("main a[href^='/ja/tools/']");
  expect(await jaLinks.count()).toBeGreaterThanOrEqual(8);
  // 英語のツールへのリンクは lang=en、/en/ に向いている
  const enLinks = page.locator("main a[href^='/en/tools/']");
  expect(await enLinks.count()).toBeGreaterThan(5);
  for (const l of await enLinks.all()) await expect(l).toHaveAttribute("lang", "en");
  await expect(page.getByRole("main").getByRole("link", { name: "中国語版の一覧" })).toHaveAttribute("href", "/tools");
  // /ja/tools に載っている日本語のリンクは全部 200（偽のページがない）
  for (const href of await jaLinks.evaluateAll((els) => els.map((e) => e.getAttribute("href")!))) expect((await page.request.get(href)).status(), href).toBe(200);
});

test("沒翻的頁是真的 404：/ja/tools/vram、台灣發的航線、月份 0・13、/ja/blog", async ({ page }) => {
  for (const path of ["/ja/tools/vram", "/ja/tools/airport-distance/tpe-fuk", "/ja/tools/airport-distance", "/ja/tools/fukuoka-weather/0", "/ja/tools/osaka-weather/13", "/ja/blog", "/ja/resume"]) {
    expect((await page.request.get(path)).status(), path).toBe(404);
  }
});

test("sitemap と llms.txt：日本語のページが載っている（hreflang ja つき）", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  for (const p of ["/ja", "/ja/tools", "/ja/tools/jpy", "/ja/tools/fukuoka-weather/3", "/ja/tools/tokyo-weather/12", "/ja/tools/airport-distance/fuk-tpe"]) expect(xml, p).toContain(`<loc>https://kbs0830.com${p}</loc>`);
  expect(xml).toMatch(/hreflang="ja"\s+href="https:\/\/kbs0830.com\/ja"/);
  expect(xml).not.toContain("https://kbs0830.com/ja/tools/vram");
  expect(xml).not.toContain("https://kbs0830.com/ja/tools/airport-distance/tpe-fuk");
  const text = await (await request.get("/llms.txt")).text();
  expect(text).toContain("## 日本語");
  expect(text).toContain("https://kbs0830.com/ja");
});

test("日本語ページの本文フォント：和文のゴシック体が指定されている（lang=ja）", async ({ page }) => {
  await page.goto("/ja/tools/jpy");
  const family = await page.evaluate(() => getComputedStyle(document.documentElement).fontFamily);
  expect(family).toMatch(/Yu Gothic|Hiragino|Meiryo/);
  // 見出しは今までどおり Noto Serif JP
  const h1 = await page.getByRole("heading", { level: 1 }).evaluate((e) => getComputedStyle(e).fontFamily);
  expect(h1).toContain("Noto Serif JP");
});

// ── ツールが実際に動く ───────────────────────────────────────────────────────
test("日本語の消費税計算：1,000円（税抜・10%）→ 税込 ¥1,100、8% に切り替えると ¥1,080", async ({ page }) => {
  await gotoReady(page, "/ja/tools/japan-tax").catch(() => {});
  await page.goto("/ja/tools/japan-tax");
  const result = page.locator("dl").first();
  await expect(result).toContainText("税込（支払う金額）");
  await expect(result).toContainText("¥1,100");
  await expect(result).toContainText("消費税 10%");
  await page.getByRole("button", { name: "8%（持ち帰りの飲食料品）" }).click();
  await expect(result).toContainText("¥1,080");
  await expect(result).toContainText("消費税 8%");
});

test("日本語の免税計算：税抜 5,000円の基準が判定される", async ({ page }) => {
  await page.goto("/ja/tools/tax-free?yen=3000&mode=excl&rate=10&date=2026-12-10");
  await expect(page.getByText(/免税の基準に届いていません/)).toBeVisible();
  await expect(page.getByText(/あと ¥2,000/)).toBeVisible();
  await page.goto("/ja/tools/tax-free?yen=11000&mode=incl&rate=10&date=2026-12-10");
  await expect(page.getByText(/免税の基準を満たしています：還付の目安 ¥1,000/)).toBeVisible();
  await expect(page.getByText(/税関での確認期限：2027-03-10/)).toBeVisible();
});

test("日本語の祝日カレンダー：2026年の祝日（元日・振替休日・国民の休日）と連休", async ({ page }) => {
  await page.goto("/ja/tools/jp-holidays?y=2026");
  await expect(page.getByRole("heading", { name: "2026年の連休（3日以上続くもの）" })).toBeVisible();
  const list = page.locator("section[aria-labelledby='jh-list']");
  await expect(list).toContainText("元日");
  await expect(list).toContainText("5月6日（水）");
  await expect(list).toContainText("振替休日");
  await expect(list).toContainText("9月22日（火）");
  await expect(list).toContainText("国民の休日");
  await expect(page.locator("section[aria-labelledby='jh-long']")).toContainText("年末年始（官公庁は休み）");
});

test("日本語の家電チェック：初期値は日本の家電（100V）を台湾へ、台湾の 110V は「注意」", async ({ page }) => {
  await page.goto("/ja/tools/plug-check?to=tw&v=100&hz=both&plug=A");
  await expect(page.getByLabel("行き先（コンセントのある場所）")).toHaveValue("tw");
  await expect(page.getByLabel(/機器に表示された電圧/)).toHaveValue("100");
  // 家電チェック（PlugAppliances、role=status）が上に増えたので、電圧判定（PlugCheck）の aria-live だけを取る
  const result = page.locator("[aria-live='polite']:not([role='status'])").first();
  await expect(result).toContainText("使えますが、注意が必要な点があります");
  await expect(result).toContainText("約 121%");
  await page.getByLabel("行き先（コンセントのある場所）").selectOption("eu");
  await expect(result).toContainText("変圧器");
});

test("日本語の天気ページ：月別ページの答え・数字・前後の月へのリンク（日本語版へ）", async ({ page }) => {
  await page.goto("/ja/tools/osaka-weather/12");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("大阪の12月の天気と服装");
  await expect(page.getByText(/大阪の12月は、平均気温が最低/)).toBeVisible();
  await expect(page.locator("dl").first()).toContainText("平均最高気温"); // 2026-12-02 日の出・日の入りの dl が増えたので先頭のほう
  await expect(page.getByRole("link", { name: "11月", exact: true }).first()).toHaveAttribute("href", "/ja/tools/osaka-weather/11");
  await expect(page.getByRole("link", { name: "東京の12月の天気と服装" })).toHaveAttribute("href", "/ja/tools/tokyo-weather/12");
  await expect(page.getByRole("main")).toContainText("よくある質問");
  // FAQPage の JSON-LD は日本語
  const html = await get(page, "/ja/tools/osaka-weather/12");
  expect(html).toContain('"inLanguage":"ja"');
});

test("日本語の天気ページ（現在）：よくある質問が日本語で出る", async ({ page }) => {
  for (const c of ["fukuoka", "osaka", "tokyo"]) {
    await page.goto(`/ja/tools/${c}-weather`);
    await expect(page.getByRole("heading", { name: "よくある質問" })).toBeVisible();
    await expect(page.getByRole("main")).toContainText("Open-Meteo");
  }
});

test("日本発の航路ページ：福岡から台北（桃園）、日本語の答え、同じ出発地・同じ到着地の別の路線", async ({ page }) => {
  await page.goto("/ja/tools/airport-distance/fuk-tpe");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/福岡から台北（桃園）までの飛行時間と距離/);
  await expect(page.getByText(/直線距離は約 [\d,]+ km/).first()).toBeVisible();
  await expect(page.getByText("日本と台湾の時差は1時間", { exact: false }).first()).toBeVisible();
  // 日本語のよくある質問（2026-12-07 から全体が折りたたみ・表示は最大3題）
  await expect(page.getByRole("heading", { name: "よくある質問" })).toBeVisible();
  await page.getByRole("heading", { name: "よくある質問" }).click();
  await expect(page.getByText("福岡から台北（桃園）まで、飛行時間はどのくらいですか？")).toBeVisible();
  await expect(page.getByRole("main").getByRole("link", { name: /台湾⇄福岡 直行便/ })).toHaveAttribute("href", "/ja/tools/taiwan-fukuoka");
  // 反対方向（台湾発）は日本語版がないので英語版へ、言語を明記
  const reverse = page.getByRole("link", { name: /Taipei \(Taoyuan\) to Fukuoka/ });
  await expect(reverse).toHaveAttribute("href", "/en/tools/airport-distance/tpe-fuk");
  await expect(reverse).toHaveAttribute("lang", "en");
  for (const href of await page.locator("main a[href^='/ja/tools/airport-distance/']").evaluateAll((els) => els.map((e) => e.getAttribute("href")!))) {
    expect((await page.request.get(href)).status(), href).toBe(200);
  }
  // 高雄着で運航情報の時刻表がある路線（小港の看板に載っている）
  await page.goto("/ja/tools/airport-distance/nrt-khh");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(/東京（成田）から高雄の直行便 時刻表/);
});

test("台湾⇄福岡の直行便ページ：日本語の見出し、本日の便または取得エラーの日本語文言", async ({ page }) => {
  await page.goto("/ja/tools/taiwan-fukuoka");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("福岡〜台湾 直行便（今日の運航状況）");
  // 即時資料（福岡空港の看板）は Suspense で串流される：外部サイトに繋がらない環境では取得失敗の文言になるまで少しかかる
  await expect(page.getByRole("main")).toContainText(/本日は全部で|福岡空港の運航情報を取得できませんでした/, { timeout: 30_000 });
});

test("日本語の jpy ページ：表の見出し、取得できない場合の日本語文言、URL の金額が入力に反映される", async ({ page }) => {
  await page.goto("/ja/tools/jpy?twd=12345");
  await expect(page.getByLabel(/両替したい台湾ドル/)).toHaveValue("12345");
  await expect(page.getByRole("main")).toContainText(/現金（窓口）|銀行のレートを取得できませんでした/);
});

// ── 品質：横スクロールなし・アクセシビリティ ─────────────────────────────────────
test.describe("320px・axe", () => {
  test.use({ viewport: { width: 320, height: 700 } });
  for (const path of ["/ja", "/ja/tools", "/ja/tools/japan-tax", "/ja/tools/plug-check", "/ja/tools/osaka-weather/3", "/ja/tools/airport-distance/oka-tsa"]) {
    test(`${path}：320px で横にはみ出さない`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(path);
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      const [scrollWidth, clientWidth] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
      expect(scrollWidth, path).toBeLessThanOrEqual(clientWidth);
    });
  }
});

for (const path of ["/ja", "/ja/tools", "/ja/tools/jp-holidays", "/ja/tools/japan-tax", "/ja/tools/plug-check"]) {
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
