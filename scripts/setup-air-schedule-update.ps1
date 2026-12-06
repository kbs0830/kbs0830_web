# 註冊「台日航班表自動更新」的排程工作 kbs0830_AirSchedule（2026-12-06，桌機限定）。不需要管理員權限，可重複執行（會覆蓋同名工作）。
# 做法跟 setup-aviation-update.ps1 一樣：登入使用者、InteractiveToken、一般權限（Limited）；使用者沒登入時不跑，StartWhenAvailable 下次登入補跑。
# 每週一 04:40（跟 04:20 的 kbs0830_AviationStats 錯開）。
#
# 執行（Windows PowerShell 5.1）：powershell -File scripts\setup-air-schedule-update.ps1
# 看結果：schtasks /query /tn kbs0830_AirSchedule /v /fo list ；log 在 logs\air-schedule-update.log
# ⚠️ 有中文，要存 UTF-8 with BOM。

$taskName = "kbs0830_AirSchedule"
$repo = Split-Path -Parent $PSScriptRoot
$script = Join-Path $repo "scripts\air-schedule-update.ps1"
$user = "$env:USERDOMAIN\$env:USERNAME"

$action = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`"" -WorkingDirectory $repo
$trigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Monday -At "04:40"
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 30) -StartWhenAvailable `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
    -Description "台日航班表自動更新：抓 TDX 航空表定，有變動就測試、commit、推到 main（scripts\air-schedule-update.ps1）" -Force | Out-Null

$t = Get-ScheduledTask -TaskName $taskName
$i = Get-ScheduledTaskInfo -TaskName $taskName
Write-Host "已註冊 $taskName：$($t.State)，下次執行 $($i.NextRunTime)"
