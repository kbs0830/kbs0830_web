# 雷達 Shorts：每 3 天由排程工作 kbs0830_RadarWeeklyVideo 呼叫（桌機限定，data/radar.json 只在這台）
# （排程工作名稱沒有改——沒有管理員權限改不了；它指向 radar-weekly-video.ps1，那支只是轉呼叫這支。）
# 做的事：跑 scripts/radar-shorts.py（主題輪流換，資料不夠自動跳下一個）→ 成品在 data/radar-video/<日期>-<模板>/
# → 寄通知信到 otemon 信箱，夾帶 video.mp4＋cover.png，meta.txt 全文在信裡，手機上就能直接上傳 YouTube。
# 雷達斷線／資料是 0 架：python 不產生（結束碼 3），信裡寫原因。紀錄：logs/radar-video.log。上傳 YouTube 是手動。
# -DryRun：不寄信，只印信的內容（驗證用）；-DataDir／-OutRoot：用別的資料與輸出資料夾（驗證用，不動正式的）；-Template：指定模板。
# ⚠️ 這個檔有中文，要存成 UTF-8 with BOM（桌機排程用 Windows PowerShell 5.1，沒 BOM 會當 Big5 讀）。
param([switch]$DryRun, [string]$DataDir = '', [string]$OutRoot = '', [string]$Template = '', [string]$ExtraArgs = '')
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib\notify.ps1')   # Send-AlertMail：寄到 otemon.pcwork@gmail.com（自動通知專用信箱）
$root = Split-Path -Parent $PSScriptRoot
$log  = Join-Path $root 'logs\radar-video.log'
New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null

function Write-Log([string]$msg) {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $msg" | Add-Content -Path $log -Encoding UTF8
}
function Send-Report([string]$subject, [string]$body, [string[]]$files = @()) {
    if ($DryRun) {
        Write-Host "【乾跑，不寄信】標題：[kbs0830] $subject"
        Write-Host (Send-AlertMail -Subject $subject -Body $body -Attachments $files -DryRun)
        Write-Host $body
        return 'dry-run'
    }
    return (Send-AlertMail -Subject $subject -Body $body -Attachments $files)
}

$python = Join-Path $env:LOCALAPPDATA 'Python\bin\python3.exe'
if (-not (Test-Path $python)) { $python = 'python3' }
$env:PYTHONUTF8 = '1'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)  # 讀 python 的 UTF-8 輸出，不然紀錄檔中文會亂碼

$argList = @((Join-Path $root 'scripts\radar-shorts.py'))
if ($DataDir)  { $argList += @('--data-dir', $DataDir) }
if ($OutRoot)  { $argList += @('--out-root', $OutRoot) }
if ($Template) { $argList += @('--template', $Template) }
if ($ExtraArgs)   { $argList += ($ExtraArgs -split '\s+') }

try {
    Write-Log '開始產生雷達 Shorts'
    $ErrorActionPreference = 'Continue'   # 5.1 會把原生程式的 stderr 當成錯誤，這段自己看結束碼
    $out = & $python @argList 2>&1 | Out-String
    $code = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($code -eq 3) {
        # 資料不夠／雷達斷線：不是程式壞掉，是這次不該做；信裡說明原因
        $reason = if ($out -match '略過：(.+)') { $Matches[1].Trim() } else { $out.Trim() }
        Write-Log "略過：$reason"
        Write-Log ("通知信：" + (Send-Report '雷達 Shorts 這次沒做' "這次沒有產生雷達 Shorts。`n`n原因：$reason`n`n下次排程時間會再試一次。若雷達一直是離線，用 kbs-radar-check 檢查接收器。"))
        exit 0
    }
    if ($code -ne 0) { throw "python 結束碼 $code`n$out" }
    Write-Log ("完成：" + ($out.Trim() -replace "\r?\n", ' | '))
    $dir = $null
    if ($out -match '完成：(.+?)（') { $dir = $Matches[1].Trim() }
    $meta = ''
    if ($dir -and (Test-Path (Join-Path $dir 'meta.txt'))) { $meta = Get-Content (Join-Path $dir 'meta.txt') -Raw -Encoding UTF8 }
    $files = @()
    if ($dir) { $files = @(@('video.mp4', 'cover.png') | ForEach-Object { Join-Path $dir $_ }) }
    $body = "新的雷達 Shorts 做好了，影片跟封面在附件，上傳 YouTube 前先看一下。`n手機上傳：存下附件 → YouTube App →「＋」→ 發布 Short → 標題、說明複製下面 meta.txt。`n`n資料夾（桌機）：$dir`n  script.txt（旁白稿）也在這裡。`n`n----- meta.txt -----`n$meta"
    Write-Log ("通知信：" + (Send-Report '🎬 雷達 Shorts 做好了' $body $files))
} catch {
    Write-Log ("失敗：" + $_.Exception.Message)
    Write-Log ("通知信：" + (Send-Report '🔴 雷達 Shorts 產生失敗' ("錯誤：" + $_.Exception.Message + "`n`n詳見 logs\radar-video.log。")))
    exit 1
}
