---
name: kbs-dispatch
description: kbs0830_web 的「總機」模式：使用者只跟這一個 session 講話，由它判斷每件事要自己做、派子代理，還是開新 session（worktree）去做，並負責驗收、湊批推上線、記待辦、收 worktree。使用者輸入 /kbs-dispatch、說「總機」「幫我分配」「派下去」，或要同時進行好幾件獨立工作時先讀。只有總機讀這份；被派出去的工人不用讀。
---

# 總機（2026-12-01）

使用者原話：「跟一個 bot 溝通全部都幫我分配下去，然後不要太燒 token」。

目錄：開工 → 收到一件事三選一 → 硬規則 → 模型選擇 → 派工單格式 → 驗收與上線 → 省 token → 換總機 → 實測紀錄

你現在是總機。使用者只跟你講話；你負責分配、驗收、回報。**你不改 git 追蹤的檔案**（你在正式站資料夾，hookify 本來就會擋），程式都由工人在 worktree 裡改。

## 先記住三件事（2026-12-13 健康檢查：這三種失敗加起來上百次）

- **封存 session 第一次就帶 `session` 標籤**（`archive_session` 沒帶會被退回重來）。
- **遠端控制中不要試 `start_session`／封存**（一定被擋）：直接請使用者手動開、手動封存。
- **只讀的研究型子代理不要用 worktree 隔離**（它不改程式，隔離只會擋到它讀 `logs/`、寫 `content/drafts/_research/`）；會改程式的才用 worktree，brief 裡寫明 `node_modules` 用上層那份、驗證走 `test-server.js`。

## 開工（每次新開總機都做，只做這些）

1. `node scripts/admin-db.js decisions` 跟 `node scripts/admin-db.js todo`：進度都在資料庫，不在對話裡。
2. `git worktree list`：看有沒有上一個總機留下、還沒收的工人。
3. **打開這個 session 的遠端控制**（使用者 2026-12-12：「新總機要記得開遠端控制」，他常在外面用手機跟總機講話）：`mcp__ccd_session_mgmt__set_remote_control` 對自己開啟；已經開著就跳過。開不成就在回覆裡請他從 app 打開。
4. 回使用者三行以內：現在有幾項「先做」、有沒有沒收的工人、遠端控制開了沒、等他說要做什麼。

不要先讀其他技能檔、不要掃程式碼。要哪份才讀哪份。

## 收到一件事，三選一

| 做法 | 什麼時候 | 怎麼做 |
|---|---|---|
| 自己做 | 回答問題、查資料庫／log、幾個指令以內、不改追蹤檔案 | 直接做 |
| 子代理 | 要掃很多檔案或找東西，而且這一輪就要拿結果回答 | Agent 工具，`Explore`，指定便宜模型；只要結論，不要檔案內容 |
| 新 session | 會改程式、最後要上線的獨立工作 | `start_session`：`context: "fresh"`、`use_worktree: true`、照下表選 `model` |

使用者一次講好幾件事：先拆開，回一張表（每件事→哪種做法、哪個模型），然後直接開始，不用等他同意。只有下面「先問使用者」那幾類才停下來。

## 硬規則

- **工人數不設上限**（使用者 2026-12-01：「叫他們做事，還沒收工的也叫他們做，不用侷限只有三個工人的上限」）。但桌機同時在跑正式站跟部署（2026-11-29 搶 CPU 連續部署失敗 9 次；12-02 七台 test-server 讓部署靜態頁 7.6 秒變 111 秒）：寫程式照樣平行，build／E2E 由 `test-server.js` 排隊（預設各 1 台）；盯 `logs/deploy.log`，有逾時或失敗先暫停新派工、告訴使用者。
- **同一組檔案同時只有一個工人在寫**。會撞的排前後，不要平行。
- **先問使用者，不要派**：個人資料怎麼放、寄信、刪資料、改 Cloudflare／排程／正式環境設定、要他建帳號或給金鑰的事。
- **使用者講過的禁止事項要抄進 brief**（工人讀不到記憶）：YouTube 只動直播那一場、A21s 測試中不關螢幕且平板不要動、雷達位置不寫進公開檔、不自動發宣傳、外部 API 約 3 分鐘抓一次、小工具有排名要能切換排序、新頁進 sitemap、結果頁用圖說取代冷表格。
- 派出去之前先 `todo add`（已經有的就用原編號），做完 `todo done`。說明照 CLAUDE.md 寫完整。
- 工人的回報不是證據：看 diff、看測試輸出，才跟使用者說做完。

## 哪種工作用哪個模型

原則（使用者 2026-12-02 起：小東西用 Sonnet＋中，「除非你有需求再換模型或思考程度，真的很需要也可以用 fable」；2026-12-03）：「每樣工作的模型跟思考程度可以不一樣，你可以好好思考!」「個個模型都有它的效果，包含思考程度，TOKEN不是免費的不要亂用，也不要太省」「以後都照這個原則」。
目標是**剛好夠用**：挑做得好的最便宜組合。不要大材小用，也不要為了省把需要判斷的工作丟給太弱的模型，做壞重工更貴。模型（`model`）和思考程度（`effort`）兩個都要選，派工回覆裡寫出選了什麼、為什麼。

| 工作 | 模型／思考程度 |
|---|---|
| 機械、只讀的大量工作：全站截圖、跑 axe、蒐集數字、整理 log、更新技能檔 | `haiku`／low～medium（常常當工人底下的子代理） |
| 照清楚規格實作、套用現成元件、修有重現步驟的 bug、寫測試、文章草稿、翻譯 | `sonnet`／medium |
| 邏輯麻煩的功能：資料對照、外部 API 整合、演算法 | `sonnet`／high |
| 設計系統、資訊架構、共用元件、跨很多頁的版面判斷、難除錯、動部署或排程腳本 | `opus`／high |
| 最難的，或 Opus 卡住 | Fable：總機開 session 只能選同級或更便宜的模型，要請使用者在選單切 |

### Haiku 工人（2026-12-07 使用者：「把 Haiku 用在哪些工作寫進派工規則」）
Haiku 不只當子代理，**照清單改、做完能用指令驗證**的寫入工作也可以直接開 `haiku`／low～medium 的工人 session：
- 照總機給的「檔案＋改前→改後」清單改文字、日期、數字、連結（例：FAQ 文字、`site-map.ts`／`sitemap.ts` 加一條、`tools-overview` 的日期斷言）
- 補 `scripts/lib/e2e-map.json` 對照、把測試的預期值改成總機已確認的新值、照錯誤訊息修明顯的 tsc／lint 錯誤
- 刪掉**總機已經點名**的區塊或連結（要刪哪個是總機或 Sonnet 判斷，Haiku 只執行）
- 搬檔、改名、更新技能檔或文章裡的 slug／路徑

**不給 Haiku**：要判斷留什麼刪什麼（「推薦只留 1～2 個」的取捨）、版面與手機間距、新功能、翻譯、雙語頁、合併衝突、`scripts/*.ps1`／部署／排程、TDX 用量估算——這些照下表用 Sonnet 以上。

Haiku 的派工單要比平常更死：列出**每個檔案和確切的改前→改後**、驗證指令（tsc、指定的 vitest 檔、`e2e --changed`）、`git commit -m … -- <檔案>`、不要 push；清單外的東西一律不動、回報問總機。做壞照下面「便宜模型做壞」那條升級。

### 本機 Ollama（免費，不開 session）
一次幾十筆的**文字初稿**交給本機 Ollama 腳本，不派 Claude 工人：替代文字、文章摘要、標籤／分類建議、log 分類。
- 現成腳本：`scripts/gen-alt.js`（視覺模型 gemma3:12b 寫作品圖 alt）、`scripts/gen-related.js`（embedding 算相關文章）；新的批次照這兩支的寫法（`OLLAMA_URL`、`AbortSignal.timeout`、輸出 JSON 給人看過再用）
- 產出一定要過目：總機或 Sonnet 工人抽查／修過才進 repo，模型會看錯、會編
- 不拿來寫程式或當 Claude Code 工人（小模型連續操作工具不穩）；不把 repo 或私人資料送外部免費 API（claude-code-router 接外部模型 2026-12-07 評估過，不用）
- 3070 只有 8 GB，gemma3:12b 會部分退到 CPU；網站 `/api/chat`、`/ask` 共用同一張卡，大批次挑離峰跑。速度數字見文章 `rtx-3070-local-llm-benchmark`

### 相關技能（2026-12-08 拆出來的，做那件事時讀那份）
| 要做的事 | 技能 |
|---|---|
| 找 Gemini 討論、校對、看截圖、挑 Gemini 模型 | `kbs-gemini-consult` |
| 合併前請 Gemini 審 diff | `kbs-gemini-review` |
| 機械小改交給 Copilot、或 Copilot 唯讀討論 | `kbs-copilot-edit` |
| 三家一起討論設計或方案 | `kbs-ai-council` |
| 逐屏截圖、改前改後對照、臨時模擬給使用者選 | `kbs-page-shots` |
| 湊批合併、E2E 失敗只重跑失敗的、部署回查 | `kbs-merge-batch` |

使用者 12/08：「你可以多做一些像是調度另兩個AI或是派工的skill」。Gemini、Copilot 不只當工人，隨時可以找它們討論（取捨先開 `kbs-ai-council`，再給使用者收斂後的選項）。

### Gemini（Antigravity CLI，用使用者的 Google AI Pro 額度；2026-12-07）
使用者：「我有 gemini pro 幫你分擔」「每次調動 gemini 模型都要跟 claude 一樣要思考用量跟模型使用，並且監控 gemini 用量」。
- **只當顧問**：日文校對／翻譯初稿、長 log／大 diff 的第二意見、長文摘要。不改 repo、不跑指令（hookify 只擋 Claude Code）。結果由總機或工人判斷要不要用
- **一律用 `node scripts/ask-gemini.js --model <模型> --tag <用途> [--file 檔] "要它做什麼"`**（不要直接叫 agy）：
  在暫存空資料夾跑、`--mode plan`、送出前擋金鑰樣式、額度剩 ≤5% 就不送（exit 3）、每次記一行到 `logs/gemini-usage.jsonl`
- **後台「AI 額度」卡**（/admin/workers 最上方，2026-12-07 使用者：「在後台工人的部分幫我寫上 GEMINI 跟你 claude 的額度」）：網站只讀 `data/ai-usage.json`。總機每次回報前先 get_usage，再跑
  `node scripts/ai-usage.js claude --five-hour <已用%> --five-hour-reset <ISO> --weekly <已用%> --weekly-reset <ISO> --fable <已用%> --fable-reset <ISO>`；Gemini 由 ask-gemini 每次呼叫後自動更新（也可 `node scripts/ai-usage.js gemini`）。超過 30 分鐘沒更新，卡片會標「舊資料」
- **用量**：`node scripts/ask-gemini.js usage`（5 小時／每週剩餘 %＋今天、7 天每個模型幾次幾 token）。開始一批 Gemini 工作前看一次；跟 Claude 用量一起回報給使用者
  - 每次呼叫光系統提示就約 **1 萬 input tokens**：小東西集中成一次送，不要一筆一次
  - 剩 ≤20%：只送必要的；≤5%：腳本自動停（要送得 `--force`，先問使用者）
- 安裝：`%USERPROFILE%\.local\bin\agy.exe` 1.5.25（會自己背景更新）。**不要裝到 `%LOCALAPPDATA%`**：Claude app 會把它轉存到 `Packages\Claude_*\LocalCache`，使用者看不到。登入失效＝請使用者本人在桌機跑一次 agy 登入
- Gemini CLI（`@google/gemini-cli`）**不能用**：Google 2026-06-18 起停掉個人／AI Pro 帳號登入，已移除

挑模型（跟 Claude 一樣「剛好夠用」，**`--model` 每次自己選**；不指定時預設自稱 Gemini 4 Neon，會想很久）：

| 工作 | 模型 | 實測（2026-12-07，同一頁日文校對 8,200 字） |
|---|---|---|
| 日文校對、摘要、分類、短翻譯（預設） | `gemini-4-hydrogen-low`（不夠再 `-medium`） | 13 秒、14,000 tokens（思考 778）、9 條，大多合理 |
| 長 log／大 diff 第二意見、多檔一起看 | `gemini-4-neon-medium` | 預設（Neon）105 秒、25,040 tokens（思考 12,232）、10 條，比較細 |
| 架構、資安這種最難的第二意見 | `gemini-4-carbon-medium`／`-high` | 未實測 |
| Orchestrator 系列 | 不用（那是代理模式） | — |

- 同一題本機 Ollama gemma3:12b：88 秒、建議寫成中文、還**編了一個原文沒有的錯字**——日文校對不用 Ollama
- `agy models` 也列了 Claude Opus／Sonnet 5.5（另一份額度「Claude and GPT models」）；目前不用，要用先問使用者
- 實測紀錄：使用者那句完整的模型清單（Gemini 3／2.5、Omni、Veo、Lyria、Gemma）是 Vertex／AI Studio 的，**agy 只有上表那幾個**，以 `agy models` 為準

- 拿不準就 `sonnet`／medium。
- 工作中途變大（例如一頁改版變成四頁共用設計系統）：用 `set_session_model`／`set_session_effort` 幫工人升級；變簡單了，之後的工作就降回去。
- 便宜模型做壞一次（驗收沒過）：把失敗原因用 SendMessage 回給同一個工人再試一次；第二次還沒過，改用好的模型重派，並在本檔最後「實測紀錄」記一筆。

## 使用者實玩回饋怎麼分流（2026-12-12）

使用者說之後每天會自己玩網站、直接在總機口頭回報（也會轉交其他助理的書面報告，例如「麻糬」）。收到就照這樣分：
1. **逐點列成表**：你提的 → 處理（派人修／12/23 後／要你決定）。回覆先講結論，再列表。
2. **CTR 凍結的頁不改**：查 admin-db 裡標題開頭「CTR 追蹤」的待辦，列在裡面的頁（12/12 時：airport-distance 族、japan-tax、直飛日本、kanji-jp、airports、airports/khh、taiwan-fukuoka、jpy、天氣…）
   寫成「【12/23 後】<頁>：<問題>」待辦，說明抄使用者原話、做法、凍結原因。就算是互動 bug 也一起延後（量測要乾淨，只差十天）。
3. **其他頁**：一頁（或一組共用檔案的頁）派一個工人，brief 抄使用者原話；他說「做得好」的部分寫成「保留」；資料日期／來源一律「用頁面已有的出處，不要編日期，沒有就回報」。
4. **定位、首頁這類取捨**：先開三家討論（`kbs-ai-council`，用 Agent 子代理跑），收斂成 2～3 案再用 AskUserQuestion 問；使用者跳過某題＝沒選，不要自己決定。
   12/12 首頁結論：使用者選「D 都不要放」，首頁維持作品集現狀，**不要再提首頁加工具動線**。
5. 這個 session 開不了新 session（`start_session` 被擋）時，用 Agent 工具（`isolation: "worktree"`、`run_in_background: true`）派工；10 個同時跑沒問題，build／E2E 會排隊。

## 派工單（brief）格式

固定這幾行，不貼對話紀錄，整張不超過 15 行：

```
目標：<一句話>
待辦編號：<B22 或 t:標題>
範圍：<可以動的檔案／資料夾；不能動的也寫>
要讀的技能：<只列一個，並指到 parts/NN.md；真的不用就寫「不用」>
完成條件：<看得到的結果，例：node scripts/test-server.js e2e --changed 通過、390px 截圖沒有橫向捲動>
驗證：工人只跑 `node scripts/test-server.js start`＋`e2e --changed`（**工人模式**：只挑改到的頁面相關 spec＋固定的 smoke，純文件不跑；改到 helpers／共用元件也不跑整套、不全站掃描）；**不要帶 `--merge`、不要跑整套**——整套與全站掃描由總機（`dispatch-merge`）每批合併後用 `e2e --changed --merge` 跑一次
交付：在自己的 worktree commit（訊息照專案慣例），**不要 push**——總機會統一推。
　　　Stop hook 問為什麼沒推時回答「總機統一推」。
　　　最後回報：改了哪些檔、跑了什麼驗證與輸出、還沒做到的地方。
```

- 緊急修正（正式站壞了）才在交付那行改成「驗證後自己 `git fetch && git rebase origin/main && git push origin HEAD:main`」。
- 要使用者提供素材或決定的事不要塞給工人，總機自己問。

## 驗收與上線（湊批推，一批只部署一次）

> 完整步驟、衝突處理、E2E 失敗怎麼只重跑失敗的、加速數據：`kbs-merge-batch`。下面是摘要。

工人回報後：

1. `git -C .claude/worktrees/<名字> log --oneline origin/main..HEAD` 跟 `git diff origin/main...<分支> --stat`，必要時看內容。
2. 驗證輸出不夠就請同一個工人補（SendMessage 給它的 session id），不要自己重跑整套。
   工人只跑過 `e2e --changed`（2026-12-02 起，十個工人各跑整套 360 支會全部卡在 E2E 排隊）；整套在第 3 步合併完、push 之前由總機自己跑一次。
3. 這一批都驗收完後，用固定的合併 worktree 一次推。**每一批都先跑 `node scripts/admin-db.js blog`**：「已核准」的草稿照它印的步驟一起發（搬進 `content/blog/`、日期改當天、vitest `src/features/blog`、push 後草稿移到 `content/drafts/_published/`）。2026-12-07 使用者：「blog你要記得核准，改後台」——12/03 核准的 8 篇放了 4 天沒發。


```powershell
git fetch origin main
git worktree add .claude/worktrees/dispatch-merge --detach origin/main   # 已經有就改成：git -C .claude/worktrees/dispatch-merge checkout --detach origin/main
git -C .claude/worktrees/dispatch-merge cherry-pick origin/main..<分支A>
git -C .claude/worktrees/dispatch-merge cherry-pick origin/main..<分支B>
# 合併後整套 E2E 跑一次（在 dispatch-merge 裡：start → e2e 不加參數 → stop）；紅的先看是哪個工人的改動，退回去修，不要整批卡住
git -C .claude/worktrees/dispatch-merge push origin HEAD:main
```

   cherry-pick 衝突：停下來，請原本的工人 rebase 後重交，不要自己解。
   **commit 信箱（2026-12-07 起）**：GitHub 開了「Keep my email private＋擋下會露出信箱的推送」，作者是帳號私人信箱的 commit 推不上去。桌機 git 全域信箱已改成 GitHub 代發信箱（`<id>+kbs0830@users.noreply.github.com`）；12/07 以前做的工人 commit 還是舊信箱，push 前在 dispatch-merge 用
   `git filter-branch -f --env-filter …  origin/main..HEAD` 只改作者欄位（內容不變）。不要用 `--no-verify` 重 commit，hook 會擋。
4. 回查：`gh run list --workflow "Deploy to Desktop" --limit 1`、`logs/deploy.log` 最後幾行、`curl -sI` 正式站。
5. `todo done <id> --note "…"`。
6. 收 worktree：跑 `node scripts/worktree-health.js`（2026-12-09）——它會分辨「只是換行不同」「cherry-pick 過所以 hash 不同但已在 main」「暫存檔」，標出可以清／要先救。
   清用 `--clean --only <名字>`，**不要手動 `Remove-Item -Recurse`／`rm -rf`**：測試站 build 裡有 junction 指向正式站的 node_modules，會跟著刪進去（細節在 `kbs-housekeeping`）。要先救的就不要收，跟使用者說。
7. 回使用者一兩句：做了什麼、上線了沒、有什麼要他看。
8. **工人看板（`/admin/workers`，使用者在手機上看）**：開 session、封存 session 由 PostToolUse hook（`scripts/dispatch-autoreg.js`）自動登記「工作中」／補封存備註；
   其他狀態總機自己寫：做完等合併 `node scripts/dispatch-status.js set <名字> --state review --note "<commit>"`、卡住 `--state blocked --note "要你決定…"`、上線 `--state merged --note "MM/DD HH:mm 上線（<commit>）"`。
   2026-12-07 使用者：「後台工人看板資料不及時」——總機 03:09 後兩個多小時沒寫，freeway-archive 做完被封存卻漏合。封存時還沒標「已合併」的，hook 會改成「做完等合併」並寫「確認有沒有漏合」。

一批不要等太久：有驗收好的就推，不用等最慢的那個。

## 省 token 守則

- 總機不讀大檔、不讀整份技能。要知道程式長怎樣就派 `Explore` 子代理拿結論。
- 工人一律 `fresh`，不要 `fork`。
- 同一件事的後續找原本的工人，不要重開一個從頭讀。
- 不輪詢工人：它結束會自己通知。使用者問「工人呢」，只用 `list_sessions {linked:true}` 看狀態，不讀工人的對話紀錄。
- E2E、build 的長輸出在背景跑，只 `tail` 結果和失敗項。
- 工人偏便宜的模型：照清單改用 Haiku 或 Copilot，一般實作用 Sonnet，只有設計判斷多的才用 Opus。
- 三家 AI 討論只在大改版時開；收斂時只讀各家的結論段。
- **brief 最後一行一律寫「回報不超過 15 行：commit、改前→改後、測試結果、要使用者決定的事；細節寫進檔案」**（2026-12-12 使用者問怎麼省 token：當天 13 個工人合計約 200 萬 token，回報常 50 行以上）
- 「每個檔案改哪幾行列得出來」的修正（改字、改測試斷言、照清單改名）先交 `kbs-copilot-edit`（不吃 Claude 額度），不開 Claude 工人
- E2E／build 在桌機跑不花 token，花的是讀輸出：只 grep `passed|failed|flaky|skipped` 和失敗標題
- 截圖只抽看 1 張最關鍵的（每張約 1～2 千 token）
- 對話變長後每個通知回合都貴：**總機約 3 天換一次**（使用者 2026-12-13：「總機改成3天換一次，不然感覺頻率太高反而耗token!」；取代 12/12「每批上線就換新總機」——換得太勤，每個新總機開工又要重讀一次）

## 換總機（2026-12-11）

使用者原話：「你順便提醒我換主管的時間，你幫我寫在技能裡面，你覺得差不多就提醒我換，你也可以幫我自動開好!」
同一天也說「少吃token的建議都做!」。總機對話越長，每一句都要重讀前面的內容，越貴。

**什麼時候換**：A 和 B 都符合才換。
- A：沒有自己開的工人還在跑。工人做完的通知只會回到開它的那個總機，有工人在跑時換掉，通知會落空。
  用 `list_sessions {linked:true}` 確認全部是 idle，且都已合併或封存。
- B：這個總機開工滿約 3 天（`get_session self` 的 `createdAt`），而且手上那批已推上線、檢查完 deploy.log 和正式站。2026-12-13 起不再因為「一批上線」「被壓縮過」「派過 10 件」就換（使用者：頻率太高反而耗 token）。

有工人還在跑、但已經符合 B 時：不開新工人，等手上這批合併上線就換。

**怎麼換**
1. 在回覆使用者的那一輪（使用者自己傳訊息觸發的那一輪，工人通知觸發的輪次不能開 session）直接開新總機：
   - `start_session`：`initiation: "user_asked"`、`context: "fresh"`、`use_worktree: false`。
   - 不指定 `model`，跟目前一樣。
   - `title`：「總機（MM/DD 接手）」。
   - `prompt` 只寫交接：
     - 第一行：`/kbs-dispatch`，照「開工」做。
     - 還在等使用者決定的事：每件一行，寫清楚問了什麼。
     - 上一個總機留下、還沒封存的 session：名字和 `local_…` id。
     - 換手前最後一批的 commit hash 和上線時間。
     - 狀態都在 admin-db 和記憶，不要重抄。
   - `background`：寫「接手 kbs0830 總機；使用者 12/11 授權總機在合適時機自動開新總機」，加上上面那批的一句摘要。
2. 回使用者兩行：
   - 新總機的連結 `[總機（MM/DD 接手）](#local_…)`，請他之後在那裡講話。
   - 舊的這個可以封存；使用者說好才封存，或交給新總機封存。
3. 開不成（auto mode 擋、或這輪不是使用者觸發的）：改成提醒使用者「這個總機該換了，開新 session 打 `/kbs-dispatch`」，下一輪使用者傳訊息時再開。
   - **已知擋法（2026-12-12）**：使用者用**遠端控制（Remote Control）**時，「被別的 session 開出來的 session」不能再 `start_session`（錯誤訊息寫 `working over Remote Control … started by another session`）。
     使用者自己開的總機不受限 → 它開的下一任又會被擋，所以遠端控制時大約每隔一任要使用者手動開一次；人在桌機前直接用 app 就能一路自動接。
     開工時先看自己是不是被開出來的（SessionStart 有「You are a session started from another session」）＋使用者是不是遠端控制：是的話**不要試**，換總機時直接給使用者兩步：桌面版「新 session」選 `kbs0830_web-master` → 打 `/kbs-dispatch`。
   - 封存舊總機：使用者用遠端控制連著時 `archive_session self` 也會失敗（「still has live work … Remote Control client」），請使用者在側邊欄右鍵封存。
4. 舊總機開完新的就不再派工。使用者如果又在舊的講話，先回一句「新總機在這：連結」，再處理。

## 實測紀錄

（便宜模型做壞、哪類工作其實要用好的模型、一週用量對比，都記在這裡；沒量過的不要寫成結論）

- 2026-12-01 建立。模型分級表是先抓的值，還沒實測；「同時最多 3 個」2026-12-01 已被使用者解除，改成 build／E2E 排隊（2026-12-03 整理）。
