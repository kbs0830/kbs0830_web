---
name: kbs-wait-and-recover
description: kbs0830_web 等待與卡住時怎麼辦：等 build／E2E 用 `run_in_background` 等通知、不要 `sleep` 輪詢（前景 sleep 被禁）；`test-server.js list` 看到「⚠ 疑似卡住」、排隊「前面還有 N 個」、殭屍 start 怎麼判斷與清（`stop --port`，不是自己開的不要砍）；指令被 `Blocked by hook`（hookify 規則）擋下時先看哪一條、照替代做法、不要換寫法硬繞；封存／開 session 被退（`archive_session` 要帶 session 標籤、遠端控制中不能開）；只讀研究型子代理不要 worktree 隔離；記憶體不足（可用 < 6 GB、commit ≥ 85%）停派。指令失敗、等太久、被擋、同一個錯誤出現第二次時先讀。
---

# kbs-wait-and-recover：等待、卡住、被擋

2026-12-13 健康檢查：這幾類失敗加起來上百次，且分散在好幾份技能裡。**這份是唯一的完整版**，其他技能只留一行指到這裡。

## 1. 等 build／E2E：背景執行等通知，不要 sleep

- `node scripts/test-server.js start|e2e` 一律 `run_in_background: true`，結束會自動通知；**不要輪詢、不要 `sleep N; tail`**（前景 `sleep` 會被擋，擋了還換個寫法繞＝浪費回合）。
- 需要中途看進度：只跑一次 `node scripts/test-server.js list`（號碼牌上有 build／E2E 進度與等的原因）。真的要等條件成立就用 Monitor 的 until 迴圈，不要固定秒數 sleep。
- 輸出只看結果：`grep -E "passed|failed|flaky|skipped"` 與失敗標題，不貼整段。
- 排隊印「前面還有 N 個」「CPU xx%，等降到 70% 以下」是**正常排隊**，不要 Ctrl+C 重來（重來會排到最後）、不要繞過、不要手動 `next build`＋`node scripts/server.js &`。同時幾台的規則只寫在 `kbs-testing` 的 `parts/01-queue-speed.md`。
- 純文件、`.claude`、腳本、單元測試的改動不用排 build（見 `kbs-testing` 該段）。

## 2. build／E2E 卡住：先判斷，再清自己的

判斷（實作在 `scripts/lib/build-watch.js`、`test-server.js` 檔頭註解）：
- `node scripts/test-server.js list` 對「跑了超過門檻都沒進度」的牌子標 **⚠ 疑似卡住**，並印清法。門檻：build `TEST_BUILD_STALL_MIN`（預設 15 分鐘）、E2E `TEST_E2E_STALL_MIN`（預設 16 分鐘）。build 與 E2E 自己也會偵測並只砍**自己 spawn 的那棵行程樹**，多數情況不用人處理。
- 沒有「⚠ 疑似卡住」＝只是慢或在排隊，等。**build 沒有卡住偵測以外的訊號，不要看 CPU 低就說卡住。**

清：
- 只清**自己開的**：`node scripts/test-server.js stop --port <port>`（對名額表／佔位登記裡的條目也會清）。沒給 port＝停掉「這個資料夾」開的全部。
- `list` 列出的別人的 server、孤兒（在聽 3200～3299 但沒登記）**只列不砍**，不是自己開的就回報總機／使用者。
- 不要 `taskkill node.exe`（hookify 會擋，也會殺到正式站）；要停測試 server 只能 `stop --port`，或砍擁有該 port 的那個 PID（查 PID 不要加 `-State Listen`）。
- 自己 worktree 的 build 快取（`.next-test-cache`）疑似被污染才重建；不同 worktree 不共用快取。

## 3. 被 hook 擋下（`Blocked by hook`）

規則在 `.claude/hookify.*.local.md`（只在桌機，不進 git）。被擋時：**先讀被擋的那條規則檔**（`/hookify:list`），照裡面的替代做法，不要換寫法硬繞。

| 規則檔 | 擋什麼 | 替代做法 |
|---|---|---|
| `block-commit-without-paths` | `git commit` 沒有 ` -- <路徑>`（共用暫存區會夾帶別人的檔案） | `git commit -m "…" -- <自己的檔案>`（worktree 與別的 repo 不擋，不帶路徑也行） |
| `block-edit-in-live-folder` | 在正式站資料夾用 Edit／Write 改追蹤檔 | 到 `.claude/worktrees/<名字>` 改；草稿、data、logs、`.env.local` 不擋 |
| `block-package-install` | `pnpm install／add／remove／update` | 不自己裝，交給 `deploy.ps1`，向使用者說明要什麼依賴變更 |
| `block-port-3100` | 用 3100（留給 CI） | `node scripts/test-server.js …`（3200～3299） |
| `block-kill-node` | `taskkill`／`Stop-Process` 對 node 名稱 | 重啟網站只用 `Stop-ScheduledTask`／`Start-ScheduledTask kbs0830_NextJS`；測試 server 用 `stop --port` |
| `block-maintenance-flag-file`／`-shell` | 建 `data/maintenance.flag` | 測試用 `MAINTENANCE_FLAG=<暫存檔>`；真的要維修先問使用者 |
| `block-framer-motion` | `package.json` 加 framer-motion／motion | 動畫用純 CSS（見 CLAUDE.md） |
| `warn-e2e-default-port`／`warn-listen-state`／`warn-ps1-encoding`／`warn-real-name` | 警告（不擋） | 照訊息：E2E 用 test-server、查 PID 不加 `-State Listen`、`.ps1` 有中日文存 UTF-8 BOM、本名不進可見檔案 |

**擋下時一定看得到原因**（2026-12-14 起）：輸出是 `hookSpecificOutput.permissionDecisionReason`（規則檔內文＋替代做法）。只看到孤零零一句「Blocked by hook」＝補丁被外掛更新蓋掉了，在桌機跑 `python3 scripts/claude-hooks/install.py --check`，`MISSING` 就不加參數重跑一次（原理與備份見該檔開頭）。
補丁還做了兩件事（`scripts/claude-hooks/hookify_scope.py`，單元測試 `python3 scripts/claude-hooks/test_scope.py`）：
- `block-commit-without-paths` 只管正式站資料夾：指令實際作用的資料夾（cwd＋`cd`＋`git -C`）是 worktree 或別的 repo 就放行；算不出來（`$變數`、子殼層的 cd、資料夾不存在）照擋。
- `block-package-install` 不看引號裡、heredoc 內文的字（grep 搜尋字串、`todo add --detail` 說明、commit 訊息）；但 `bash -c`／`powershell -Command`／`node -e`／`$()` 這類把引號內容當指令跑的寫法照舊整串比對。

**仍會誤擋**（規則是比對「指令文字」，不是比對動作）：
- 一段 Bash 裡只要有一處 `git commit` 在正式站資料夾沒有 ` -- `，**整段**被擋、前面的指令也沒跑：commit 一律單獨一個指令、帶路徑。
- 其他規則（kill-node、port-3100、maintenance-flag-shell）仍比對整串文字，搜尋這些字樣改用 Grep／Read 工具。
- 擋下後想「換個寫法繞」＝錯：繞過規則的結果就是規則要防的事（9 次部署連敗、誤進維修模式）。

## 4. session 操作（總機專用，工人不用看）

- **封存 session 第一次就帶 `session` 標籤**（`archive_session`），沒帶會被退回重來。
- **遠端控制中**：被別的 session 開出來的 session 不能 `start_session`／封存自己（`started by another session`、`still has live work … Remote Control client`）。**不要重試**（健康檢查有連續 74 次的紀錄）：直接請使用者手動開新 session、在側邊欄手動封存。細節在 `kbs-dispatch`「換總機」。
- 做完上線的工人主動封存（閒置 session 吃 commit 記憶體）；封存前確認已合併或沒有要救的東西。

## 5. 子代理

- **只讀的研究型子代理不要 worktree 隔離**：隔離後讀不到正式站 `logs/`、寫不進 `content/drafts/_research/`（健康檢查約 58 次失敗）。結果以文字回傳，由總機落檔。
- 會改程式的才 `isolation: "worktree"`，brief 寫明：`node_modules`／`data/` 用上層正式站那份、驗證走 `test-server.js`、不 push。

## 6. 資源：記憶體不足停派

- **可用記憶體 < 6 GB 或 commit ≥ 85%**：不再派新的寫程式工人，等手上的做完（2026-12-08、12-10 記憶體爆過、電腦當機過；使用者 12/13：寫程式的工人約 5 個）。
- 看法：`node scripts/test-server.js list` 印的「可用記憶體」，或工作管理員。
- Ollama 同時載兩個模型（聊天＋雷達日報／Gemma）會多吃數 GB，批次工作挑離峰。
- 閒置 session 也吃 commit：做完的就封存。
