import { expect, test } from "@playwright/test";
import { pickScanPaths, sitemapPaths } from "./sitemap-scan";

// CSP 正式開（2026-11-09）之後，任何頁面有東西被擋就失敗。被擋的資源瀏覽器會發 securitypolicyviolation 事件，
// 在頁面一開始就掛監聽收集起來。每頁捲到底，讓延遲載入的圖片（GitHub 熱力圖、作品截圖）也載到。
// 新增外部資源忘了加進 next.config.ts 的 CSP，這支會擋下來。
// 掃哪些頁（2026-12-02）：平常合併只掃抽樣＋這批改到的頁，每頁一個都不少的完整掃描每晚跑（e2e/sitemap-scan.ts）。
// 拆 4 份平行跑（2026-12-02）：原本一個測試走完整個 sitemap（約 3 分鐘），是整套 E2E 最長的單一測試；每份各看 sitemap 的 1/4（跟 overflow-320 同一招）
const SHARDS = 4;
for (let shard = 0; shard < SHARDS; shard++) {
  test(`sitemap 每一頁都沒有 CSP 違規（${shard + 1}/${SHARDS}）`, async ({ page, request }) => {
    // 2026-11-27：sitemap 頁數從約 30 長到 60 多（文章、工具、/ask…），CI 的 `next dev` 每頁還要即時編譯，240 秒不夠（CI 兩次都在這逾時）
    test.setTimeout(600_000);
    const all = await sitemapPaths(request);
    expect(all.length).toBeGreaterThan(SHARDS);
    const paths = pickScanPaths(all).filter((_, i) => i % SHARDS === shard);

    await page.addInitScript(() => {
      (window as unknown as { __csp: string[] }).__csp = [];
      document.addEventListener("securitypolicyviolation", (e) => {
        // Trusted Types 只開 report-only（2026-12-01，第五輪 C4）：那些是要收的資料、沒被擋，這裡只算真的被擋的
        if (e.disposition === "report") return;
        (window as unknown as { __csp: string[] }).__csp.push(`${e.effectiveDirective} ${e.blockedURI || "(inline)"}`);
      });
    });

    const violations: string[] = [];
    for (const path of paths) {
      await page.goto(path);
      await page.evaluate(async () => {
        for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 30));
        }
      });
      // 有些頁面會一直有請求在跑（/ask 的暖機、輪詢），永遠不會 networkidle：最多等 15 秒就往下走，違規照樣收集（2026-11-27，/ask 讓這支卡到逾時）
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      const found = await page.evaluate(() => (window as unknown as { __csp: string[] }).__csp);
      violations.push(...found.map((v) => `${decodeURIComponent(path)}：${v}`));
    }
    expect(violations).toEqual([]);
  });
}

test("正式 CSP header 有送出，而且違規會回報", async ({ request }) => {
  const res = await request.get("/");
  const csp = res.headers()["content-security-policy"];
  expect(csp).toContain("default-src 'self'");
  expect(csp).toContain("report-uri /api/csp-report");
  // report-only 只放 Trusted Types（2026-12-01，第五輪 C4）：其他指令都已經是強制的，不要又多一份只回報的
  expect(res.headers()["content-security-policy-report-only"]).toBe("require-trusted-types-for 'script'; report-uri /api/csp-report");
});

test("後台不回報 Trusted Types（站長自己逛不用每頁 POST 5～10 次），強制的 CSP 照舊", async ({ request }) => {
  const res = await request.get("/admin");
  expect(res.headers()["content-security-policy"]).toContain("default-src 'self'");
  const ro = res.headers()["content-security-policy-report-only"] ?? "";
  expect(ro).not.toContain("report-uri");
  expect(ro).not.toContain("require-trusted-types-for");
});
