import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { expect, test } from "@playwright/test";

// 工人看板（2026-12-02）：外部 404 的門禁在 admin.spec.ts（PATHS 有 /admin/workers、/api/admin/workers）。
// 這支：本機（等於站長）打開要看到摘要、四個區塊、noindex；API 資料形狀對；登記一個工人之後卡片出來、狀態標籤跟備註看得到。
// 登記工人＝寫測試 server 自己的 data/dispatch.json（scripts/test-server.js start 的暫存資料夾：<tmp>/kbs0830-test/<port>/data）；
// 不是 test-server 起的（例如 CI 的 3100）就找不到那個資料夾，跳過卡片那段，只驗版面。

test("/admin/workers 有摘要、工人／測試排隊／部署區塊，而且 noindex", async ({ page }) => {
  await page.goto("/admin/workers");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("工人看板");
  await expect(page.getByRole("heading", { name: /^工人\s*Workers/ })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByRole("heading", { name: /測試排隊/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: /^部署/ })).toBeVisible();
  await expect(page.getByTestId("queue-build")).toBeVisible();
  await expect(page.getByTestId("queue-e2e")).toBeVisible();
  // 測試排隊、部署在工人清單上面（2026-12-07 使用者：「應該在上面，比較重要」）
  const y = async (name: RegExp) => (await page.getByRole("heading", { name }).boundingBox())!.y;
  expect(await y(/測試排隊/)).toBeLessThan(await y(/^工人\s*Workers/));
  expect(await y(/^部署/)).toBeLessThan(await y(/^工人\s*Workers/));
  await expect(page.locator("p[aria-live=polite]").filter({ hasText: /\d+ 秒前更新/ })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByRole("link", { name: "工人", exact: true })).toHaveAttribute("aria-current", "page");
});

test("/api/admin/workers 的資料形狀，而且不帶絕對路徑", async ({ request }) => {
  const res = await request.get("/api/admin/workers");
  expect(res.status()).toBe(200);
  expect(res.headers()["cache-control"]).toContain("no-store");
  const body = await res.json();
  expect(Array.isArray(body.workers)).toBe(true);
  expect(Array.isArray(body.others)).toBe(true);
  expect(body.queue.map((k: { kind: string }) => k.kind)).toEqual(["build", "e2e"]);
  expect(typeof body.generatedAt).toBe("number");
  expect(JSON.stringify(body)).not.toMatch(/[A-Za-z]:[\/]|\\|\.env/);
});

test("登記一個工人之後，卡片顯示名字、任務、狀態、備註", async ({ page }, info) => {
  const port = new URL(String(info.project.use.baseURL ?? "http://localhost")).port;
  const dataDir = path.join(os.tmpdir(), "kbs0830-test", port, "data");
  test.skip(!port || !fs.existsSync(dataDir), "不是 test-server 起的 server：沒有暫存資料夾可以寫");
  const file = path.join(dataDir, "dispatch.json");
  fs.writeFileSync(
    file,
    JSON.stringify({
      version: 1,
      workers: [
        { name: "e2e-worker-a", task: "測試用的任務", state: "blocked", model: "sonnet", note: "要你決定 A 或 B", updatedAt: Date.now() - 120_000 },
        { name: "e2e-worker-b", task: "另一個任務", state: "working", model: "opus", note: "", updatedAt: Date.now() },
        { name: "e2e-worker-done", task: "做完的任務", state: "merged", model: "haiku", note: "已上線", updatedAt: Date.now() },
      ],
    }),
  );
  try {
    await page.goto("/admin/workers");
    const list = page.getByTestId("worker-list");
    await expect(list.locator("li")).toHaveCount(2, { timeout: 20_000 });
    // 卡住的排最前面
    const first = list.locator("li").first();
    await expect(first).toContainText("e2e-worker-a");
    await expect(first).toContainText("卡住要你決定");
    await expect(first).toContainText("測試用的任務");
    await expect(first).toContainText("要你決定 A 或 B");
    await expect(first).toContainText("sonnet");
    await expect(list.locator("li").nth(1)).toContainText("工作中");
    // 已合併不在上面的清單：收在「已合併」折疊列（預設關），點開才看得到（2026-12-07 使用者：「已合併收起來」）
    await expect(list).not.toContainText("e2e-worker-done");
    const toggle = page.getByRole("button", { name: /已合併/ });
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(toggle).toContainText("1");
    await toggle.click();
    await expect(page.getByTestId("merged-list")).toContainText("e2e-worker-done");
  } finally {
    fs.rmSync(file, { force: true });
  }
});
