# YouTube 頻道數據快取：每小時由排程工作 kbs0830_YoutubeCache 呼叫（桌機限定）。
# 跑 scripts/lib/youtube.js → data/youtube.json，站長後台 /admin/youtube 讀它。
# .env.local 沒設 YOUTUBE_API_KEY／YOUTUBE_CHANNEL 就什麼都不做（只記一行 log）。失敗只記 log、不寄信（後台會顯示上次更新失敗）。
# ⚠️ 有中文，要存 UTF-8 with BOM（桌機排程用 Windows PowerShell 5.1）。
$root = Split-Path -Parent $PSScriptRoot
$log  = Join-Path $root 'logs\youtube-cache.log'
New-Item -ItemType Directory -Force -Path (Split-Path $log) | Out-Null
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)
$out = & node (Join-Path $root 'scripts\lib\youtube.js') 2>&1 | Out-String
"$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $($out.Trim())" | Add-Content -Path $log -Encoding UTF8
# 只留最近 500 行，免得 log 越長越大
$lines = Get-Content $log -Encoding UTF8
if ($lines.Count -gt 500) { $lines | Select-Object -Last 500 | Set-Content $log -Encoding UTF8 }
