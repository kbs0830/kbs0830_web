---
name: kbs-copilot-edit
description: 把「列得出每檔每行改前→改後」的機械小改動交給 GitHub Copilot CLI（使用者的 GitHub 學生方案額度，不吃 Claude 週額度）在 worktree 裡改，總機只驗 diff＋tsc＋相關 E2E 再推。改字級、改文案、改連結、逐處替換、改測試斷言、搬常數這類工作，或使用者說「叫 Copilot 做」、Claude 週額度快用完但有小改動要做時用。
---

# Copilot 動手改（2026-12-07）

## 什麼工作給 Copilot
- **能寫成「檔案:行號 改前 → 改後」清單的**：11px→12px、改一段文案、換連結、拿掉某個標籤、改斷言數字
- 不給：要判斷取捨、版面設計、翻譯、跨很多檔的重構、部署腳本、任何碰 `.env.local`／金鑰的
- 實測（12/07，hallmark A3）：7 行字級，0.32 AI Credits、22 秒、一次就對；只是三元式兩邊變一樣，總機順手簡化

## 流程
```bash
git fetch -q && git worktree add .claude/worktrees/copilot-<名字> -b claude/copilot-<名字> origin/main
cd .claude/worktrees/copilot-<名字>
copilot -p '<逐行清單：檔案、行號、改前 → 改後；哪些行不要動；不要 commit、不要跑指令、不要改其他檔；做完列出改了哪幾行>' \
  --available-tools view glob grep edit apply_patch --allow-all-tools --no-ask-user < /dev/null > <scratchpad>/copilot-<名字>.log 2>&1
git diff -U0          # 逐行對清單
```
- **一定要有 `apply_patch`**（只給 edit／write 會改不動，12/06 實測）
- cwd 是 worktree：那裡沒有 `.env.local`、`data/`，Copilot 讀不到秘密
- 結尾 log 有 `AI Credits` 與 `Tokens`，回報時寫上

## 總機驗收（不能省）
1. `git diff -U0` 每一行對清單；多改、少改、改錯就丟掉重來（`git checkout -- <檔>`），不要將就
2. `../../../node_modules/.bin/tsc --noEmit -p .`
3. `node scripts/test-server.js e2e --changed`（worktree 名不是 dispatch-merge＝工人模式，只跑相關 spec＋抽樣；12/07 A3 挑了 14 支、188 項 1.5 分鐘）
4. `git commit -m "… （Copilot CLI 照清單改、總機驗收）" -- <檔案>`（作者是 GitHub 代發信箱）→ `git fetch && git rebase origin/main && git push origin HEAD:main`
5. 看板：`node scripts/dispatch-status.js set copilot-<名字> --state merged --model "Copilot CLI（N credits）" --note "…"`

## 也可以只讀（討論、估成本、第二意見）
`--available-tools view glob grep`（不給 edit）＝唯讀顧問。使用者 12/08：「你可以隨時跟他們討論」「Gemini跟copilet可以看以前的原本介面」。
```bash
git worktree add -q --detach .claude/worktrees/council-<主題> origin/main
cp <scratchpad>/brief.md .claude/worktrees/council-<主題>/.brief.tmp.md
cd .claude/worktrees/council-<主題>
copilot -p "先讀 .brief.tmp.md。你負責程式碼視角：讀 <相關檔>，回答 brief 的問題，重點放在要動哪些檔、成本（小/中/大＋幾個檔）、效能、共用元件風險、可重用的元件。不要修改任何檔案。"   --available-tools view glob grep --allow-all-tools --no-ask-user < /dev/null > <scratchpad>/copilot-<主題>-r1.md 2>&1
```
- **看「改前」**：要它比較改版前後的寫法，在 prompt 裡寫 commit（它沒有 shell，不能自己 `git show`）：總機先 `git show <舊 commit>:<檔> > .old-<檔名>.tmp` 放進 worktree 讓它讀
- 第二輪互評：把 Claude／Gemini 的方案存成 `.brief2.tmp.md`，問「同意／不同意哪幾點、可不可行、成本多少」（12/08 它查出 `/api/hero-stats` 是 POST 不能當資料來源、雷達已有 `/api/radar` 摘要）
- log 前面是工具呼叫紀錄、最後是答案；`Changes +0 -0` 確認它真的沒改檔
- 實測：首頁討論兩輪 1.52＋2.02 credits、各 1～2 分鐘；會試著讀 worktree 外的檔案 → 被拒（正常）；「folder is not trusted」警告可忽略
- 用完刪 `.brief*.tmp.md`、`.old-*.tmp`，討論結束 `git worktree remove` 那個 worktree

## 不要
- 不要給 shell、web 工具，不要 `--dangerously-skip-permissions`
- 不要在正式站資料夾（有 `.env.local`）跑
- 不要讓它 commit／push
