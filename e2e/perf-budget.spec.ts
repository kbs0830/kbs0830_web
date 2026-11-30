import { test, expect, type Page } from "@playwright/test";

// 效能預算（TODO C7，2026-11-27）：量「正式 build」的首頁、記事列表、工具頁傳輸量（壓縮後）跟 LCP，退步超過預算就失敗。
// 只在正式 build 才有意義：CI 的 E2E 跑的是 `next dev`（沒壓縮、沒 minify，數字大好幾倍），所以預設跳過。
// 手動／驗證 3200 時帶 PERF_BUDGET=1：
//   PERF_BUDGET=1 node node_modules/@playwright/test/cli.js test -c playwright.local-3200.config.ts perf-budget
// 預算＝2026-11-27 在正式 build 量到的數字再放寬約 30%（量法：performance resource timing 的 encodedBodySize，單位 KB）。
// LCP 在本機沒有網路延遲、不降速，量到首頁約 1.3 秒；預算 2.5 秒（Google「良好」的門檻）。
// 預算要調大請寫理由（新增什麼功能換來多少 KB），不要為了讓測試過就默默調高。
// 2026-11-30 html 調大：next.config.ts 開了 experimental.inlineCss，CSS 改內嵌進 HTML（第一次載入時 <style> 跟 RSC payload 各一份），
// 每頁 html 多 57～75 KB、外部 css 只剩 1 個檔案；換來手機慢速網路的 FCP／LCP 快 26～44%（量法跟數字見 kbs-site details.md「inlineCss」）。
// html 預算＝開了之後量到的數字再放寬約 30%；其他項目不動。
// /blog 的 js 會在 217／287 KB 之間跳：差別是量的那一刻 prefetch 抓了多少（Rust／Babel 版 React Compiler 都一樣，2026-11-30 各量 5 次）
test.skip(!process.env.PERF_BUDGET, "只量正式 build：設 PERF_BUDGET=1 才跑");

type Budget = { js: number; css: number; font: number; html: number; requests: number; lcp?: number };
const PAGES: { path: string; budget: Budget }[] = [
  // 量到（桌機）：js 452、css 116、font 440、html 93、53 個請求、LCP 1360ms（2026-11-30 inlineCss 之後：css 31、html 145）
  { path: "/", budget: { js: 600, css: 150, font: 600, html: 190, requests: 70, lcp: 2500 } },
  // 量到：js 212、css 116、font 100、html 22、39 個請求（inlineCss 之後：css 31、html 94）
  { path: "/blog", budget: { js: 280, css: 150, font: 200, html: 125, requests: 52 } },
  // 量到：js 196、css 116、font 351、html 15、34 個請求（inlineCss 之後：css 31、html 75）
  { path: "/tools/jpy", budget: { js: 260, css: 150, font: 480, html: 100, requests: 46 } },
  // 量到（2026-11-30 React 版選舉地圖，量 3 次）：js 200～213、css 31、font 581、html 82、39 個請求、LCP 380～812ms。
  // js 不含資料檔：public/election/*.json 是 fetch，只算在 requests 裡；首屏只載縣市界（42 KB）與縣市長（278 KB）兩個，其他資料集切到才載入（e2e 有測）
  { path: "/tools/election-map", budget: { js: 280, css: 60, font: 760, html: 110, requests: 52, lcp: 2500 } },
];

async function measure(page: Page, path: string) {
  await page.addInitScript(() => {
    (window as unknown as { __lcp: number }).__lcp = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) (window as unknown as { __lcp: number }).__lcp = e.startTime;
    }).observe({ type: "largest-contentful-paint", buffered: true });
  });
  await page.goto(path, { waitUntil: "networkidle" });
  await page.waitForTimeout(1000);
  return page.evaluate(() => {
    const es = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
    const kb = (f: (e: PerformanceResourceTiming) => boolean) => Math.round(es.filter(f).reduce((n, e) => n + e.encodedBodySize, 0) / 1024);
    const nav = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    return {
      js: kb((e) => e.name.endsWith(".js") || e.initiatorType === "script"),
      css: kb((e) => e.name.endsWith(".css")),
      font: kb((e) => /\.(woff2?|ttf)/.test(e.name)),
      html: Math.round(nav.encodedBodySize / 1024),
      requests: es.length,
      lcp: Math.round((window as unknown as { __lcp: number }).__lcp),
    };
  });
}

for (const { path, budget } of PAGES) {
  test(`效能預算：${path}`, async ({ page }) => {
    const m = await measure(page, path);
    const over = (Object.keys(budget) as (keyof Budget)[]).filter((k) => budget[k] !== undefined && m[k] > budget[k]);
    expect(over, `超過預算：${over.map((k) => `${k} ${m[k]} > ${budget[k]}`).join("、")}（量到 ${JSON.stringify(m)}）`).toEqual([]);
  });
}
