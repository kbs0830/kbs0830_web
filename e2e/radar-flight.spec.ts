import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// 自家雷達「航班號查詢」（2026-12-09）：/radar、/en/radar 的查詢區塊＋/api/radar/flight。
// 測試站不連真的雷達：這裡把假的索引（data/radar-callsigns.json）寫進 test-server 的暫存資料夾。不是 test-server 起的 server 就跳過要寫檔的測試。
// 隱私：結果只能有日期與天數——不能出現時間（HH:MM）、距離、座標、高度。
// /radar 沒有 data-hydrated（同 radar-capture.spec.ts），直接 goto 後等區塊串流進來。

test.describe.configure({ mode: "serial" });

function indexFile(baseURL: string | undefined) {
  const port = new URL(baseURL ?? "http://localhost").port;
  const dataDir = path.join(os.tmpdir(), "kbs0830-test", port, "data");
  return port && fs.existsSync(dataDir) ? path.join(dataDir, "radar-callsigns.json") : null;
}

const INDEX = {
  v: 1,
  since: "2026-12-03",
  backfilled: true,
  days: { "2026-12-03": ["CAL0104", "EVA2195"], "2026-12-04": ["SJX800"], "2026-12-05": [], "2026-12-06": ["CAL104", "EVA2195"] },
};

test.beforeEach(({ baseURL }) => {
  const file = indexFile(baseURL);
  test.skip(!file, "不是 test-server 起的 server：沒有暫存資料夾可以寫假索引");
  fs.writeFileSync(file!, JSON.stringify(INDEX));
});

for (const [url, en] of [["/radar", false], ["/en/radar", true]] as const) {
  test(`查班號 ${url}：收到過、沒收到過、看不懂`, async ({ page }) => {
    await page.goto(url);
    const box = page.getByTestId("radar-flight-lookup");
    await expect(box).toBeVisible();
    const input = box.getByRole("textbox");
    const submit = box.getByRole("button");
    // 旅客班號＋空白＋小寫，對到呼號 CAL0104／CAL104
    await input.fill("ci 104");
    await submit.click();
    const result = box.getByTestId("radar-flight-result");
    await expect(result).toContainText("CI104");
    await expect(result).toContainText(en ? "received on 2 of the 4 days recorded; most recently on 12/6" : "記錄的 4 天中，有 2 天收到，最近一次是 12/6");
    // 一天一格：4 格、2 格塗滿
    await expect(box.locator("ul[aria-hidden] > li")).toHaveCount(4);
    const text = await box.innerText();
    expect(text).not.toMatch(/\d{1,2}:\d{2}|公里|km|nm|海里|lat|lon|ft|英尺/i);
    if (en) expect(text).not.toMatch(/\p{Script=Han}/u);
    const axe = await new AxeBuilder({ page }).include('[data-testid="radar-flight-lookup"]').analyze();
    expect(axe.violations.map((v) => v.id)).toEqual([]);

    await input.fill("JX801");
    await submit.click();
    await expect(result).toContainText(en ? "not received on any of the 4 days recorded" : "記錄的 4 天裡都沒收到");

    await input.fill("hello");
    await submit.click();
    await expect(box.getByText(en ? "doesn't look like a flight number" : "看不懂這個班號")).toBeVisible();
  });
}

test("/api/radar/flight 只回日期與天數", async ({ request }) => {
  const r = await request.get("/api/radar/flight?q=BR2195");
  expect(r.status()).toBe(200);
  expect(r.headers()["cache-control"]).toBe("no-store");
  const body = await r.json();
  expect(body).toEqual({ flight: "BR2195", days: 4, hits: 2, last: "2026-12-06", from: "2026-12-03", to: "2026-12-06", dates: ["2026-12-03", "2026-12-06"] });
  expect((await request.get("/api/radar/flight?q=%3Cscript%3E")).status()).toBe(400);
});
