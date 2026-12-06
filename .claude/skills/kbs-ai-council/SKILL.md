---
name: kbs-ai-council
description: 三家 AI（Claude 總機、Gemini、Copilot）一起討論設計或方案：同一份情境各自先寫、再互相評、總機收斂成給使用者選的方案。頁面改版（首頁、工具頁版型）、資訊架構、要不要做某功能、兩三種做法難取捨，或使用者說「你們 3 個 AI 一起討論」「跟 Gemini／Copilot 討論」時用。只產出方案與分歧點，不改 repo。
---

# 三家 AI 討論（2026-12-07）

使用者：「尤其首頁設計我想改版，你們 3 個 AI 一起討論」「你可以多跟 gemini or copilet 討論」。

## 分工
| 誰 | 看什麼 | 怎麼叫 |
|---|---|---|
| Gemini（neon-medium） | **截圖**＋情境：視覺、UX、文案 | `node scripts/ask-gemini.js --model gemini-4-neon-medium --tag <主題>-r1 --file brief.md --image a.png …` |
| Copilot（唯讀） | **程式碼**：實作成本、哪些檔、效能、共用元件風險 | worktree 裡 `copilot -p "先讀 .brief.tmp.md…" --available-tools view glob grep --allow-all-tools --no-ask-user` |
| Claude 總機 | 資料、使用者偏好與記憶、設計系統限制；最後收斂 | 自己寫 |

## 流程
1. **素材**：正式站截圖（手機 390×844 第一屏＋整頁、桌機 1440×900 第一屏；全頁截圖會漏掉捲動淡入的區塊，在 brief 註明）、區塊高度（`getBoundingClientRect`）、流量數字、限制（CLAUDE.md 的 Design Direction、Key Constraints、使用者記憶裡的偏好）
2. **brief.md**（三家共用、同一份）：情境、數據、不能動的限制、已經在做的、問題清單（目標、第一屏、順序與高度、三個最有感改動＋怎麼量、要保留的、風險）
3. **第一輪各自寫**：Gemini、Copilot 背景同時跑；**總機在看它們的答案之前先寫自己的**（`claude-r1.md`），免得被帶著走
4. **第二輪互評**：把另外兩家的方案丟給每一家，問「同意／不同意哪幾點、為什麼、你要修正什麼」
5. **收斂給使用者**：
   - 三家共識（直接做）／分歧點（列出各家立場＋總機建議，讓使用者選）／各家獨到的點
   - 每個改動標實作成本（Copilot 估的）與怎麼量成效
   - 用 `AskUserQuestion` 讓使用者選分歧點，不要自己決定改版方向
6. 使用者選完才派工（看 `kbs-dispatch`：設計判斷多的給 Opus；照清單改的給 Copilot／Haiku）

## 規矩
- 外送前檢查：截圖、brief 裡不能有本名、雷達位置、私人信箱、`.env.local` 內容、訪客個資（流量只給比例與總數）
- 每家的原文存 scratchpad，回報時附檔案路徑；寫出「誰提的」，使用者要看到真的有討論
- 跟設計系統衝突的建議（換配色、加彈跳動畫、加第二強調色）直接標「不採用：違反設計系統」，不送去讓使用者選
- 額度：Gemini 一輪約 15～25k tokens；Copilot 唯讀一輪約 0.3～1 credits。回報時一起列

相關：`kbs-gemini-review`（合併前審 diff）、`kbs-copilot-edit`（Copilot 動手改）。
