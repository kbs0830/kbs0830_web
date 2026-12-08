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

// 進度條（2026-12-07，使用者：「E2E 同時 1 台・平常約 21 秒——這東西有進度條可以看嗎？」）：
// 測試站讀自己的暫存隊伍（test-server start 設的 WORKERS_QUEUE_DIR＝<tmp>/kbs0830-test/<port>/queue）跟暫存 logs，
// 放假的號碼牌（E2E 有 [n/N] 進度、build 只有已跑時間）跟假的 deploy.log（最後一輪停在 next build），看進度條跟數字。
test("測試排隊跟部署的進度條：假號碼牌＋假部署紀錄", async ({ page }, info) => {
  const port = new URL(String(info.project.use.baseURL ?? "http://localhost")).port;
  const base = path.join(os.tmpdir(), "kbs0830-test", port);
  test.skip(!port || !fs.existsSync(path.join(base, "data")), "不是 test-server 起的 server：沒有暫存資料夾可以寫");
  const queue = path.join(base, "queue");
  const now = Date.now();
  const ticket = (kind: string, t: object, seq = 1) => {
    fs.mkdirSync(path.join(queue, kind), { recursive: true });
    const file = path.join(queue, kind, `${String(seq).padStart(8, "0")}.json`);
    // pid 用這個 Playwright worker（活著），不然看板會把牌子當成死掉的清掉
    fs.writeFileSync(file, JSON.stringify({ kind, pid: process.pid, enqueuedAt: now - 300_000, ...t }));
    return file;
  };
  // 號碼牌最後寫：看板 API 先讀 deploy.log、等 git 跑完才讀隊伍，號碼牌先寫的話可能拿到「有牌子、沒部署紀錄」的半套快照（再快取 5 秒）
  fs.mkdirSync(queue, { recursive: true });
  const files = [path.join(queue, "history.json"), path.join(base, "logs", "deploy.log")];
  // 歷史：build 平常 60 秒；E2E 兩次（整套 600 項 10 分鐘、小測試 3 項 9 秒）
  fs.writeFileSync(files[0], JSON.stringify({ build: [60_000, 60_000, 60_000], e2e: [600_000, 9000], runs: { e2e: [{ ms: 600_000, items: 600 }, { ms: 9000, items: 3 }] } }));
  const at = (agoMs: number) => new Date(now - agoMs).toISOString();
  fs.writeFileSync(
    files[1],
    [
      `[${at(600_000)}] ===== Deploy started =====`,
      `[${at(480_000)}] ===== Deploy succeeded — https://kbs0830.com updated =====`,
      `[${at(20_000)}] ===== Deploy started =====`,
      `[${at(19_000)}] git fetch origin main`,
      `[${at(18_000)}]   verifying deployment（子程式的輸出，不算步驟）`,
      `[${at(15_000)}] next build → .live/.next-a（線上是 .live/.next-b，照常服務）`,
      `[${at(5_000)}]   ✓ Compiled successfully`,
      "",
    ].join("\n"),
  );
  files.push(
    ticket("e2e", { port: 3298, root: "/x/.claude/worktrees/e2e-fake", startedAt: now - 260_000, progress: { done: 130, total: 604, at: now } }),
    ticket("build", { port: 3297, root: "/x/.claude/worktrees/build-fake", startedAt: now - 10_000 }),
    // 排隊中的總機完整 E2E（優先；12/08 前是獨佔）：等的原因寫在牌子上（2026-12-07，E2E 名額依 CPU）
    ticket("e2e", { port: 3296, root: "/x/dispatch-merge", exclusive: true, wait: "總機的完整 E2E 優先：等在跑的剩 1 台就開始" }, 2),
  );
  try {
    await page.goto("/admin/workers");
    // 看板 API 有 5 秒共用快取＋15 秒輪詢：兩塊都等到出現
    await expect(page.getByTestId("deploy-progress")).toBeVisible({ timeout: 25_000 });
    // E2E：130／604，這一輪每項 2 秒 × 剩 474 項 ≈ 16 分鐘
    const e2eBar = page.getByTestId("progress-e2e");
    await expect(e2eBar).toBeVisible({ timeout: 25_000 }); // 看板 API 有 5 秒共用快取＋15 秒輪詢
    await expect(e2eBar).toHaveAttribute("role", "progressbar");
    await expect(e2eBar).toHaveAttribute("aria-valuenow", "22");
    await expect(page.getByTestId("progress-text-e2e")).toHaveText(/^130／604・約剩 1[56] 分鐘$/);
    await expect(page.getByTestId("queue-e2e")).toContainText("e2e-fake :3298");
    // 名額依 CPU：「同時最多 N 台（依 CPU：20 執行緒）」＋現在的負載；排隊列寫等的原因、總機優先標記
    await expect(page.getByTestId("slots-e2e")).toHaveText(/^同時最多 \d 台（(依 CPU：\d+ 執行緒|TEST_E2E_SLOTS=\d+)）$/);
    await expect(page.getByTestId("load-e2e")).toHaveText(/^現在( CPU \d+%、)?可用記憶體 [\d.]+ GB$/);
    await expect(page.getByTestId("slots-build")).toHaveText(/^同時 \d 台$/);
    const waiting = page.getByTestId("waiting-e2e");
    await expect(waiting).toContainText("dispatch-merge :3296・總機完整 E2E（優先）");
    await expect(waiting).toContainText("總機的完整 E2E 優先：等在跑的剩 1 台就開始");
    // 「平常約 N」註明樣本：最近 2 次的中位數、每次 3～600 項、每項平均（609 秒 ÷ 603 項）
    await expect(page.getByTestId("typical-e2e")).toHaveText("平常約 10 分鐘（最近 2 次的中位數，每次 3～600 項）・每項約 1.0 秒");
    // build：已跑 10 秒 ÷ 平常 60 秒（看板 API 最多晚 20 秒拿到資料，留餘裕）
    const buildBar = page.getByTestId("progress-build");
    await expect(buildBar).toBeVisible();
    const pct = Number(await buildBar.getAttribute("aria-valuenow"));
    expect(pct).toBeGreaterThanOrEqual(15);
    expect(pct).toBeLessThan(100);
    await expect(page.getByTestId("progress-text-build")).toHaveText(/^\d+%・約剩 \d+ 秒$/);
    await expect(page.getByTestId("typical-build")).toHaveText("平常約 60 秒（最近 3 次的中位數）");
    // 部署：停在第 2 步 next build；已跑 20 秒 ÷ 上一次成功的 120 秒
    const deploy = page.getByTestId("deploy-progress");
    await expect(deploy).toBeVisible();
    await expect(deploy.locator('[aria-current="step"]')).toHaveText("next build");
    await expect(deploy.getByRole("listitem")).toHaveText(["抓程式碼", "next build", "切換槽", "驗證", "完成"]);
    const dPct = Number(await page.getByTestId("deploy-time").getAttribute("aria-valuenow"));
    expect(dPct).toBeGreaterThanOrEqual(15);
    expect(dPct).toBeLessThan(100);
    await expect(page.getByTestId("deploy-time-text")).toHaveText(/^已跑 \d+ 秒・約剩 \d+ 秒（平常約 2 分鐘，最近 1 次成功的平均）$/);
    await expect(page.getByText("部署中", { exact: true }).first()).toBeVisible();
  } finally {
    for (const f of files) fs.rmSync(f, { force: true });
  }
});
