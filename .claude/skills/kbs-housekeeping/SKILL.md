---
name: kbs-housekeeping
description: kbs0830_web 的例行盤點：一支指令印出全部版本（Node、pnpm、每個套件 vs npm 最新、winget、Renovate PR、Dependabot 警示），以及 .claude/worktrees 健檢與安全清理（分辨真改動／只換行不同、cherry-pick 過的 commit、暫存檔，刪除時不跟著 junction 刪到正式站 node_modules）。使用者問「更新呢」「目前程式的版本」「有什麼要升級」、封存一批工人後、每週盤點、或硬碟／worktree 太多時用。
---

# kbs-housekeeping：版本盤點與 worktree 健檢（2026-12-09）

使用者 12/09：「更新呢？目前程式的版本」→ 當時手動查了十幾次；「寫+救」→ 寫成下面兩支腳本。兩支都**只讀**（除了 `--clean`），不裝任何東西。

## 1. 版本：`node scripts/versions.js`

約 4 秒（`--no-winget` 更快）。印四段：

| 段落 | 內容 | 注意 |
|---|---|---|
| 執行環境 | Node（同大版本最新、最新 LTS）、pnpm | **nodejs.org 的 security 欄位**：目前版本之後有安全性更新會標 ⚠️。winget 常晚幾天上架（12/09：26.15.0 安全更新已發布，winget 只到 26.14.0） |
| 套件 | package.json 每個直接相依：正式站 node_modules 裝的版本 → npm 最新，M／m／p | 別名照真正的套件名查（`typescript`＝TS 6 別名、`@typescript/native`＝TS 7）；Renovate 鎖版本的會註明 |
| winget | 可升級清單，★＝正式站相關（Node、cloudflared、Ollama、Git、gh） | 升 Node 要停網站（`Stop-ScheduledTask kbs0830_NextJS`）；cloudflared 是 **Windows 服務** `Cloudflared`（`Restart-Service`），都要管理員視窗，請使用者跑 |
| PR／警示 | 開著的 PR＋CI 狀態、Dependabot 安全警示 | 間接相依的警示 Renovate 不會修，要用 `pnpm-workspace.yaml` 的 overrides＋使用者跑 `pnpm install --lockfile-only` |

回報給使用者時整理成「現在 → 最新、要不要動、誰動手」；patch 交給 Renovate（每天 06:00 自動合併綠燈的），minor 每週一的 PR 使用者決定。不顯示發布日期（npm 完整 metadata 太大）：要手動升之前自己確認過了 pnpm 的 24 小時保護期。

## 2. worktree 健檢：`node scripts/worktree-health.js [--size]`

| 分類 | 意思 | 怎麼處理 |
|---|---|---|
| 要先救 | commit 不在 main（patch-id 跟標題都比過）、有真的改動、或有不是暫存的未追蹤檔 | 看內容；有用的合併或寫成待辦。**不要清** |
| 還在用? | 24 小時內動過（最後 commit 或 index 時間） | 先確認沒有工人在用（`list_sessions`） |
| 可以清 | 全部已在 main、沒改動、只剩暫存檔（截圖、ts.out、`.husky/_/`、`.playwright-mcp/`…） | `--clean` |
| 殘骸 | 不是 git worktree，只剩 `.next-test-*`／`node_modules`／空資料夾 | `--clean` |
| 保留 | `.live`、`.pr-check`、`.data-updater`、`dispatch-merge` | 永遠不清 |

- **判斷上的坑**（腳本已處理）：
  - 總機是 cherry-pick 合併，`origin/main..HEAD` 永遠不是 0，不能拿來判斷「沒推」
  - Windows 上很多檔案只差 LF/CRLF，`git status` 顯示改動但內容一樣（12/09 charming-curie 40 個檔都是這種），用 `git diff HEAD --ignore-cr-at-eol` 判斷
- **刪除的坑**：測試站 build 的 `.next-test-*/node_modules/<套件>-<hash>` 是 **junction，指向正式站的 `node_modules/.pnpm/...`**。PowerShell 5.1 的 `Remove-Item -Recurse` 可能跟著走進去，把正式站的套件刪掉。
  `--clean` 用 `scripts/lib/worktree-health.js` 的 `removeTree()`：先拆掉所有連結（只刪連結本身）再刪；`worktree-health.test.ts` 有一項測試證明連結目標不會被刪。**手動清也要照這個做，不要直接 rm -rf**
- 清之前把清單給使用者看（12/09 第一次：可以清 11 個＋殘骸 23 個，約 9 GB）。不刪分支（commit 已在 main，留著不佔空間）
- 什麼時候跑：封存一批工人後、每週一次；結果「要先救」的寫進回報

## 相關
- 點擊率前後比對：`kbs-ctr-review`
- 合併流程、收工人：`kbs-dispatch`、`kbs-merge-batch`
