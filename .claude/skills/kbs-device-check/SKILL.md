---
name: kbs-device-check
description: kbs0830_web 真機與真瀏覽器檢查：Galaxy A21s（phone-check.mjs、phone-interact.mjs：adb 無線偵錯＋CDP，量真機 LCP、捲動 fps、WebGPU、深色模式 axe，真觸控按每顆按鈕）、桌機真 Chrome＋真顯卡（desktop-check.mjs、desktop-interact.mjs，--cpu 降速、hover／鍵盤／Tab 對焦框）、BrowserStack 真 iPhone Safari（iphone-check.mjs，Playwright webkit.connect 的限制與繞法）、觸控範圍（touch-target-check.mjs）、手機落地頁效能（perf-landing.mjs）、襯線後備字型校準。**實機只用 A21s，平板不要動**。要在真手機或真 Chrome 上看畫面、量效能時讀。E2E 與單元測試見 kbs-testing。
---

# kbs-device-check：真機與真瀏覽器檢查

從 `kbs-testing` 拆出來（2026-12-13）；內容是原樣搬過來的，只有這份目錄是新的。一次只讀需要的那份 `parts/`（用 `grep -n "^#" parts/NN-*.md` 找小節）：

| 想做什麼 | 讀 |
|---|---|
| Android 真機（Galaxy A21s）：`phone-check.mjs`、`phone-interact.mjs`、全站巡版面、深色模式與按鈕動畫、首頁重算樣式；**測試中不關螢幕、量完才關** | `parts/01-a21s.md` |
| 桌機真 Chrome：`desktop-check.mjs`、`desktop-interact.mjs`、後備字型校準 `serif-fallback-check.mjs` | `parts/02-desktop.md` |
| 真 iPhone Safari（BrowserStack）：`iphone-check.mjs` 連線寫法、限制、額度 | `parts/03-iphone.md` |
| 觸控範圍 `touch-target-check.mjs`、手機落地頁效能 `perf-landing.mjs` | `parts/04-touch-perf.md` |

- **平板（Tab S9+）不要動**（2026-12-01 起，使用者：「平板不要動，測試都用A21S」）：不跑 `tablet-check.mjs`、不 adb 連平板；舊的平板小節已刪。
- 使用者偏好的原話在記憶 `feedback-device-testing-a21s`。
- 實際起 3200 驗證流程見使用者層技能 `kbs-test-3200`；E2E／單元測試見 `kbs-testing`。
