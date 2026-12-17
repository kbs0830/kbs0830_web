import type { APIRequestContext } from "@playwright/test";

// 掃整份 sitemap 的三支測試（csp、a11y-sitemap、overflow-320）共用的「要掃哪些頁」（2026-12-02，使用者：「E2E 還能再加速嗎？」）。
// 量過一次整套（607 支、9.1 分）：這三支加起來佔 72% 的工作量（csp 616 秒、a11y-sitemap 615 秒、overflow-320 550 秒，各是 458 頁逐頁開）。
// 所以分兩種模式，檢查本身一頁都沒拿掉：
//   - quick（`node scripts/test-server.js e2e` 預設，環境變數 E2E_SCAN_MODE=quick）：平常合併時用。
//       同一個模板的頁面（文章、作品、航線、月份）每族抽 FAMILY_SAMPLE 頁（平均分布）；/tools、/en/tools 這種「每頁都是不同工具」的隔一頁掃一頁；
//       其餘單獨的頁面全掃；再加上「這批改到的頁」（test-server 看 git diff，把 src/app/(zh)/blog/** 轉成路由前綴放進 E2E_SCAN_ROUTES；
//       改到 src/features/** 的元件會沿 import 找到用到它的頁，用 `=<網址>` 一頁一頁列進去，見 scripts/lib/import-graph.js）。
//       改到共用的版面／樣式（globals.css、layout、shared/ui、shared/layout…）test-server 會自動改成 full。
//   - routes（E2E_SCAN_MODE=routes，2026-12-13）：只掃 E2E_SCAN_ROUTES 列出來的頁，不加抽樣。部署後的 scripts/overflow-check.ps1 用：
//       只掃「上次部署之後改到的頁」（scripts/lib/deploy-scope.js 算），全站那一輪留給每晚
//   - full（沒設環境變數的預設，或 `e2e --full`、E2E_SCAN_MODE=full）：每一頁都掃。每晚由 watchdog 掛的 scripts/nightly-scan.ps1 對正式站跑一次，有問題寄告警信
//   - template（E2E_SCAN_MODE=template，2026-12-17）：總機 `--merge` 遇到「改到全域樣式／layout／共用元件」時用（以前是 full）。
//       sitemap 從約 1280 頁長到 1565 頁後，full 在合併時每片超過 600～900 秒逾時（多出來的頁幾乎都是同模板：13 個日本城市＋台灣三城的天氣月份頁、機場航線、文章）。
//       這個模式照「模板」抽樣：同模板（把 `<城市>-weather` 當同一個、語言分開算）每族抽 TEMPLATE_SAMPLE 頁，全域樣式壞掉會在每個模板都壞，抽 10 頁就看得到；
//       沒有同模板的頁面（每個工具、每個單獨的頁）一頁都不少。每一頁都掃留給每晚（full）；規則（WCAG、320px、CSP）一條沒放寬
// 預設是 full：直接 `playwright test`、CI 的 e2e.yml 都不會悄悄少掃。
const FAMILY_SAMPLE = 3;
const MIN_FAMILY = 8; // 同一個父路徑底下至少這麼多頁才算「同模板的一族」
const EXACT_ROUTES = new Set(["/", "/en"]); // 首頁、英文首頁只算那一頁本身，不含底下所有的頁
const TEMPLATE_SAMPLE = 10; // template 模式：每個模板抽幾頁
const DISTINCT_PARENTS = new Set(["/tools", "/en/tools"]); // 每頁都是不一樣的工具：不算同一族，改成隔一頁掃一頁

/** 模板鍵：把 `<城市>-weather` 當同一個，語言前綴（/en、/ja）保留；回傳「父路徑」，同父路徑＝同模板 */
const templateKey = (path: string) => {
  const parts = path.split("/").filter(Boolean).map((seg) => (/^[a-z-]+-weather$/.test(seg) ? "*-weather" : seg));
  return parts.length < 2 ? null : `/${parts.slice(0, -1).join("/")}`;
};

const spread = (n: number, k: number) => new Set(Array.from({ length: k }, (_, i) => Math.round((i * (n - 1)) / (k - 1))));

export const isQuickScan = () => process.env.E2E_SCAN_MODE === "quick";

const parentOf = (path: string) => {
  const parts = path.split("/").filter(Boolean);
  return parts.length < 2 ? null : `/${parts.slice(0, -1).join("/")}`;
};

/** 從 sitemap 全部路徑挑出要掃的（quick 才會少；full 原樣回傳）。固定抽樣，同一份 sitemap 每次挑的一樣 */
export function pickScanPaths(all: string[], opts: { mode?: "quick" | "full" | "routes" | "template"; routes?: string[] } = {}): string[] {
  const envMode = process.env.E2E_SCAN_MODE;
  const mode = opts.mode ?? (envMode === "quick" || envMode === "routes" || envMode === "template" ? envMode : "full");
  if (mode === "full") return all;
  const routes = (opts.routes ?? (process.env.E2E_SCAN_ROUTES ?? "").split(",")).map((r) => r.trim()).filter(Boolean);
  // 這批改到的頁：路由前綴本身，或它底下的頁；`=` 開頭＝只有這一頁（test-server 從「改到的元件 → 用到它的頁」展開的實際網址，2026-12-12）
  const hitRoute = (p: string, r: string) => (r.startsWith("=") ? p === r.slice(1) : p === r || (!EXACT_ROUTES.has(r) && p.startsWith(`${r}/`)));
  if (mode === "routes") return all.filter((p) => routes.some((r) => hitRoute(p, r)));
  if (mode === "template") {
    const groups = new Map<string, string[]>();
    for (const p of all) {
      const key = templateKey(p);
      if (key) groups.set(key, [...(groups.get(key) ?? []), p]);
    }
    const keepT = new Set<string>();
    for (const p of all) {
      const key = templateKey(p);
      const siblings = key ? groups.get(key)! : [];
      if (key && siblings.length >= MIN_FAMILY && !DISTINCT_PARENTS.has(key)) {
        if (spread(siblings.length, Math.min(TEMPLATE_SAMPLE, siblings.length)).has(siblings.indexOf(p))) keepT.add(p);
      } else keepT.add(p);
    }
    for (const p of all) if (routes.some((r) => hitRoute(p, r))) keepT.add(p);
    return all.filter((p) => keepT.has(p));
  }
  const kids = new Map<string, string[]>();
  for (const p of all) {
    const parent = parentOf(p);
    if (parent) kids.set(parent, [...(kids.get(parent) ?? []), p]);
  }
  const keep = new Set<string>();
  for (const p of all) {
    const parent = parentOf(p);
    const siblings = parent ? kids.get(parent)! : [];
    if (parent && DISTINCT_PARENTS.has(parent)) {
      if (siblings.indexOf(p) % 2 === 0) keep.add(p);
    } else if (parent && siblings.length >= MIN_FAMILY) {
      const i = siblings.indexOf(p);
      // 平均分布的 FAMILY_SAMPLE 個位置（第一個、中間、最後一個）
      const slots = new Set(Array.from({ length: FAMILY_SAMPLE }, (_, k) => Math.round((k * (siblings.length - 1)) / (FAMILY_SAMPLE - 1))));
      if (slots.has(i)) keep.add(p);
    } else keep.add(p);
  }
  for (const p of all) if (routes.some((r) => hitRoute(p, r))) keep.add(p);
  return all.filter((p) => keep.has(p));
}

/** 抓 sitemap 全部路徑 */
export async function sitemapPaths(request: APIRequestContext): Promise<string[]> {
  const xml = await (await request.get("/sitemap.xml")).text();
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
}
