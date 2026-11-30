# 註冊「高雄交通事故地圖自動更新」的排程工作 kbs0830_AccidentStats（2026-11-30，桌機限定）。不需要管理員權限，可重複執行（會覆蓋同名工作）。
#
# 跟 setup-aviation-update.ps1 同一種：登入使用者、InteractiveToken、一般權限（Limited）（理由見那支：S4U 不載入 HKCU，python3 找不到）。
# 每天 04:40 一次（航空是 04:20；兩支共用同一個 worktree 跟鎖，錯開時間）。平常只做輕量檢查、幾秒就結束；
# 警政署上新年度資料（約隔年 3 月）或 ZIP 更新時才會整批重建（下載＋解析約 5～10 分鐘），所以時間上限放 60 分鐘。
#
# 執行（Windows PowerShell 5.1）：powershell -File scripts\setup-accident-update.ps1
# 看結果：schtasks /query /tn kbs0830_AccidentStats /v /fo list ；log 在 logs\accident-stats-update.log
# ⚠️ 有中文，要存 UTF-8 with BOM。

$taskName = "kbs0830_AccidentStats"
$repo = Split-Path -Parent $PSScriptRoot
$script = Join-Path $repo "scripts\accident-stats-update.ps1"
$user = "$env:USERDOMAIN\$env:USERNAME"

$action = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`"" -WorkingDirectory $repo
$trigger = New-ScheduledTaskTrigger -Daily -At "04:40"
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 60) -StartWhenAvailable `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
    -Description "高雄交通事故地圖自動更新：檢查警政署資料有沒有更新或上新年度，有變動就重建、測試、commit、推到 main（scripts\accident-stats-update.ps1）" -Force | Out-Null

$t = Get-ScheduledTask -TaskName $taskName
$i = Get-ScheduledTaskInfo -TaskName $taskName
Write-Host "已註冊 $taskName：$($t.State)，下次執行 $($i.NextRunTime)"
