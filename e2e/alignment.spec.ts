import { expect, test } from "@playwright/test";
import { ALIGN_EXCLUDE, alignScan, probeRevealRows, settle, viewportFor } from "../scripts/lib/align.mjs";

// 同一排的卡片頂端要對齊（2026-12-02，使用者：「對齊看起來真的很重要」）。
// 起因：12/02 正式站首頁作品區 1440px，同一排「雷達站」「選舉地圖」兩張卡頂端差約 7px——<Reveal> 從下往上滑進來，
// 同一排每張的 delay 不同（index × 0.1 秒），播放期間一高一低。靜止的畫面量不到，所以每個寬度量兩次：
//   1. 靜止：整頁捲過一遍、動畫播完，同排卡片（grid／橫向 flex 的同層子元素）頂端差 < 2px
//   2. 動畫中：重新載入，把每一排捲到畫面 75% 的位置，接下來 1.5 秒每一幀量一次，最大差 < 2px
// 量法、刻意排除的區塊（Hero、畫布、地圖、程式碼）在 scripts/lib/align.mjs，全站報告用 `node scripts/align-check.mjs --base <測試站>`。
// 範圍（2026-12-02 第二段）：首頁作品區與最新記事、記事列表、工具總覽、作品頁（三個代表）、工具子頁（四個代表）；
// 每頁除了同排頂端（靜止／動畫中），還擋左緣格線、卡片內距間距、圖示置中（全站掃過一遍，這些項目目前是 0 個違反）。
// 全站報告 250 頁只掃出兩種問題：<Reveal> 錯開位移造成同排一高一低（已改 globals.css，位移不再延遲）、
// 日文寫法的標色 <mark> padding 讓首字右移 2px（已改 -mx-0.5）
// 不用 gotoReady：它等的 data-hydrated 只有首頁有（KeyboardShortcuts），/blog、/tools 等不到

const WIDTHS = [390, 768, 1280, 1440];
const TOL = 2;

type Target = { name: string; path: string; scope: string; fixme?: (w: number, phase: "靜止" | "動畫中") => string | false };
const TARGETS: Target[] = [
  { name: "首頁作品區", path: "/", scope: "#portfolio" },
  { name: "首頁最新記事", path: "/", scope: "section[aria-labelledby=latest-posts]" },
  { name: "記事列表", path: "/blog", scope: "main" },
  { name: "工具總覽", path: "/tools", scope: "main" },
  { name: "作品頁 kbs0830-web", path: "/projects/kbs0830-web", scope: "main" },
  { name: "作品頁 fr24-receiver", path: "/projects/fr24-receiver", scope: "main" },
  { name: "作品頁 election-map", path: "/projects/election-map", scope: "main" },
  { name: "工具 kanji-jp", path: "/tools/kanji-jp", scope: "main" },
  { name: "工具 kaohsiung-accidents", path: "/tools/kaohsiung-accidents", scope: "main" },
  { name: "工具 air-travel-stats", path: "/tools/air-travel-stats", scope: "main" },
  { name: "工具 jpy", path: "/tools/jpy", scope: "main" },
];

async function open(page: import("@playwright/test").Page, path: string) {
  await page.goto(path);
  await page.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => {});
}

for (const width of WIDTHS) {
  test.describe(`${width}px`, () => {
    test.use({ ...viewportFor(width), colorScheme: "light", serviceWorkers: "block" });

    for (const t of TARGETS) {
      test(`${t.name}：同排卡片頂端對齊（靜止）`, async ({ page }) => {
        const why = t.fixme?.(width, "靜止");
        test.fixme(!!why, why || "");
        await open(page, t.path);
        await settle(page);
        const found = await page.evaluate(alignScan, { only: ["rows"], scope: t.scope, exclude: ALIGN_EXCLUDE.map(([s]) => s), tol: TOL });
        const tops = found.filter((f) => f.kind === "同排卡片頂端不齊").map((f) => `${f.px}px：${f.sig}`);
        expect(tops, `${t.path} ${width}px`).toEqual([]);
      });

      test(`${t.name}：左緣格線、內距間距、圖示置中`, async ({ page }) => {
        const why = t.fixme?.(width, "靜止");
        test.fixme(!!why, why || "");
        await open(page, t.path);
        await settle(page);
        const found = await page.evaluate(alignScan, { only: ["left", "spacing", "icons", "rows"], scope: t.scope, exclude: ALIGN_EXCLUDE.map(([s]) => s), tol: TOL });
        expect(found.map((f) => `${f.kind} ${f.px}px：${f.sig}`), `${t.path} ${width}px`).toEqual([]);
      });

      test(`${t.name}：同排卡片頂端對齊（淡入動畫播放中）`, async ({ page }) => {
        const why = t.fixme?.(width, "動畫中");
        test.fixme(!!why, why || "");
        test.setTimeout(60_000);
        await open(page, t.path);
        const rows = await probeRevealRows(page, { scope: t.scope });
        const bad = rows.filter((r) => r.max >= TOL - 0.05).map((r) => `${r.where}：播放中最大差 ${r.max}px（捲到後 ${r.at}ms），播完 ${r.final}px`);
        expect(bad, `${t.path} ${width}px`).toEqual([]);
      });
    }
  });
}
