---
name: kbs-page-shots
description: kbs0830.com 頁面的逐屏截圖（像真人往下捲，一屏一張）與改前／改後對照：正式站（改前）vs 測試站（改後）、手機 390×844／桌機 1440×900、淺色／深色。給 Gemini 看畫面、三家討論、量手機幾個螢幕高、給使用者看對照圖時用；也教怎麼在正式站上臨時套 CSS 模擬改版（不改程式碼就能先給使用者選）。
---

# 逐屏截圖與改前改後對照（2026-12-08）

使用者 2026-12-08：「你的截圖方式有點奇怪，你的長截圖會有bug」。

## 為什麼不用 fullPage 截圖
Playwright 的 `fullPage: true` 會把視窗撐成整頁高：
- `position: fixed` 的 Hero 背景、3D canvas 被拉長（桌機 Hero 漸層變粉色、線條變形）
- `<Reveal>` 的捲動淡入（IntersectionObserver）判斷錯誤 → **整個區塊空白**（12/08 首頁「自己紹介」整塊不見，Gemini 第一輪因此誤判要砍自介）
所以一律「照真人的視窗大小、一屏一屏捲、每屏等淡入跑完再拍」。只想逐像素比字型（canvas、動畫刻意關掉）才用 `scripts/shot-compare.mjs`。

## 指令
```bash
# Git Bash 會把 --paths 的「/」改寫成 C:/Program Files/Git/，一定要加 MSYS_NO_PATHCONV=1（PowerShell 不用）
MSYS_NO_PATHCONV=1 node scripts/page-shots.mjs --out <scratchpad>/shots \
  --before https://kbs0830.com --after http://localhost:<測試站port> \
  --paths /,/tools --sizes mobile,desktop --theme light   # --theme both＝淺深都拍；--max 每頁最多幾屏（預設 12）
```
- 只帶 `--before`／`--after` 其中一個也可以；都不帶＝拍正式站（檔名前綴 `live`）
- 輸出 `<before|after|live>-<頁>-<mobile|desktop>-<light|dark>-NN.png`，每屏跟上一屏重疊 10%
- `shots.json`：每頁總高度、幾屏 → 回報「手機 4,340px＝5.1 屏 → …」直接用（使用者要看手機幾個螢幕高）
- 腳本 import `@playwright/test`，**要在正式站資料夾或有 node_modules 的地方跑**；worktree 沒有 node_modules：
  - 不要在 worktree 裡 `ln -s ../../../node_modules`（Git Bash 沒有 symlink 權限時會變成「整份複製」，12/08 複製到一半才發現）
  - 要測 worktree 裡改過的腳本：複製成正式站 `scripts/.tmp-<名>.mjs` 跑完刪掉（untracked，Stop hook 會擋沒刪的）

## 給 Gemini 看（改前 vs 改後）
`ask-gemini.js --image` 可以帶很多張（12 張實測 OK，約 5 萬 tokens）。整組完整送，不要挑幾張或裁掉一部分（它看不到全貌會誤判）。順序照 before → after、mobile → desktop，在問題裡寫清楚哪張是哪個版本。
看 `kbs-gemini-consult`。

## 在正式站臨時模擬改版（還沒寫程式就先給使用者選）
12/08 首頁 Hero「置中 vs 左對齊＋即時證據列」：用 Playwright 開正式站，`page.evaluate` 改 DOM／style 後截圖，使用者看了才決定（「靠左對齊好像不錯！」）。
- 改 style 的對象用文字或 class 片段找（Tailwind class 很長，用 `className.includes("sm:flex")` 這種）；插入的元素用 `var(--border)`、`var(--muted)`、`var(--font-mono)` 等主題變數，深色模式自動對
- 插入位置先截一次圖確認（12/08 第一次把證據列插到按鈕上面、左對齊時按鈕沒跟著靠左）
- 圖說寫「模擬、數字是示意」，用 `SendUserFile` 一次送一組（現在／方案 A／方案 B／深色）
- 範例腳本：總機 scratchpad `council-home/hero-cmp.mjs`、`hero-mobile.mjs`（一次性，不進 repo）

## 送出規則
- 使用者 2026-12-08：「截圖就完整送，不用怕AI資料外洩！」——截圖（含整頁逐屏、後台畫面、對照圖）**原樣完整送給 Gemini／Copilot，不用先檢查、裁切或遮**。
- 要討論後台畫面就截後台（要登入：測試站用 `test-server.js` 的暫存資料登入，或請使用者提供畫面）
