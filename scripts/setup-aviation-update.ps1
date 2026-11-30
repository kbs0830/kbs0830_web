# 註冊「台日航空旅客統計自動更新」的排程工作 kbs0830_AviationStats（2026-11-30，桌機限定）。不需要管理員權限，可重複執行（會覆蓋同名工作）。
#
# 做法跟 kbs0830_YoutubeCache、kbs0830_RadarWeeklyVideo 一樣：登入使用者、InteractiveToken、一般權限（Limited）。
# 為什麼不是 S4U／Highest：S4U 不會載入使用者的登錄檔（HKCU），python3 在使用者的 PATH 裡（%LOCALAPPDATA%\Python\bin）就找不到；
# 代價是「使用者沒登入時不會跑」，StartWhenAvailable 讓它下次登入時補跑。
# 每天 04:20 一次（資料沒變就什麼都不做，約每月中旬 JNTO、25 日前後民航局更新時才會 commit＋部署）。
#
# 執行（Windows PowerShell 5.1）：powershell -File scripts\setup-aviation-update.ps1
# 看結果：schtasks /query /tn kbs0830_AviationStats /v /fo list ；log 在 logs\aviation-stats-update.log
# ⚠️ 有中文，要存 UTF-8 with BOM。

$taskName = "kbs0830_AviationStats"
$repo = Split-Path -Parent $PSScriptRoot
$script = Join-Path $repo "scripts\aviation-stats-update.ps1"
$user = "$env:USERDOMAIN\$env:USERNAME"

$action = New-ScheduledTaskAction -Execute "powershell.exe" `
    -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$script`"" -WorkingDirectory $repo
$trigger = New-ScheduledTaskTrigger -Daily -At "04:20"
$principal = New-ScheduledTaskPrincipal -UserId $user -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -ExecutionTimeLimit (New-TimeSpan -Minutes 30) -StartWhenAvailable `
    -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -MultipleInstances IgnoreNew

Register-ScheduledTask -TaskName $taskName -Action $action -Trigger $trigger -Principal $principal -Settings $settings `
    -Description "台日航空旅客統計自動更新：抓民航局＋JNTO 最新資料，有變動就測試、commit、推到 main（scripts\aviation-stats-update.ps1）" -Force | Out-Null

$t = Get-ScheduledTask -TaskName $taskName
$i = Get-ScheduledTaskInfo -TaskName $taskName
Write-Host "已註冊 $taskName：$($t.State)，下次執行 $($i.NextRunTime)"
