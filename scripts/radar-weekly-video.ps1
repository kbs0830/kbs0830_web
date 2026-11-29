# 雷達週報短片：每週日由排程工作 kbs0830_RadarWeeklyVideo 呼叫（桌機限定，data/radar.json 只在這台）
# 做的事：跑 scripts/radar-weekly-video.py → 成品在 data/radar-video/<日期>/（video.mp4、cover.png、meta.txt）
# 紀錄：logs/radar-video.log。上傳 YouTube 要手動（需要登入帳號授權）。
# ⚠️ 這個檔有中文，要存成 UTF-8 with BOM（桌機排程用 Windows PowerShell 5.1，沒 BOM 會當 Big5 讀）。
$ErrorActionPreference = 'Stop'
. (Join-Path $PSScriptRoot 'lib\notify.ps1')   # Send-AlertMail：寄到 otemon.pcwork@gmail.com（自動通知專用信箱）
$root = Split-Path -Parent $PSScriptRoot
$log  = Join-Path $root 'logs\radar-video.log'
New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null

function Write-Log([string]$msg) {
    "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $msg" | Add-Content -Path $log -Encoding UTF8
}

$python = Join-Path $env:LOCALAPPDATA 'Python\bin\python3.exe'
if (-not (Test-Path $python)) { $python = 'python3' }
$env:PYTHONUTF8 = '1'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)  # 讀 python 的 UTF-8 輸出，不然紀錄檔中文會亂碼

try {
    Write-Log '開始產生雷達週報短片'
    $out = & $python (Join-Path $root 'scripts\radar-weekly-video.py') 2>&1 | Out-String
    if ($LASTEXITCODE -ne 0) { throw "python 結束碼 $LASTEXITCODE`n$out" }
    Write-Log ("完成：" + ($out.Trim() -replace "\r?\n", ' | '))
    # 通知信：成品資料夾＋meta.txt 全文（標題、說明欄、備選標題），複製貼上就能上傳
    $dir = $null
    if ($out -match '完成：(.+?)（') { $dir = $Matches[1].Trim() }
    $meta = ''
    if ($dir -and (Test-Path (Join-Path $dir 'meta.txt'))) { $meta = Get-Content (Join-Path $dir 'meta.txt') -Raw -Encoding UTF8 }
    $body = "本週雷達週報短片做好了，上傳 YouTube 前先看一下。`n`n資料夾：$dir`n  video.mp4（影片）、cover.png（封面）、script.txt（旁白稿）`n`n----- meta.txt -----`n$meta"
    Write-Log ("通知信：" + (Send-AlertMail -Subject '🎬 雷達週報短片做好了' -Body $body))
} catch {
    Write-Log ("失敗：" + $_.Exception.Message)
    Write-Log ("通知信：" + (Send-AlertMail -Subject '🔴 雷達週報短片產生失敗' -Body ("錯誤：" + $_.Exception.Message + "`n`n詳見 logs\radar-video.log。")))
    exit 1
}
