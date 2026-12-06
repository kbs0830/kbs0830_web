---
name: kbs-gemini-review
description: 合併工人分支前，請 Gemini（使用者的 Google AI Pro 額度）分段審查 diff、只找會壞的問題（資料搬家漏項、型別／執行期錯誤、行為改變、無障礙退步、Tailwind v4 方括號變數）。總機要合併大分支（diff 超過幾百行、資料搬家、共用元件）、使用者說「跟 Gemini 討論」「找 Gemini 審」，或想在花 E2E 排隊時間前先抓 bug 時用。不改 repo。
---

# Gemini 分段審查（2026-12-07）

使用者：「叫 GEMINI 跟 copilet 做事阿！你要跟他討論」。合併前的 diff 審查交給 Gemini，總機只查證它挑出來的點，不自己從頭讀幾千行。

## 一行指令

```bash
node scripts/gemini-review.js <分支> --dry-run          # 先看會切幾段、多大
node scripts/gemini-review.js <分支> --out <scratchpad>/review-<名字>   # 真的送（預設 neon-medium）
```

- 底層是 `scripts/ask-gemini.js`（一次上限 3 萬字）：這支會照檔案切段、單檔太大照 hunk、單一 hunk 太大照行，每段 ≤ 24,000 字，每段都帶檔案標頭
- 不送 `*.md`、`data/**`、圖片 PDF；送出前擋**私人區網 IP、RADAR_HOST、JSON-LD `alternateName`（本名）、金鑰樣式、私鑰**，命中就整份不送並印出第幾行（12/07 實測：registry-refactor 232k 字 → 12 段；首頁改版 63k → 3 段）
- 每段的結論行「結論：可以合併／先修再合併（N 點）」會印在終端；全文在 `--out` 資料夾的 `<分支>-NN.md`
- 模型：預設 `gemini-4-neon-medium`；只是改字／搬檔的機械 diff 用 `--model gemini-4-hydrogen-low` 省額度。開工前 `node scripts/ask-gemini.js usage` 看額度，回報時寫用了幾次

## 讀結果的規矩
1. **它的話是線索不是結論**：每一點自己打開檔案確認（它只看到 diff 片段，沒上下文，常把「搬到別的檔」誤判成「刪掉」）。把握度「低」的先看有沒有被別段的 diff 補上
2. 確認是真的 bug → `SendMessage` 給原工人修（附檔案:行號＋Gemini 原句＋你查證的結果），不要自己改工人的分支
3. 回報使用者時寫：送了幾段、它挑出幾點、幾點查證屬實、採不採用（使用者要看到「有跟 Gemini 討論」）

## 不要
- 不要送 `.env.local`、log、訪客資料、`data/`、雷達位置、本名（腳本會擋常見樣式，但不是萬能：diff 裡有 `logs/`、個資類檔案時先 `--dry-run` 自己看過）
- 不要叫 Gemini 改檔、不要把它的建議直接 apply
- 小 diff（幾十行）自己看就好，不用送

相關：Copilot 動手改小東西見 `kbs-copilot-edit`；三家一起討論設計見 `kbs-ai-council`；Gemini 額度與模型挑法見 `kbs-dispatch`「Gemini」一節。
