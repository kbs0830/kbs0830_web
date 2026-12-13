---
name: kbs-merge-batch
description: 總機把多個工人分支湊成一批合併上線的完整流程與加速做法：dispatch-merge 裡 cherry-pick、衝突怎麼處理、工人 commit 被 hook 擋時代 commit、tsc、測試站整套 E2E（合併模式 8 worker）、失敗只重跑失敗的（--last-failed）、不穩的單獨重跑、push、回查部署、看板與待辦、收 worktree。總機要合併工人分支、E2E 失敗要決定重跑什麼、或使用者說「合併快一點」時先讀。
---

# 湊批合併上線（2026-12-08）

使用者 2026-12-08：「你合併速度可以快一點嗎？有沒有優化的方法」。

## 時間都花在哪（12/08 從 log 量的）
| 步驟 | 時間 | 備註 |
|---|---|---|
| build（測試站） | 13～60 秒 | 有 `.next-test-cache` 時快 |
| 部署（deploy.ps1） | 1～1.5 分 | 不是瓶頸 |
| 合併 E2E 排隊 | 最多約 4 分（12/08 以前） | 12/08 起改成優先＋下限兩台：在跑的剩 1 台就開始 |
| **合併 E2E（全站掃描）** | 5 worker 16.9 分（688 項）→ **10 worker 10.8 分（694 項）** | 10 有 1 項負載型失敗 → 預設定 8 |
| **失敗後整套重跑** | 12/07 同一批跑了 3 輪：16.9＋16.5＋5.7 分 | **最大的浪費**，改成只重跑失敗的 |

## 流程
0. **先看有沒有在部署**（`tail -3 logs/deploy.log`；`data/deploying.lock`）：部署中不要跑吃記憶體的東西。
   12/08 14:54 部署 tsc 因記憶體不足失敗（errno 1455），原因是總機同時跑 ESLint 記憶體測試＋工人 build。
1. **一次挑齊這批**：工人回報「做完」的分支；等使用者決定的（例如 IconScout 等線條粗細）先不放。
2. **cherry-pick 一次列完**：
   ```bash
   cd .claude/worktrees/dispatch-merge && git fetch -q && git checkout -q --detach origin/main
   git cherry-pick <A1> <A2> <B1> …     # 照分支、照時間順序
   ```
   - 衝突：兩邊意圖都清楚的文字衝突（例：main 已校對成「即期」、工人新增一句）＝總機自己合併兩邊意圖；
     邏輯衝突、看不懂兩邊為什麼這樣改＝`git cherry-pick --abort`，請工人 rebase 後重交
   - 解完 `git add <檔> && GIT_EDITOR=true git cherry-pick --continue`：**sequencer 會接著把清單剩下的全部 pick 完**，不要再下一次 cherry-pick（12/08 重下一次 → 重複 pick 撞衝突，只能 `--abort` 那一次）
3. **工人 commit 被 hook 擋**（staged 檔案留在它的 worktree）：總機在它的 worktree `git commit -m "…" -- <每個檔案路徑>`（pre-commit 照跑，不要 `--no-verify`），再 cherry-pick。`.ps1` 有中日文先確認 BOM（`head -c3 檔 | od -An -tx1` 要 `ef bb bf`）。
4. **tsc**：`../../../node_modules/.bin/tsc --noEmit -p .`（worktree 沒有 node_modules，用正式站那份；1 秒左右是正常的，TS 7 原生版）
5. **測試站＋整套 E2E**（背景跑，log 寫 scratchpad）：
   ```bash
   node scripts/test-server.js start > <s>/mergeN-start.log 2>&1
   node scripts/test-server.js e2e --changed > <s>/mergeN-e2e.log 2>&1   # dispatch-merge＝總機模式：挑 spec＋改到共用檔自動全站掃描、優先（旁邊最多再 1 台）、預設 8 worker
   ```
   **看 log 開頭確認掃描範圍**：改到 `src/features/**` 的元件會印 `元件 X → 加掃 N 頁（路由 …）`（沿 import 找用到它的頁，2026-12-12 起；超過 150 頁印「改用全站掃描」，細節在 kbs-testing）。
   **確認全站掃描真的有跑**：印「每一頁都掃」時，csp／a11y-sitemap／overflow-320 要出現在跑的清單裡（12/08 以前只設環境變數、規則沒挑到就沒跑：首頁改版那批 495 項 1.5 分鐘、0 項掃描；已修，全掃時強制加這三支）。
   **等的時候平行做**：讀工人的詳細回報、`kbs-gemini-review` 請 Gemini 審大 diff、準備下一批——不要乾等。
6. **E2E 失敗，照這個順序**：
   - 先看是不是負載型不穩（`gotoReady` 等 `data-hydrated` 超過 5 秒、`toBeVisible` timeout、跟這批改動無關的頁）：
     **單獨重跑那支** `MSYS_NO_PATHCONV=1 node scripts/test-server.js e2e e2e/<那支>.spec.ts`（12/08 i18n 101 項 7.8 秒全過）
   - 真的壞了：修 → commit → **`node scripts/test-server.js e2e --last-failed`**（只跑上一輪失敗的）
     ＋ `e2e --changed --base <修之前的 HEAD>`（修正本身影響到的 spec）。
     - `--last-failed` 讀 `test-results/.last-run.json`；**單獨重跑任何一支都會覆蓋它**，所以修完先跑 `--last-failed`、再單獨重跑別的。找不到檔案時 test-server 會拒絕（Playwright 原本會整套照跑）
     只有修正碰到 `e2e/helpers.ts`、layout、`globals.css` 這類共用檔才整套重跑
   - 修正要重 build：`test-server.js start` 會沿用同一個 worktree 的編譯快取（第二次 build 比較快）
6.5 **每批先跑 `node scripts/admin-db.js blog`**：「已核准」的草稿照它印的步驟一起發（搬進 `content/blog/`、日期改當天、vitest `src/features/blog`、push 後草稿移到 `content/drafts/_published/`）。2026-12-07 使用者：「blog你要記得核准，改後台」——12/03 核准的 8 篇放了 4 天沒發。
   **commit 信箱（2026-12-07 起）**：GitHub 開了「Keep my email private＋擋下會露出信箱的推送」，作者是帳號私人信箱的 commit 推不上去。桌機 git 全域信箱已改成 GitHub 代發信箱；12/07 以前做的工人 commit 還是舊信箱，push 前在 dispatch-merge 用 `git filter-branch -f --env-filter …  origin/main..HEAD` 只改作者欄位（內容不變）。不要用 `--no-verify` 重 commit，hook 會擋。
7. **push**：`node scripts/test-server.js stop`，`git fetch -q && git rebase origin/main && git push origin HEAD:main`
8. **回查部署**（背景）：等 `logs/deploy.log` 出現 `Deploy succeeded|Deploy FAILED`，再 `curl` 正式站確認這批的改動看得到。FAILED：先看原因（記憶體？tsc？），線上會留在舊槽、不會壞
9. **收尾**：`admin-db.js todo done`、`dispatch-status.js set <名> --state merged --note "MM/DD HH:mm 上線（<hash>）"`、封存工人 session、收 worktree（**shell 的 cwd 不能在要刪的 worktree 裡**，不然刪資料夾會被拒）

## 2026-12-12 實測（一天推 4 批）
| 批 | 內容 | E2E | 結果 |
|---|---|---|---|
| 7 | 7 顆（新頁 3 個） | 475 項 | 1 項 quick-jump 不穩，正式站驗 3 次 OK 後推 |
| 8 | 3 個工具頁＋測試 | 465 項 14.3 分（全站掃描，元件影響 968 頁） | 3 失敗：2 個斷言跟不上新文字、1 個 `Target crashed`；修完只重跑那 3 支 20 項 7.6 分 |
| 9 | 4 顆 | 604 項 18.2 分 | 全過 |

- `src/features/**` 的元件改動幾乎都超過 150 頁 → 每批都是全站掃描，預估 15～20 分鐘
- 一行起站（背景 `start` 偶爾 build 完不開 server 的補救，見 kbs-test-3200）：
  `node scripts/test-server.js start > $L 2>&1; grep -q "✓ http" $L || node scripts/test-server.js start --no-build >> $L 2>&1`
- E2E 結果 log 只看 `grep -E "passed|failed|flaky|skipped"` 跟 `^  [0-9]+\) \[` 那幾行（省 token）
- 等 E2E 時 Stop hook 會問「為什麼沒推」：回一句「全站 E2E 還在跑，過了才推」即可
- 工人回報後還有背景工作（自己的 E2E）時，通知會說「最後的話沒送到」：用 SendMessage 請它「跑完用 SendMessage 回報」

## 數字怎麼調
- 合併 worker：`scripts/test-server.js` 的 `isMerge(a) ? 8 : 5`；單次強制 `TEST_E2E_WORKERS=10`。
  CPU 忙（>70%）會自動降，但**開跑瞬間的尖峰不算**（12/08 修）：旁邊剛好有 build 時 CPU 73% 曾害整輪 8→2、708 項跑 40 分鐘以上；
  現在偏忙先等最多 60 秒重量（`TEST_CPU_SETTLE_MS`），build 造成的不降，其他 E2E ≥2 台在跑或 test-server 以外吃 CPU 才降；log 會寫是誰（見 kbs-testing）。
  看 log 的「worker 從 8 降成 N」那行確認；被降了想重來就 `TEST_E2E_WORKERS=8` 強制。量新數字就更新上表
- 同時幾台 build／E2E：只在 `kbs-testing`（`parts/01-queue-speed.md`）寫；總機合併優先、旁邊最多再陪 1 台（`MERGE_COMPANIONS`）
- 不要 `--full`（每晚 `nightly-scan.ps1` 對正式站全掃）；改到共用檔、或元件影響超過 150 頁時合併模式會自己全掃

## 不要
- 不要因為一項不穩就整套重跑
- 不要在部署中、或工人 build 很多時跑記憶體重的實驗（ESLint 高並行、benchmark）
- 不要手動 `next build`＋`node scripts/server.js`；port 3100 留給 CI
