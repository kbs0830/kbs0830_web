import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

// 颱風來了，小港會不會停飛（2026-12-12）：/tools/typhoon-flights。
// 不打外部服務：測試站（scripts/test-server.js）設 TYPHOON_OFFLINE=1，頁面只讀暫存 data/typhoon-fixture.json——這裡寫它決定畫面
// （平常日／颱風停飛日／看板連不到）。不是 test-server 起的 server（沒有暫存資料夾）就跳過。
// 解析、分級、一句話結論、授權碼只放標頭在 src/features/typhoon-flights/lib/*.test.ts 驗；這裡看畫面、排序、手機、axe、瀏覽器不連外部網站。
// 同一個 fixture 檔，這支裡的測試要一個一個跑。工具頁沒有 data-hydrated，用 page.goto。

test.describe.configure({ mode: "serial" });

const PAGE = "/tools/typhoon-flights";

function fixtureFile(info: TestInfo) {
  const port = new URL(String(info.project.use.baseURL ?? "http://localhost")).port;
  const dataDir = path.join(os.tmpdir(), "kbs0830-test", port, "data");
  return port && fs.existsSync(dataDir) ? path.join(dataDir, "typhoon-fixture.json") : null;
}

type Kind = "done" | "active" | "delayed" | "cancelled" | "scheduled";
const flight = (code: string, airline: string, place: string, placeCode: string, dir: "dep" | "arr", sched: string, kind: Kind, changed: string | null = null) => ({
  code, codeshares: [], airline, place, placeCode, dir, intl: true, sched, changed,
  status: kind === "cancelled" ? "取消" : kind === "delayed" ? "延誤" : "準時", kind, gate: null, aircraft: null, note: null,
});

const CALM_FLIGHTS = [
  flight("BR120", "長榮航空", "福岡", "FUK", "dep", "09:10", "done"),
  flight("IT284", "台灣虎航", "福岡", "FUK", "dep", "13:40", "scheduled"),
  flight("BR119", "長榮航空", "福岡", "FUK", "arr", "11:05", "done"),
  flight("IT285", "台灣虎航", "大阪/關西", "KIX", "dep", "10:20", "scheduled"),
  flight("CI100", "中華航空", "東京/成田", "NRT", "dep", "12:00", "scheduled"),
  flight("BR146", "長榮航空", "首爾/仁川", "ICN", "dep", "06:50", "done"),
];
const STORM_FLIGHTS = [
  flight("BR120", "長榮航空", "福岡", "FUK", "dep", "09:10", "cancelled"),
  flight("IT284", "台灣虎航", "福岡", "FUK", "dep", "13:40", "delayed", "15:20"),
  flight("BR119", "長榮航空", "福岡", "FUK", "arr", "11:05", "cancelled"),
  flight("IT285", "台灣虎航", "大阪/關西", "KIX", "dep", "10:20", "cancelled"),
  flight("CI100", "中華航空", "東京/成田", "NRT", "dep", "12:00", "cancelled"),
  flight("BR146", "長榮航空", "首爾/仁川", "ICN", "dep", "06:50", "cancelled"),
  ...Array.from({ length: 10 }, (_, i) => flight(`XX${i}`, "測試航空", "曼谷/素萬那普", "BKK", "dep", `${String(14 + (i % 8)).padStart(2, "0")}:00`, "cancelled")),
];

const feed = <T,>(value: T, ok = true) => ({ ok, at: Date.now() - 60_000, stale: false, value });
const TYPHOON = {
  source: "jma", id: "TC2418", name: "KRATHON", nameEn: "KRATHON", number: "18", kind: "typhoon", at: new Date(Date.now() - 1800_000).toISOString(),
  lat: 21.4, lon: 125, pressureHpa: 935, windMs: 50, gustMs: 70, movement: "西北西　時速 15 公里", intensity: "非常に強い", scale: null, distanceKm: 480,
};

function write(file: string, fx: Record<string, unknown>) {
  fs.writeFileSync(file, JSON.stringify(fx));
}

/** 瀏覽器有沒有直接連外部 API（只能伺服器去抓） */
function watchExternal(page: Page) {
  const hits: string[] = [];
  page.on("request", (r) => {
    if (/jma\.go\.jp|opendata\.cwa\.gov\.tw|kia\.gov\.tw\/Announce/.test(r.url())) hits.push(r.url());
  });
  return hits;
}

test("淡季平常日：寫得出『現在沒有颱風』，不像壞掉；沒有授權碼就寫台灣警報待接；福岡航線列得出來", async ({ page }, info) => {
  const file = fixtureFile(info);
  test.skip(!file, "不是 test-server 起的 server：沒有暫存資料夾可以寫 fixture");
  write(file!, { jma: feed([]), cwa: { status: "no-key", at: null, stale: false, typhoons: [], counties: [] }, board: feed(CALM_FLIGHTS) });
  const external = watchExternal(page);
  await page.goto(PAGE);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("颱風來了，小港會不會停飛");
  const v = page.getByTestId("tf-verdict");
  await expect(v).toHaveAttribute("data-tone", "calm");
  await expect(v).toContainText("現在沒有颱風，小港航班照常（今天 6 班，沒有取消）");
  await expect(v).toContainText("日本氣象廳目前沒有追蹤中的颱風");
  await expect(v).toContainText("福岡航線今天 3 班：沒有取消、沒有延誤");
  await expect(page.getByTestId("tf-no-typhoon")).toContainText("目前沒有追蹤中的颱風");
  await expect(page.getByTestId("tf-tw-pending")).toContainText("台灣氣象署的颱風警報資料待接");
  // 結論第一屏就看得到
  await expect(v).toBeInViewport();
  await expect(page.getByTestId("tf-board")).toContainText("小港機場今天 6 班");
  await expect(page.getByTestId("tf-board").getByRole("img")).toHaveAttribute("aria-label", "正常 6 班，延誤 0 班，取消 0 班");
  await expect(page.getByTestId("tf-fuk-summary")).toContainText("共 3 班（小港出發 2、抵達 1）");
  await expect(page.getByTestId("tf-jp")).toContainText("小港飛日本今天共 5 班、3 個城市");
  await expect(page.getByTestId("tf-updated")).toContainText("1 分鐘前");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/tools\/typhoon-flights$/);
  expect(await page.locator('script[type="application/ld+json"]').evaluateAll((els) => els.some((e) => (e.textContent ?? "").includes('"FAQPage"')))).toBe(true);
  for (const host of ["cwa.gov.tw", "jma.go.jp/bosai/map.html", "kia.gov.tw", "dgpa.gov.tw"]) {
    await expect(page.locator(`a[href*="${host}"]`).first(), host).toBeAttached();
  }
  expect(external, "瀏覽器不應該直接連氣象廳、氣象署、機場").toEqual([]);
});

test("颱風停飛日：一句話寫出取消班數、颱風卡片有距離、氣象署對高雄的警報、福岡與日本城市可排序", async ({ page }, info) => {
  const file = fixtureFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  const hazard = { phenomena: "海上陸上颱風", significance: "警報", start: "2026-12-12 05:30:00", end: "2026-12-13 05:30:00" };
  write(file!, {
    jma: feed([TYPHOON]),
    cwa: { status: "ok", at: Date.now() - 60_000, stale: false, typhoons: [], counties: [{ county: "高雄市", hazards: [hazard] }, { county: "屏東縣", hazards: [hazard] }, { county: "臺北市", hazards: [] }] },
    board: feed(STORM_FLIGHTS),
  });
  await page.goto(PAGE);
  const v = page.getByTestId("tf-verdict");
  await expect(v).toHaveAttribute("data-tone", "alert");
  await expect(v).toContainText("小港今天已取消 15 班（94%）、延誤 1 班");
  await expect(v).toContainText("氣象署對高雄市發布了「海上陸上颱風警報」");
  await expect(v).toContainText("18 號KRATHON（中心離小港約 480 公里）");
  await expect(v).toContainText("福岡航線今天 3 班：取消 2 班、延誤 1 班");
  const ty = page.getByTestId("tf-typhoon");
  await expect(ty).toHaveCount(1);
  await expect(ty).toContainText("中心氣壓 935 hPa");
  await expect(ty).toContainText("近中心最大風速 50 m/s（陣風 70 m/s）");
  await expect(ty).toContainText("離小港機場直線約 480 公里");
  await expect(page.getByTestId("tf-tw-ok")).toContainText("高雄市目前有颱風警報：海上陸上颱風警報");
  await expect(page.getByTestId("tf-tw-ok")).toContainText("也有颱風警報的縣市：屏東縣");
  await expect(page.getByTestId("tf-tw-pending")).toHaveCount(0);

  // 福岡：預設依時間早→晚；切「狀況」＋方向，取消與延誤排前面
  const fuk = page.getByTestId("tf-fuk");
  const times = () => fuk.locator("li").evaluateAll((els) => els.map((e) => e.querySelector("span")?.textContent?.trim()));
  await expect(async () => expect(await times()).toEqual(["09:10", "11:05", "13:40"])).toPass();
  await fuk.getByRole("combobox").selectOption("status");
  // 狀況遞增（延誤 1 ＜ 取消 2）：延誤的在最前面；按方向鈕變遞減，取消的在最前面
  await expect(fuk.locator("[data-kind]").first()).toHaveAttribute("data-kind", "delayed");
  await fuk.getByRole("button", { name: "切換排序方向" }).click();
  await expect(fuk.locator("[data-kind]").first()).toHaveAttribute("data-kind", "cancelled");
  await expect(fuk.locator("[data-kind]").last()).toHaveAttribute("data-kind", "delayed");

  // 日本城市：有狀況的排前面（預設多 → 少），可切換成少 → 多
  const jp = page.getByTestId("tf-jp");
  await expect(jp).toContainText("小港飛日本今天共 5 班、3 個城市：取消 4 班、延誤 1 班");
  // 預設「有狀況的班數 多 → 少」：福岡（取消 2、延誤 1）排第一，曼谷等沒有日本的不在清單；切成少 → 多，最後一個變成福岡
  const rows = jp.locator("li");
  await expect(rows.first()).toContainText("福岡");
  await jp.getByRole("button", { name: "切換排序方向" }).click();
  await expect(rows.last()).toContainText("福岡");
});

test("小港看板連不到：不亂說班數，颱風那塊照常；颱風來源都連不到不說沒有颱風", async ({ page }, info) => {
  const file = fixtureFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  write(file!, { jma: feed([]), cwa: { status: "no-key", at: null, stale: false, typhoons: [], counties: [] }, board: feed([], false) });
  await page.goto(PAGE);
  const v = page.getByTestId("tf-verdict");
  await expect(v).toHaveAttribute("data-tone", "unknown");
  await expect(v).toContainText("小港機場看板暫時讀不到");
  await expect(page.getByTestId("tf-board")).toHaveCount(0);
  await expect(page.getByTestId("tf-no-typhoon")).toContainText("目前沒有追蹤中的颱風");

  write(file!, { jma: feed([], false), cwa: { status: "failed", at: null, stale: true, typhoons: [], counties: [] }, board: feed(CALM_FLIGHTS) });
  await page.goto(PAGE);
  await expect(page.getByTestId("tf-verdict")).toContainText("不判斷有沒有颱風");
  await expect(page.getByTestId("tf-verdict")).not.toContainText("現在沒有颱風");
  await expect(page.getByTestId("tf-tw-failed")).toContainText("暫時讀不到");
  await expect(page.getByTestId("tf-no-typhoon")).toContainText("颱風資料暫時讀不到");
});

test("手機 390px：不橫向捲動；停飛日與平常日都過 axe；排序控制 ≥44px", async ({ page }, info) => {
  const file = fixtureFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  await page.setViewportSize({ width: 390, height: 844 });
  const hazard = { phenomena: "海上陸上颱風", significance: "警報", start: null, end: "2026-12-13 05:30:00" };
  const scenes = {
    storm: { jma: feed([TYPHOON]), cwa: { status: "ok", at: Date.now(), stale: false, typhoons: [], counties: [{ county: "高雄市", hazards: [hazard] }] }, board: feed(STORM_FLIGHTS) },
    calm: { jma: feed([]), cwa: { status: "no-key", at: null, stale: false, typhoons: [], counties: [] }, board: feed(CALM_FLIGHTS) },
  };
  for (const [name, fx] of Object.entries(scenes)) {
    write(file!, fx);
    for (const scheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(PAGE);
      await expect(page.getByTestId("tf-verdict")).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `${name}/${scheme} 橫向溢出`).toBeLessThanOrEqual(0);
      const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
      expect(axe.violations.map((x) => `${x.id}: ${x.nodes.length} ${x.nodes[0]?.target}`), `${name}/${scheme}`).toEqual([]);
      // 目視用：TYPHOON_SHOT_DIR 有設就存一張（只有手動看版面時用，平常不存）
      if (process.env.TYPHOON_SHOT_DIR) await page.screenshot({ path: path.join(process.env.TYPHOON_SHOT_DIR, `typhoon-${name}-${scheme}.png`), fullPage: true });
    }
  }
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto(PAGE);
  const sel = page.getByTestId("tf-fuk").getByRole("combobox");
  expect((await sel.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
