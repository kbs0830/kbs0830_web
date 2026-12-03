import { test, expect } from "@playwright/test";

// 雷達「捕捉率・遺失率」區塊（2026-12-03）：中英文都有出來、英文頁沒有漏翻（沒有漢字）、/api/radar 有 capture 欄位且不含座標類的鍵。
// 測試用的 data/ 是空的時候區塊顯示「資料還不夠」，有資料（RADAR_CSV_DIR 指到真的 CSV）時多一排三個數字；兩種都要過。

for (const [path, en] of [["/radar", false], ["/en/radar", true]] as const) {
  test(`雷達捕捉率區塊 ${path}`, async ({ page }) => {
    // /radar 沒有首頁的 KeyboardShortcuts（不會設 data-hydrated），不用 gotoReady：直接等區塊出現（串流進來）
    await page.goto(path);
    const box = page.getByTestId("radar-capture");
    await expect(box).toBeVisible();
    await expect(box).toContainText(en ? "Capture rate" : "捕捉率");
    const text = await box.innerText();
    expect(text).toMatch(en ? /Missed flights|Not enough data/ : /漏接航班|資料還不夠/);
    if (en) expect(text).not.toMatch(/\p{Script=Han}/u);
    // 隱私：區塊不出現任何距離數字（說明文字裡寫「不使用距離」是可以的）
    expect(text).not.toMatch(/公里|km|nautical|海里|nm/i);
  });
}

test("/api/radar 的 capture 欄位只有比例與班數", async ({ request }) => {
  const body = await (await request.get("/api/radar")).json();
  expect(body.capture).toBeTruthy();
  for (const k of ["today", "week", "month", "daily", "note"]) expect(body.capture).toHaveProperty(k);
  expect(body.capture.week).toHaveProperty("capturePct");
  expect(body.capture.week).toHaveProperty("downtimePct");
  expect(body.capture.week).toHaveProperty("noCallsignPct");
  expect(JSON.stringify(body.capture)).not.toMatch(/lat|lon|distance|range|bearing/i);
});
