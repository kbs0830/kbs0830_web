import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page, type TestInfo } from "@playwright/test";

// 小港機場準點率（2026-12-12）：/tools/khh-punctuality。
// 資料是延誤記錄器的 data/airport-delays.json：測試站（scripts/test-server.js）的 DATA_DIR 是暫存資料夾，這裡自己寫一份看得出答案的記錄來決定畫面
// （沒有記錄／記了 5 天）。不是 test-server 起的 server（沒有暫存資料夾）就跳過。計算口徑在 src/features/khh-punctuality/lib/punctuality.test.ts 驗，這裡看畫面：
// 白話結論、準點定義寫在頁面上、不滿 30 天老實寫天數、樣本不足不排名、排名可切高→低／低→高、範圍切換、手機 390 不橫向捲動、axe（淺色＋深色）。
// 同一個記錄檔，這支裡的測試要一個一個跑。工具頁沒有 data-hydrated，互動用 toPass 等 hydration。

test.describe.configure({ mode: "serial" });

const PAGE = "/tools/khh-punctuality";

function delaysFile(info: TestInfo) {
  const port = new URL(String(info.project.use.baseURL ?? "http://localhost")).port;
  const dataDir = path.join(os.tmpdir(), "kbs0830-test", port, "data");
  return port && fs.existsSync(dataDir) ? path.join(dataDir, "airport-delays.json") : null;
}

const twDay = (daysAgo: number) => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(Date.now() - daysAgo * 86_400_000);
const DAYS = 5;

type Entry = { code: string; dir: "dep" | "arr"; place: string; sched: string; changed: string | null; kind: string };
/** n 班（含 cancelled 班取消、late 班晚 30 分），平均分到最近 DAYS 天；班號 <prefix><序號> */
function make(prefix: string, place: string, n: number, late: number, cancelled = 0, base = 1000): Entry[] {
  return Array.from({ length: n }, (_, i) => {
    const sched = `${String(6 + (i % 12)).padStart(2, "0")}:${String((i * 7) % 60).padStart(2, "0")}`;
    const [h, m] = sched.split(":").map(Number);
    const isLate = i < late;
    const isCancelled = !isLate && i >= n - cancelled;
    return {
      code: `${prefix}${base + i}`,
      dir: i % 2 ? "arr" : "dep",
      place,
      sched,
      changed: isLate ? `${String(h + (m + 30 >= 60 ? 1 : 0)).padStart(2, "0")}:${String((m + 30) % 60).padStart(2, "0")}` : null,
      kind: isCancelled ? "cancelled" : "done",
    };
  });
}

function seed(file: string) {
  const all = [
    ...make("BR", "福岡", 40, 4), // 90%
    ...make("CI", "福岡", 30, 12), // 60%
    ...make("IT", "大阪/關西", 24, 6), // 75%
    ...make("JX", "東京/成田", 25, 0), // 100%
    ...make("CI", "札幌", 12, 6, 0, 2000), // 樣本不足
    ...make("CX", "香港", 30, 3, 3), // 24 準點、3 延誤、3 取消 → 80%
  ];
  const days: Record<string, Record<string, Entry>> = {};
  all.forEach((e, i) => {
    const d = twDay(i % DAYS);
    (days[d] ??= {})[`${e.code}|${e.dir}|${e.sched}`] = e;
  });
  fs.writeFileSync(file, JSON.stringify({ since: twDay(DAYS - 1), days }));
}

const board = (page: Page, id: "route" | "airline") => page.getByTestId(`pu-board-${id}`);
const rowNames = async (page: Page, id: "route" | "airline") => (await board(page, id).getByTestId("pu-row").allInnerTexts()).map((t) => t.split("\n")[0].trim());

test("沒有記錄：不壞，寫「目前沒有」，準點的定義仍然在頁面上", async ({ page }, info) => {
  const file = delaysFile(info);
  test.skip(!file, "不是 test-server 起的 server：沒有暫存資料夾可以放記錄");
  fs.rmSync(file!, { force: true });
  await page.goto(PAGE);
  await expect(page.locator("html")).toHaveAttribute("lang", "zh-Hant");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("小港機場準點率");
  await expect(page.getByTestId("pu-lead")).toContainText("還沒有已經結束的班次");
  await expect(page.getByText("晚 15 分鐘以內").first()).toBeVisible();
  await expect(board(page, "route")).toHaveCount(0);
});

test("有 5 天記錄：白話結論、不滿 30 天的老實說明、日本線與福岡的答案", async ({ page }, info) => {
  const file = delaysFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  seed(file!);
  await page.goto(PAGE);
  const lead = page.getByTestId("pu-lead");
  await expect(lead).toContainText(`最近 ${DAYS} 天`);
  await expect(lead).toContainText("共有 161 班已經飛完或取消");
  await expect(lead).toContainText("取消 3 班");
  await expect(lead).toBeInViewport();
  // 準點的定義寫在第一屏附近、不滿 30 天的說明有寫
  await expect(page.getByText("準點」＝實際（預計）起降時間比表定晚 15 分鐘以內")).toBeVisible();
  await expect(page.getByTestId("pu-partial")).toContainText("還不滿 30 天");
  // 日本線：最準＝東京/成田 100%，最常晚點＝大阪/關西 75%；札幌只有 12 班：樣本不足
  const lines = page.getByTestId("pu-line");
  await expect(lines.nth(0)).toContainText("日本線共 131 班");
  await expect(lines.nth(0)).toContainText("最準的是東京/成田（100%，25 班），最常晚點的是大阪/關西（75%，24 班）");
  await expect(lines.nth(0)).toContainText("另有 1 個日本航點樣本不足，不排名");
  // 飛福岡：BR 90%、CI 60%
  await expect(lines.nth(1)).toContainText("飛福岡共 70 班：準點率 77.1%");
  await expect(lines.nth(1)).toContainText("各家航空由準到不準：長榮航空 90%（40 班）、中華航空 60%（30 班）");
  // 三個範圍的大數字
  const stats = page.getByTestId("pu-stat");
  await expect(stats).toHaveCount(3);
  await expect(stats.nth(2)).toContainText("77.1%");
  await expect(page.getByTestId("pu-updated")).toContainText("最後記錄");
});

test("航點排名：預設準點率高→低、樣本不足不排名、能切高→低／低→高、能切範圍", async ({ page }, info) => {
  const file = delaysFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  seed(file!);
  await page.goto(PAGE);
  // 日本線：成田 100、福岡 77.1、大阪 75；札幌不在排名裡
  await expect(async () => expect(await rowNames(page, "route")).toEqual(["東京/成田", "福岡", "大阪/關西"])).toPass();
  await expect(board(page, "route").getByTestId("pu-few")).toContainText("札幌");
  await expect(board(page, "route").getByTestId("pu-few")).toContainText("樣本不足");
  expect(await rowNames(page, "route")).not.toContain("札幌");
  // 切成「低 → 高」（排序方向鈕）
  await expect(async () => {
    await board(page, "route").getByRole("button", { name: /切換排序方向/ }).click();
    expect(await rowNames(page, "route")).toEqual(["大阪/關西", "福岡", "東京/成田"]);
  }).toPass({ timeout: 15_000 });
  await expect(page).toHaveURL(/route=ontime\.asc/);
  // 換欄位：取消率（日本線都是 0%，不會壞）
  await board(page, "route").getByRole("combobox").selectOption("n");
  await expect(page).toHaveURL(/route=n\.asc/);
  // 範圍：全部航點多了香港（80%）
  await board(page, "route").getByRole("button", { name: "全部航點" }).click();
  await expect(board(page, "route").getByRole("button", { name: "全部航點" })).toHaveAttribute("aria-pressed", "true");
  expect(await rowNames(page, "route")).toContain("香港");
  // 網址帶排序：重新整理還在
  await page.goto(`${PAGE}?route=ontime.desc`);
  await expect(async () => expect((await rowNames(page, "route"))[0]).toBe("東京/成田")).toPass();
});

test("航空公司排名：日本線／福岡線／全部，名稱是航空公司中文名", async ({ page }, info) => {
  const file = delaysFile(info);
  test.skip(!file, "不是 test-server 起的 server");
  seed(file!);
  await page.goto(PAGE);
  // 日本線：JX 100、BR 90、IT 75、CI（福岡 30＋札幌 12 ＝ 42 班）(18+6)/42 = 57.1
  await expect(async () => expect(await rowNames(page, "airline")).toEqual(["星宇航空JX", "長榮航空BR", "台灣虎航IT", "中華航空CI"])).toPass();
  await board(page, "airline").getByRole("button", { name: "福岡線" }).click();
  await expect(async () => expect(await rowNames(page, "airline")).toEqual(["長榮航空BR", "中華航空CI"])).toPass();
  await board(page, "airline").getByRole("button", { name: "全部" }).click();
  await expect(async () => expect(await rowNames(page, "airline")).toContain("國泰航空CX")).toPass();
  const ci = board(page, "airline").getByTestId("pu-row").filter({ hasText: "中華航空" });
  await expect(ci).toContainText("42 班");
});

for (const theme of ["light", "dark"] as const) {
  test(`手機 390（${theme}）：不橫向捲動、按鈕與排序控制 ≥44px、axe 沒有違規`, async ({ page }, info) => {
    const file = delaysFile(info);
    test.skip(!file, "不是 test-server 起的 server");
    seed(file!);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme: theme });
    await page.addInitScript((th) => localStorage.setItem("theme", th), theme);
    await page.goto(PAGE);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await expect(page.getByTestId("pu-lead")).toBeVisible();
    // 結論在第一屏（844 高）裡
    await expect(page.getByTestId("pu-lead")).toBeInViewport();
    for (const id of ["route", "airline"] as const) {
      for (const b of await board(page, id).getByRole("button").all()) {
        const box = await b.boundingBox();
        expect(box?.height ?? 0, `${id} button`).toBeGreaterThanOrEqual(44);
      }
      const sel = await board(page, id).getByRole("combobox").boundingBox();
      expect(sel?.height ?? 0).toBeGreaterThanOrEqual(44);
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, theme).toBeLessThanOrEqual(0);
    // 每一列都沒有超出視窗
    for (const r of await page.getByTestId("pu-row").all()) {
      const box = await r.boundingBox();
      expect((box?.x ?? 0) + (box?.width ?? 0), "row 右緣").toBeLessThanOrEqual(390);
    }
    const axe = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
    expect(axe.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
  });
}
