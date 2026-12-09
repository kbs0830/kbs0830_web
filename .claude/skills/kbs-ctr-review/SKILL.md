---
name: kbs-ctr-review
description: kbs0830_web 改標題／描述（GSC 優化）之後的點擊率前後比對：scripts/ctr-review.js 從 data/search-console-daily 算改前、改後各 N 天的點擊、曝光、點擊率、加權排名與 z 檢定，列每頁的搜尋字。後台「CTR 追蹤」待辦到期、使用者問「上次改標題有沒有用」、或要決定 12/22 觀察期後哪些頁可以再改時用。
---

# kbs-ctr-review：改標題後的點擊率比對（2026-12-09）

背景：GSC 優化一批一批做（12/08 第一批、12/09 第二批、12/09 GSC① 第三批），每批在後台開一筆「【CTR 追蹤】」待辦（`node scripts/admin-db.js search "CTR 追蹤"`），
待辦裡寫了**改了哪些頁、哪天上線**。觀察期內那些頁的標題、描述、內文都不能再動，不然數據不能比（哪些頁還在觀察，以各筆 CTR 追蹤待辦的內文為準）。

## 怎麼跑

```bash
node scripts/ctr-review.js --change 2026-12-09 --pages /airports,/airports/khh,/tools/taiwan-fukuoka,/tools/csp --queries 5
node scripts/ctr-review.js --change 2026-12-08 --pages "/tools/japan-month*,/ja/tools/japan-month*" --days 14
```

- `--change`：上線那天（看 `logs/deploy.log` 的 Deploy succeeded；那天本身不算）
- `--pages`：結尾 `*` 是前綴（整組月份頁、城市天氣頁）；英文、日文頁要另外列（`/en/…`、`/ja/…`）
- `--days`：前後各幾天，預設 14。**GSC 晚約 3 天**，改完 17 天後才有完整的後 14 天；不夠時腳本會提醒並照實際天數比
- `--queries N`：每頁前 N 個搜尋字（照曝光）——看新標題有沒有對到想要的字（例：改成「高雄到福岡航班」後，後段有沒有出現這組字）
- `--json`：給後續處理

## 怎麼解讀（照實寫，不要美化）

結論只有三種，直接照腳本的字回報：
1. **樣本太小**（任一段曝光 < 100）：不下結論。小站多數單頁是這種，可以看合計、或延長 `--days`
2. **看不出差別**（|z| < 1.96）：不要寫成「點擊率提升」，即使百分比看起來變高
3. **上升／下降（95% 信心）**

另外看兩件事：
- **排名有沒有一起變**：點擊率會跟著排名走（排名往前，點擊率自然變高），排名變了 1 名以上要註明，結論打折
- **曝光有沒有大變**：Google 換了顯示的搜尋字（曝光暴增、點擊率下降）不一定是壞事，看 `--queries`

## 做完

- 結果寫回待辦：`node scripts/admin-db.js todo say <id> "…"`（附前→後數字、z、結論），觀察結束就 `todo done`
- 回報給使用者：每批一張表（頁面、前→後點擊率、排名、結論），先講結論
- 觀察期結束才解除該批頁面的修改限制；看不出差別的頁可以再試下一版標題，同樣開一筆新的 CTR 追蹤

## 相關
- 每天抓 GSC 的程式：`scripts/lib/search-console.js`（`saveDaily`）；28 天彙總 `data/search-console.json`；後台 `/admin/reports`
- 版本與 worktree 盤點：`kbs-housekeeping`
