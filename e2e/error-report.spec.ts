import { test, expect, type BrowserContext, type Page } from "@playwright/test";

// 前端錯誤回報到 Sentry（2026-12-12，shared/client/error-report.ts）。
// 1. 本機／測試站（不是正式網域）：丟錯也不能有任何請求打到 sentry.io——每支 E2E、每次本機開發都不能灌假錯誤進 Sentry。
// 2. build 時有設 SENTRY_DSN（CSP connect-src 會多一個 *.ingest.*sentry.io 主機）：把 https://kbs0830.com 整個攔下來轉給測試站，
//    假裝是正式網域，Sentry 的請求也攔下來（不會真的送出去），檢查 envelope 格式、去識別化、去重、上限、沒帶 cookie、CSP 沒擋。
//    test-server 要這樣起：PowerShell `$env:SENTRY_DSN='https://<32 位 hex>@o1.ingest.de.sentry.io/2'; node scripts/test-server.js start`
//    （用假的 DSN，不要用 .env.local 那份）。沒設就跳過第 2 支（CI 的 next dev 也沒設）。

const SENTRY = /^https:\/\/[^/]*sentry\.io\//;

// 頁面一開始就收集 CSP 違規（只算真的被擋的，Trusted Types 只回報不算）
const watchCsp = (page: Page) =>
  page.addInitScript(() => {
    (window as unknown as { __csp: string[] }).__csp = [];
    document.addEventListener("securitypolicyviolation", (e) => {
      if (e.disposition !== "report") (window as unknown as { __csp: string[] }).__csp.push(`${e.effectiveDirective} ${e.blockedURI}`);
    });
  });

// 丟錯的方式跟真的一樣：計時器裡 throw（走 window error）、沒接的 Promise（走 unhandledrejection）
const throwIn = (page: Page, message: string) => page.evaluate((m) => void setTimeout(() => { throw new TypeError(m); }), message);
const rejectIn = (page: Page, message: string) => page.evaluate((m) => void Promise.reject(new Error(m)), message);

test("本機（不是正式網域）丟錯不會送任何請求到 Sentry", async ({ page }) => {
  const hits: string[] = [];
  page.on("request", (r) => {
    if (SENTRY.test(r.url())) hits.push(r.url());
  });
  await page.goto("/", { waitUntil: "load" });
  await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");
  await throwIn(page, "e2e local error");
  await rejectIn(page, "e2e local rejection");
  await page.waitForTimeout(1500);
  expect(hits).toEqual([]);
});

test.describe("假裝成正式網域（build 有設 SENTRY_DSN 才跑）", () => {
  test.use({ serviceWorkers: "block" });

  async function asProduction(context: BrowserContext, baseURL: string) {
    const posts: { url: string; body: string; headers: Record<string, string> }[] = [];
    // 後註冊的先比對：先放一個「其他外部網址一律擋掉」，測試不會連到任何真的外部服務（包括真的 kbs0830.com）
    await context.route("**/*", (route) => (route.request().url().startsWith(baseURL) ? route.fallback() : route.abort()));
    await context.route(/^https:\/\/kbs0830\.com\//, async (route) => {
      const u = new URL(route.request().url());
      const response = await route.fetch({ url: new URL(u.pathname + u.search, baseURL).href });
      await route.fulfill({ response });
    });
    await context.route(SENTRY, async (route) => {
      // 先 push 再等 headers：順序要跟送出的順序一樣
      const entry = { url: route.request().url(), body: route.request().postData() ?? "", headers: {} as Record<string, string> };
      posts.push(entry);
      entry.headers = await route.request().allHeaders();
      await route.fulfill({ status: 200, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: "{}" });
    });
    // sentry.io 網域有 cookie 時也不能帶過去（fetch credentials: "omit"）
    await context.addCookies([{ name: "e2e_session", value: "should-not-be-sent", domain: ".sentry.io", path: "/", secure: true, sameSite: "None" }]);
    return posts;
  }

  test("envelope 格式、網址去查詢字串、去重、每次載入最多 5 筆、沒帶 cookie、CSP 沒擋", async ({ page, context, request, baseURL }) => {
    const csp = (await request.get("/")).headers()["content-security-policy"] ?? "";
    const ingest = /connect-src[^;]*\s(https:\/\/[^\s;]*ingest[^\s;]*sentry\.io)/.exec(csp)?.[1];
    test.skip(!ingest, "這次 build 沒設 SENTRY_DSN（CSP 沒有 ingest 主機）");

    const posts = await asProduction(context, baseURL!);
    await watchCsp(page);
    await page.goto("https://kbs0830.com/?utm_source=e2e#top", { waitUntil: "load" });
    await expect(page.locator("html")).toHaveAttribute("data-hydrated", "");

    await throwIn(page, "e2e boom https://kbs0830.com/api/x?token=secret mail me@example.com");
    await expect.poll(() => posts.length).toBe(1);
    const [envHeader, itemHeader, raw] = posts[0].body.split("\n");
    expect(JSON.parse(itemHeader)).toEqual({ type: "event" });
    const ev = JSON.parse(raw);
    expect(JSON.parse(envHeader).event_id).toBe(ev.event_id);
    expect(ev.event_id).toMatch(/^[0-9a-f]{32}$/);
    expect(posts[0].url.startsWith(`${ingest}/api/`)).toBe(true);
    expect(posts[0].url).toMatch(/\/api\/\d+\/envelope\/\?sentry_key=[\w-]+&sentry_version=7$/);
    expect(ev).toMatchObject({
      platform: "javascript",
      level: "error",
      environment: "production",
      request: { url: "https://kbs0830.com/" }, // 沒有 ?utm_source、#top
      tags: { path: "/" },
      exception: { values: [{ type: "TypeError", value: "e2e boom https://kbs0830.com/api/x mail [email]", mechanism: { type: "onerror", handled: false } }] },
    });
    expect(ev.release).toMatch(/^[0-9a-f]{40}$/);
    expect(raw).not.toMatch(/token=secret|me@example\.com|utm_source|"user"|ip_address/);
    expect(posts[0].headers.cookie).toBeUndefined();
    expect(posts[0].headers.referer).toBe("https://kbs0830.com/"); // 只給來源（Allowed Domains 用），不給路徑

    // 同樣的錯再丟一次不送；不同的錯照送，但這次載入最多 5 筆
    await throwIn(page, "e2e boom https://kbs0830.com/api/x?token=secret mail me@example.com");
    await rejectIn(page, "e2e rejection");
    // error.tsx／global-error.tsx 的路徑：shared/client/capture-error.ts 發的事件（React 接住的 render 錯誤）
    await page.evaluate(() => dispatchEvent(new CustomEvent("kbs-capture-error", { detail: Object.assign(new Error("e2e render"), { digest: "123" }) })));
    for (let i = 0; i < 6; i++) await throwIn(page, `e2e many ${i}`);
    await page.waitForTimeout(1500);
    const values = posts.map((p) => JSON.parse(p.body.split("\n")[2]).exception.values[0]);
    expect(values.map((v: { value: string }) => v.value)).toEqual([
      "e2e boom https://kbs0830.com/api/x mail [email]",
      "e2e rejection",
      "e2e render",
      "e2e many 0",
      "e2e many 1",
    ]);
    expect(values[1].mechanism.type).toBe("onunhandledrejection");
    expect(values[2].mechanism).toEqual({ type: "boundary", handled: true });
    expect(JSON.parse(posts[2].body.split("\n")[2]).tags).toEqual({ path: "/", digest: "123" });

    expect(await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp)).toEqual([]);
  });
});
