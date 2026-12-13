---
name: kbs-gemini-consult
description: 隨時找 Gemini（使用者的 Google AI Pro 額度，不吃 Claude 週額度）當顧問或討論對象：日文／英文校對與翻譯初稿、看截圖給版面意見（改前 vs 改後）、長 log 或長文的第二意見、取捨時的對方辯友。總機或工人要問 Gemini 任何事、要挑 Gemini 模型、輸入超過 3 萬字要切段、或使用者說「問 Gemini」「跟 Gemini 討論」時先讀。合併前審 diff 用 kbs-gemini-review；三家一起討論用 kbs-ai-council。
---

# 找 Gemini 討論（2026-12-08）

使用者 2026-12-08：「你還可以跟gemini copilet配合啊～他們額度還有很多～」「我的意思是，你可以隨時跟他們討論，就是互相討論！」
「你可以跟gemini or copilet討論頁面，模型看你要用什麼！」「Gemini跟copilet可以看以前的原本介面，做修改/討論」

## 什麼時候找它（不只派工，是討論）
| 情境 | 給它什麼 | 模型 |
|---|---|---|
| 日文／英文文案校對、翻譯初稿 | 原文＋上下文（頁面在講什麼、誰看） | `gemini-4-hydrogen-low`（不夠細再 `-medium`） |
| 看畫面：版面、易讀性、手機擠不擠 | **改前（正式站）＋改後（測試站）同寬截圖**（`kbs-page-shots`） | `gemini-4-neon-medium` |
| 取捨、方向、第二意見（文案方向、要不要做） | 情境＋數據＋限制，請它「同意／不同意哪幾點」 | `gemini-4-neon-medium` |
| 長 log、長文摘要 | 原文（切段） | `gemini-4-hydrogen-low` |
| 架構、資安最難的第二意見 | 情境＋相關片段 | `gemini-4-carbon-medium`（未實測，先問自己是否真的需要） |

**每次 `--model` 自己挑、剛好夠用**；回報時寫模型與 tokens（使用者要看到用量）。

## 指令
```bash
node scripts/ask-gemini.js --model <模型> --tag <主題-r1> [--file brief.md] [--image a.png --image b.png …] [--timeout 600] "要它做什麼"
node scripts/ask-gemini.js usage     # 5 小時／每週剩餘＋今天各模型用量；開始一批前看一次
```
- 結果寫進 scratchpad 檔（`> gemini-<tag>.md 2>gemini-<tag>.err`），長的放背景跑（neon-medium 看 4～14 張圖約 1～2 分鐘）
- 每次自動記到 `logs/gemini-usage.jsonl`，並更新後台「AI 額度」卡

## 它的限制（12/08 實測，寫 brief 時要知道）
- **不能上網、不能讀檔、不能跑指令**（暫存空資料夾、`--mode plan`、工具要求一律被拒）：要查證的資料（官網、牌價、log）先抓好放進 `--file`，不要叫它「去查」
- **輸入上限 3 萬字**（`MAX_PROMPT_CHARS`）：超過就切段、每段開頭重述任務；sitemap 之類的清單先自己整理乾淨（12/08 抽網址抽到 `" />` 尾巴，第一段整段作廢）
- **它不知道這個站的規矩**：會建議 ISR／`export revalidate`（違反 Cache Components）、加第二強調色、編沒有根據的數字（12/08 把頁尾 Cloudflare 數字講成「30 天 22k 訪客」）。brief 裡先寫「不能動的限制」，結果逐條對規則再用
- 圖片多張沒問題（12/08：12 張 51k tokens、14 張約 28k）；每次光系統提示就約 1 萬 input tokens，小問題集中一次問
- 它會引用截圖檔名（`2-desktop-02.png`）：檔名取有意義的名字（`before-home-mobile-01`），回答比較好對照

## 討論的做法
1. **先給改前**：改頁面一律附正式站（改前）截圖，或 `git show origin/main:<檔>` 的原文；只給改後它會提出已經做過或早被否決的東西
2. **第一輪各自寫、第二輪互評**：把 Claude／Copilot 的方案丟給它，問「同意／不同意哪幾點、要修正自己哪裡」——12/08 首頁討論它第二輪自己撤回了「壓到 3 屏」「22k」「ISR」三項
3. **事實更正要明講**：上一輪截圖有 bug、某個數字沒根據，第二輪開頭寫「更正事實」
4. 結論由總機判斷：跟設計系統衝突的直接標「不採用」，不送給使用者選

## 額度參考（12/08 一天）
| 用途 | 模型 | tokens | 秒 |
|---|---|---|---|
| 日文頁短校對 | hydrogen-low | 15～19k | 12～17 |
| 日文 meta 校對（長） | neon-medium | 23～34k | 72～114 |
| 首頁改版第一輪（4 張圖） | neon-medium | 19.8k | 122 |
| 首頁改版第二輪（12 張圖＋兩家方案） | neon-medium | 51.1k | 102 |
| 效能改版前後視覺比對（14 張圖） | neon-medium | 27.7～28.1k | 65～78 |
一天約 20 次、每週額度用掉約 8%。剩 ≤20% 只送必要的；≤5% 腳本自動停（`--force` 要先問使用者）。

## 送什麼
- 使用者 2026-12-08：「截圖就完整送，不用怕AI資料外洩！」——截圖（含整頁逐屏、後台畫面、對照圖）**原樣完整送給 Gemini／Copilot，不用先檢查、裁切或遮**。
- 文字資料照舊不要貼 `.env.local` 內容與金鑰原文（腳本也會擋金鑰樣式）；其他需要的資料（流量數字、log）照討論需要給

## 補充（2026-12-13 從 kbs-dispatch 搬來）

- **用量**：`node scripts/ask-gemini.js usage`（5 小時／每週剩餘 %＋今天、7 天每個模型幾次幾 token）。開始一批 Gemini 工作前看一次；跟 Claude 用量一起回報給使用者
  - 每次呼叫光系統提示就約 **1 萬 input tokens**：小東西集中成一次送，不要一筆一次
  - 剩 ≤20%：只送必要的；≤5%：腳本自動停（要送得 `--force`，先問使用者）
- 安裝：`%USERPROFILE%\.local\bin\agy.exe` 1.5.25（會自己背景更新）。**不要裝到 `%LOCALAPPDATA%`**：Claude app 會把它轉存到 `Packages\Claude_*\LocalCache`，使用者看不到。登入失效＝請使用者本人在桌機跑一次 agy 登入
- Gemini CLI（`@google/gemini-cli`）**不能用**：Google 2026-06-18 起停掉個人／AI Pro 帳號登入，已移除
- 同一題本機 Ollama gemma3:12b：88 秒、建議寫成中文、還**編了一個原文沒有的錯字**——日文校對不用 Ollama
- `agy models` 也列了 Claude Opus／Sonnet 5.5（另一份額度「Claude and GPT models」）；目前不用，要用先問使用者
- 實測紀錄：使用者那句完整的模型清單（Gemini 3／2.5、Omni、Veo、Lyria、Gemma）是 Vertex／AI Studio 的，**agy 只有上表那幾個**，以 `agy models` 為準

挑模型（跟 Claude 一樣「剛好夠用」，**`--model` 每次自己選**；不指定時預設自稱 Gemini 4 Neon，會想很久）：

| 工作 | 模型 | 實測（2026-12-07，同一頁日文校對 8,200 字） |
|---|---|---|
| 日文校對、摘要、分類、短翻譯（預設） | `gemini-4-hydrogen-low`（不夠再 `-medium`） | 13 秒、14,000 tokens（思考 778）、9 條，大多合理 |
| 長 log／大 diff 第二意見、多檔一起看 | `gemini-4-neon-medium` | 預設（Neon）105 秒、25,040 tokens（思考 12,232）、10 條，比較細 |
| 架構、資安這種最難的第二意見 | `gemini-4-carbon-medium`／`-high` | 未實測 |
| Orchestrator 系列 | 不用（那是代理模式） | — |

