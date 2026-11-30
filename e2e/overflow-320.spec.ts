import { expect, test } from "@playwright/test";

// 窄螢幕橫向溢出（2026-11-30，使用者：「修 320px 的橫向溢出」→「好，加測試」）：
// sitemap 每一頁在 320px 寬（iPhone SE 1 代、小螢幕 Android）都不能比視窗寬，不然整頁可以左右滑。
// 那天手動掃 156 頁抓到 4 頁（commit de83c3f）：首頁標題列不換行、/privacy 的長網址、/tools/area 的選單選項字、選舉地圖的 1fr 格線。
// - 量法：<html> 的 scrollWidth 比 clientWidth 大就算溢出。失敗訊息列出「沒被祖先 overflow 裁掉、右邊超出視窗」的元素（最右邊的 3 個），照著找就好
// - 每頁先捲到底再量：延遲載入、捲到才出現的區塊也要算。開「減少動態效果」，捲動動畫直接停在最後的樣子
// - 常見修法：flex／grid 子項加 min-w-0、grid 用 minmax(0, 1fr)、長網址用 wrap-anywhere＋<wbr>、不換行的列加 flex-wrap
// - 160 多頁，CI 跑 next dev 每個路由要即時編譯，拆成 3 份讓 3 個 worker 平行跑
const WIDTH = 320;
const SHARDS = 3;

// service worker 不裝：它自己發的請求不吃 Playwright 換的 UA，對正式站跑時會被當成一般請求寫進 server.log，版面也不靠它
test.use({ viewport: { width: WIDTH, height: 700 }, serviceWorkers: "block" });

for (let shard = 0; shard < SHARDS; shard++) {
  test(`sitemap 每一頁在 ${WIDTH}px 寬都不會左右滑（${shard + 1}/${SHARDS}）`, async ({ page, request }) => {
    test.setTimeout(600_000);
    const xml = await (await request.get("/sitemap.xml")).text();
    const all = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
    expect(all.length).toBeGreaterThan(10);
    const paths = all.filter((_, i) => i % SHARDS === shard);
    await page.emulateMedia({ reducedMotion: "reduce" });
    // /ask 一打開就叫伺服器把聊天模型載進 GPU（/api/chat/warm）。部署後對正式站跑（scripts/overflow-check.ps1）時不要每次都去暖機，
    // 版面也不靠它的回應（失敗前端本來就吞掉）
    await page.route("**/api/chat/**", (route) => route.abort());
    // 連結的預先載入（?_rsc=）跟 Web Vitals 回報也擋掉：都不影響版面，一頁就少十幾個請求（對正式站跑時少佔它的 CPU）
    await page.route((url) => url.searchParams.has("_rsc") || url.pathname === "/api/web-vitals", (route) => route.abort());

    const problems: string[] = [];
    for (const path of paths) {
      // 不用 gotoReady：它等的 data-hydrated 是首頁的 KeyboardShortcuts 設的，其他頁沒有（跟 csp.spec、a11y-sitemap.spec 一樣用 goto＋networkidle）。
      // 有些頁面一直有請求在跑（/ask 的暖機、輪詢），永遠不會 networkidle：最多等 15 秒
      await page.goto(path);
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => {});
      const found = await page.evaluate(async () => {
        const root = document.documentElement;
        for (let y = 0; y < root.scrollHeight; y += 600) {
          window.scrollTo(0, y);
          await new Promise((r) => setTimeout(r, 30));
        }
        await new Promise((r) => setTimeout(r, 200));
        const vw = root.clientWidth;
        const over = root.scrollWidth - vw;
        if (over <= 0) return null;
        // 祖先有 overflow 不是 visible（橫向捲動的輪播、裁切的卡片）的不算：它們不會把整頁撐寬
        const clipped = (el: Element) => {
          for (let a = el.parentElement; a && a !== root; a = a.parentElement) {
            const s = getComputedStyle(a);
            if (s.overflowX !== "visible" || s.contain.includes("paint")) return true;
          }
          return false;
        };
        const describe = (el: Element) => {
          const chain: string[] = [];
          for (let a: Element | null = el; a && a !== document.body && chain.length < 3; a = a.parentElement) {
            const cls = typeof a.className === "string" ? a.className.trim().split(/\s+/).slice(0, 3).join(".") : "";
            chain.unshift(`${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ""}${cls ? `.${cls}` : ""}`);
          }
          return chain.join(" > ");
        };
        const culprits = [...document.querySelectorAll("body *")]
          .map((el) => ({ el, r: el.getBoundingClientRect() }))
          .filter(({ el, r }) => r.width > 0 && r.right > vw + 0.5 && !clipped(el))
          .sort((a, b) => b.r.right - a.r.right)
          .slice(0, 3)
          .map(({ el, r }) => `${describe(el)}（右緣 ${Math.round(r.right)}px「${(el.textContent ?? "").trim().slice(0, 20)}」）`);
        return { over, culprits };
      });
      if (found) problems.push(`${path} 多出 ${found.over}px：${found.culprits.join("；")}`);
    }
    expect(problems, `掃了 ${paths.length} 頁（${WIDTH}px）`).toEqual([]);
  });
}
