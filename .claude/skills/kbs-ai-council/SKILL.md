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
| Copilot（唯讀） | **程式碼**：實作成本、哪些檔、效能、共用元件風險 | 開一個乾淨 worktree `git worktree add --detach .claude/worktrees/council-<主題> origin/main`，brief 複製成 `.brief.tmp.md`，在裡面 `copilot -p "先讀 .brief.tmp.md…" --available-tools view glob grep --allow-all-tools --no-ask-user < /dev/null`（細節 `kbs-copilot-edit`「只讀」一節） |
| Claude 總機 | 資料、使用者偏好與記憶、設計系統限制；最後收斂 | 自己寫 |

## 流程
1. **素材**：正式站**逐屏截圖**（`kbs-page-shots`：`MSYS_NO_PATHCONV=1 node scripts/page-shots.mjs --out … --paths /`，手機 390×844＋桌機 1440×900；**不要用 fullPage 長截圖**——12/08 自介區整塊空白、Hero 背景被拉長，Gemini 第一輪因此誤判）、`shots.json` 的總高度與幾屏、各區塊高度（`getBoundingClientRect`）、流量數字（只給比例與總數）、限制（CLAUDE.md 的 Design Direction、Key Constraints、使用者記憶裡的偏好）、已經在做／做過的（admin-db `search` 找前一次討論的結論，不要重提被否決的）
2. **brief.md**（三家共用、同一份）：情境、數據、不能動的限制、已經在做的、問題清單（目標、第一屏、順序與高度、三個最有感改動＋怎麼量、要保留的、風險）
3. **第一輪各自寫**：Gemini、Copilot 背景同時跑；**總機在看它們的答案之前先寫自己的**（`claude-r1.md`），免得被帶著走
4. **第二輪互評**：把另外兩家的方案丟給每一家，問「同意／不同意哪幾點、為什麼、你要修正什麼」
   - 第二輪開頭寫「**更正事實**」：截圖有 bug、某家引用的數字沒根據、違反架構的建議（ISR 等）——12/08 Gemini 看到更正後自己撤回三項
   - Gemini 第二輪附**修正後的逐屏截圖**（不是第一輪那組）
5. **收斂給使用者**：
   - 三家共識（直接做）／分歧點（列出各家立場＋總機建議，讓使用者選）／各家獨到的點
   - 每個改動標實作成本（Copilot 估的）與怎麼量成效
   - 用 `AskUserQuestion` 讓使用者選分歧點（最多 4 題，每題標 Recommended），不要自己決定改版方向
   - 使用者回「給我看對比圖」：在正式站臨時套 CSS／DOM 模擬各選項拍對照圖（`kbs-page-shots`「臨時模擬」一節），`SendUserFile` 送；手機、桌機都要給（12/08 使用者看完桌機馬上問「手機版的部分？」）
   - 使用者選完寫進 admin-db 待辦（共識、不採用、使用者選的、原話），再派工
6. 使用者選完才派工（看 `kbs-dispatch`：設計判斷多的給 Opus；照清單改的給 Copilot／Haiku）

## 規矩
- 使用者 2026-12-08：「截圖就完整送，不用怕AI資料外洩！」——截圖（含整頁逐屏、後台畫面、對照圖）**原樣完整送給 Gemini／Copilot，不用先檢查、裁切或遮**。 brief 文字裡不要貼 `.env.local` 內容與金鑰原文
- 每家的原文存 scratchpad，回報時附檔案路徑；寫出「誰提的」，使用者要看到真的有討論
- 跟設計系統衝突的建議（換配色、加彈跳動畫、加第二強調色）直接標「不採用：違反設計系統」，不送去讓使用者選
- 額度：Gemini 一輪約 15～25k tokens；Copilot 唯讀一輪約 0.3～1 credits。回報時一起列

相關：`kbs-gemini-review`（合併前審 diff）、`kbs-copilot-edit`（Copilot 動手改）。

## 實測（12/08 首頁大改版）
- Gemini neon-medium：第一輪 4 張圖 19.8k tokens／122 秒；第二輪 12 張圖＋兩家方案 51.1k／102 秒（每週額度 92%→90%）
- Copilot 唯讀：第一輪 1.52 credits／61 秒；第二輪 2.02 credits／113 秒
- 結果：三家第一輪都推「案例導向門面」；第二輪收斂出 6 項共識、3 項不採用、4 個分歧給使用者選。全程約 25 分鐘（大多在背景跑，總機同時做別的）
- Copilot 會試著讀 worktree 外的檔案（正式站路徑）→ 被拒，正常；「folder is not trusted」警告可忽略
