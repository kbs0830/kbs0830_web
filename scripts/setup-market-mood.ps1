# 註冊「首頁今日市場氣氛」的排程工作 kbs0830_MarketMood（2026-12-14，桌機限定）。可重複執行（會覆蓋同名工作）。
#
# 做的事：每天 07:10、15:10 跑 node scripts\market-mood.js（台股加權、日經 225、那斯達克收盤＋本機 Ollama 一句氣氛句 → data\market-mood.json）。
#   07:10：美股收盤（台灣時間清晨）之後；15:10：證交所 MI_INDEX 收盤資料（約 14:30）出來之後。一天兩次，腳本自己也擋「3 小時內不重抓」。
#   FRED（日經、那斯達克）晚一天更新，所以早上那次通常是拿到前一個交易日——首頁會標資料日期。
#   輸出 append 到 logs\market-mood.log。node.exe 用正式站排程 kbs0830_NextJS 的同一支（升級 Node 時一起換）。
#
# 執行（Windows PowerShell 5.1，建議用系統管理員視窗）：powershell -ExecutionPolicy Bypass -File scripts\setup-market-mood.ps1
# 看結果：schtasks /query /tn kbs0830_MarketMood /v /fo list ；手動跑一次：Start-ScheduledTask kbs0830_MarketMood ；log 在 logs\market-mood.log
# 移除：Unregister-ScheduledTask -TaskName kbs0830_MarketMood -Confirm:$false
# ⚠️ 有中文，要存 UTF-8 with BOM。

$taskName = "kbs0830_MarketMood"
$repo = Split-Path -Parent $PSScriptRoot
$user = "$env:USERDOMAIN\$env:USERNAME"
$main = Get-ScheduledTask -TaskName "kbs0830_NextJS" -ErrorAction Stop
$node = $main.Actions[0].Execute.Trim('"')  # NextJS 排程的 Execute 自己帶引號，不去掉下面會包兩層（2026-12-16 踩到，12/14～12/16 五次全失敗）

$action = New-ScheduledTaskAction -Execute "cmd.exe" `
    -Argument "/d /c `"`"$node`" scripts\market-mood.js >> logs\market-mood.log 2>&1`"" -WorkingDirectory $repo
$triggers = @(
    (New-ScheduledTaskTrigger -Daily -At "07:10"),
    (New-ScheduledTaskTrigger -Daily -At "15:10")
)
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType S4U -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 10) -StartWhenAvailable `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $triggers -Principal $principal -Settings $settings `
    -Description "首頁今日市場氣氛：台股加權、日經 225、那斯達克收盤＋本機 Ollama 一句氣氛句 → data\market-mood.json（scripts\market-mood.js）" -Force | Out-Null

$t = Get-ScheduledTask -TaskName $taskName
$i = Get-ScheduledTaskInfo -TaskName $taskName
Write-Host "已註冊 $taskName：$($t.State)，下次執行 $($i.NextRunTime)（node=$node）"
