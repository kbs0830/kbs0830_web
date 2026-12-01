# obs-watch.js 呼叫：直播畫面（OBS 瀏覽器來源）連刷幾次都還是錯誤頁時寄告警信。
# 用 watchdog 同一套 Send-Alert（lib\notify.ps1，同一個 Key 冷卻內只寄一次）。有中文，存 UTF-8 with BOM。
param([string]$Detail = "")
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8   # 輸出會被 obs-watch 寫進 log
. (Join-Path $PSScriptRoot "lib\notify.ps1")
$r = Send-Alert -Key "obs-stuck" -CooldownMinutes 180 -Subject "🔴 直播畫面卡在錯誤頁，自動刷新沒用" `
    -Body ("OBS 的瀏覽器來源畫面是錯誤頁（Cloudflare 502 或 Chrome 連不上），但網站本身回 200；obs-watch 已自動刷新多次還是沒好。`n`n$Detail`n`n請看 OBS 畫面、logs\obs-watch.log；最後一張抓圖在暫存資料夾 kbs-obs-watch-last.png。")
Write-Output $r
