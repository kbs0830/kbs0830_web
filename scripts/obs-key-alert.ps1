# obs-watch.js 呼叫：OBS 瀏覽器來源的直播網址缺 k=（或不對）又補不回來時寄告警信（直播會是延遲 5 分鐘的公開版）。
# 用 watchdog 同一套 Send-Alert（lib\notify.ps1，同一個 Key 冷卻內只寄一次）。有中文，存 UTF-8 with BOM。
# 只收原因代碼，信裡不放金鑰、不放網址。
param([string]$Reason = "")
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8   # 輸出會被 obs-watch 寫進 log
. (Join-Path $PSScriptRoot "lib\notify.ps1")
$why = switch ($Reason) {
    "obs-unreachable" { "連不上 OBS 的 WebSocket（OBS 沒開，或 WebSocket 伺服器沒啟用／port 不是 4455／設了密碼）。" }
    "not-live-url"    { "OBS 來源「瀏覽器」的網址不是 /radar/live（來源名稱不對，或被換成別的頁面）。" }
    "no-env-key"      { ".env.local 沒有 RADAR_LIVE_KEY，沒有金鑰可補。" }
    "fix-failed"      { "改 OBS 來源網址失敗。" }
    "verify-failed"   { "改了 OBS 來源網址，但回讀確認沒有生效。" }
    default           { "原因代碼：$Reason" }
}
$r = Send-Alert -Key "obs-live-key" -CooldownMinutes 360 -Subject "🟠 直播可能在跑延遲版（OBS 網址缺金鑰，補不回來）" `
    -Body ("OBS 瀏覽器來源的直播網址沒有正確的 k=（或檢查不到），obs-watch 連續超過 10 分鐘補不回來；沒有金鑰時 /radar/live 是延遲 5 分鐘的公開版。`n`n原因：$why`n`n處理：開 OBS → 來源「瀏覽器」→ 屬性，網址改成 https://kbs0830.com/radar/live?k=<RADAR_LIVE_KEY>（金鑰在桌機 .env.local）；狀態檔 data\obs-live-key.json，log 在 logs\obs-watch.log。")
Write-Output $r
