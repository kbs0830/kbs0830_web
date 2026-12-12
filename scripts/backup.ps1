# 每日備份：把「不在 git 裡、壞了會真的不見」的東西存兩份。
#   1. 本機 D:\04_專案與工作\02_kbs0830\<日期>\（2026-11-23 從 D:\Backups 搬來，跟其他專案備份放一起）：原檔直接放（跟來源同一台機器、同等信任），保留 30 份。
#      D: 是另一顆實體硬碟（C: 是 NVMe、D: 是 HDD），C: 壞掉時還在
#   2. GitHub 私有 repo kbs0830/kbs0830_backup：整包 tar.gz 用 AES-256 加密後 commit，
#      git 歷史就是版本紀錄。整台桌機壞掉／失竊時靠這份——解密金鑰要另外存在密碼管理器
#   3. 本機 D:\04_專案與工作\02_kbs0830\mirror\（2026-12-13）：大、又只會一直長的東西（草稿的截圖、國道路況歷史）只留一份「只加不刪」的鏡像，
#      不進每天那份、也不進 GitHub 加密包（30 份 × 數百 MB 太浪費；加密包是單一檔案，GitHub 單檔上限 100 MB）。
#      robocopy 只複製新的／改過的檔，來源刪掉的檔鏡像照樣留著（誤刪救得回來）；restore-drill.ps1 只比對每天那份跟 GitHub，不看鏡像
#
# 由 watchdog.ps1 每 5 分鐘帶 -IfOlderThanHours 24 呼叫（不另開排程工作：建排程要管理員權限），
# 超過 24 小時沒成功備份才真的跑。手動跑：powershell -File scripts\backup.ps1
# 還原方式見 CLAUDE.md「自動備份」。

param([int]$IfOlderThanHours = 0)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$repo = Split-Path -Parent $PSScriptRoot
$userHome = if ($env:USERPROFILE) { $env:USERPROFILE } else { "C:\Users\$env:USERNAME" }
$backupRoot = "D:\04_專案與工作\02_kbs0830"
$githubDir = Join-Path $backupRoot "github"
$stampFile = Join-Path $backupRoot "last-success.txt"
$keyFile = Join-Path $userHome ".kbs0830-backup-key"
$keepLocal = 30
# 新版 Git for Windows 把 openssl 從 mingw64 搬到 ucrt64，寫死 mingw64 的舊路徑讓備份 2026-11-26～29 連續失敗（GitHub 加密備份沒推上去）。
# 依序找，都沒有才用 PATH 上的 openssl。restore-drill.ps1 同一段
$openssl = @(
    "C:\Program Files\Git\ucrt64\bin\openssl.exe",
    "C:\Program Files\Git\mingw64\bin\openssl.exe",
    "C:\Program Files\Git\usr\bin\openssl.exe"
) | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $openssl) { $openssl = "openssl" }
$tar = "$env:SystemRoot\System32\tar.exe"
$logFile = Join-Path $repo "logs\backup.log"

if ($IfOlderThanHours -gt 0 -and (Test-Path $stampFile) -and
    (Get-Item $stampFile).LastWriteTime -gt (Get-Date).AddHours(-$IfOlderThanHours)) {
    exit 0
}

. (Join-Path $PSScriptRoot "lib\logger.ps1")
. (Join-Path $PSScriptRoot "lib\notify.ps1")
function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }

function Copy-IfExists($from, $to) {
    if (-not (Test-Path $from)) { Log "  （略過，不存在）$from"; return }
    New-Item -ItemType Directory -Path (Split-Path -Parent $to) -Force | Out-Null
    # -ErrorAction Stop（2026-12-13）：以前複製失敗只印紅字、照樣寫「備份成功」
    Copy-Item -Path $from -Destination $to -Recurse -Force -ErrorAction Stop
}

# robocopy：只複製新的／改過的檔（/S 含子資料夾、不建空資料夾），不加 /PURGE＝目的地多的檔不刪。exit code 8 以上才是失敗
function Invoke-Robocopy($from, $to, [string[]]$opts) {
    if (-not (Test-Path $from)) { Log "  （略過，不存在）$from"; return }
    $out = & robocopy $from $to @opts /S /R:2 /W:2 /NP /NFL /NDL /NJH /NJS 2>&1
    if ($LASTEXITCODE -ge 8) { throw "robocopy 失敗（exit $LASTEXITCODE）：$from → $to`n$(($out | Select-Object -Last 10) -join "`n")" }
}
function Get-FolderMB($dir) {
    if (-not (Test-Path $dir)) { return 0 }
    return [math]::Round(((Get-ChildItem $dir -Recurse -File -Force | Measure-Object Length -Sum).Sum) / 1MB, 1)
}

try {
    $stamp = Get-Date -Format "yyyy-MM-dd_HHmm"
    $dest = Join-Path $backupRoot $stamp
    New-Item -ItemType Directory -Path $dest -Force | Out-Null
    Log "===== Backup started → $dest ====="

    # --- 檔案 ---
    Copy-IfExists (Join-Path $repo ".env.local") (Join-Path $dest "env\.env.local")
    Copy-IfExists (Join-Path $userHome ".cloudflared") (Join-Path $dest "cloudflared")
    Copy-IfExists (Join-Path $userHome ".kbs0830-gsc-key.json") (Join-Path $dest "gsc\kbs0830-gsc-key.json")  # Search Console 服務帳號金鑰（2026-11-17，週報用）
    Copy-IfExists (Join-Path $repo "data\visitor-stats.json") (Join-Path $dest "data\visitor-stats.json")
    Copy-IfExists (Join-Path $repo "data\web-vitals.json") (Join-Path $dest "data\web-vitals.json")
    Copy-IfExists (Join-Path $repo "data\raw-traffic.json") (Join-Path $dest "data\raw-traffic.json")
    Copy-IfExists (Join-Path $repo "data\cloudflare-daily.json") (Join-Path $dest "data\cloudflare-daily.json")
    Copy-IfExists (Join-Path $repo "data\visits-detail.json") (Join-Path $dest "data\visits-detail.json")  # 訪客分析（2026-11-12）
    Copy-IfExists (Join-Path $repo "data\radar.json") (Join-Path $dest "data\radar.json")  # 自家雷達每天的彙總（2026-11-21）
    Copy-IfExists (Join-Path $repo "data\uptime.log") (Join-Path $dest "data\uptime.log")  # 可用率紀錄（2026-11-21，/status）
    # 2026-12-13 健康檢查補的：不在 git、重新抓也抓不回來的累計資料（每天這份＋GitHub 加密包，合計約 5 MB）
    #   search-console-daily：超過 Google 的保留期（16 個月）就再也抓不到；airport-delays：每天累積的機場延誤；radar-csv：自家雷達原始紀錄
    #   其餘是各種累計統計（壞掉＝歸零，2026-12 健康檢查 §10-2）
    foreach ($name in "search-console-daily", "airport-delays.json", "radar-csv", "usage-events", "not-found.json", "response-times.json",
        "feedback.json", "site-searches.json", "hero-stats.json", "radar-callsigns.json", "web-vitals-targets.json") {
        Copy-IfExists (Join-Path $repo "data\$name") (Join-Path $dest "data\$name")
    }
    # 草稿與研究稿（content\drafts，不在 git）：文字檔（md／mdx／json…約 2 MB）進每天這份；截圖（約 320 MB）只進下面的 mirror
    Invoke-Robocopy (Join-Path $repo "content\drafts") (Join-Path $dest "drafts") @("/XF", "*.png", "*.jpg", "*.jpeg", "*.webp", "*.gif", "*.avif", "*.mp4", "*.webm")
    # 只在桌機、不進 git 的 Claude 設定：hookify 防呆規則、權限設定、這個專案的記憶資料夾（重灌就要重寫）
    Get-ChildItem (Join-Path $repo ".claude") -Filter "hookify.*.local.md" -File -ErrorAction SilentlyContinue |
        ForEach-Object { Copy-IfExists $_.FullName (Join-Path $dest "claude\$($_.Name)") }
    Copy-IfExists (Join-Path $repo ".claude\settings.local.json") (Join-Path $dest "claude\settings.local.json")
    $memoryDir = Join-Path $userHome ".claude\projects\$($repo -replace '[^A-Za-z0-9]', '-')\memory"   # C:\Users\x\Desktop\kbs0830_web-master → C--Users-x-Desktop-kbs0830-web-master
    Copy-IfExists $memoryDir (Join-Path $dest "claude\memory")
    # 站長後台資料庫：待辦、完成紀錄、決策、操作紀錄（2026-11-26 起待辦的正本在這裡）。
    # 2026-11-27 改 WAL 模式後不能直接複製 .db（資料可能還在 -wal）：用 VACUUM INTO 產生一致的單檔，並自己跑 integrity_check（TODO S1）
    if (Test-Path (Join-Path $repo "data\admin.db")) {
        New-Item -ItemType Directory -Path (Join-Path $dest "data") -Force | Out-Null
        # 先整理（2026-11-29）：全文索引合併、VACUUM、WAL 截短。失敗不擋備份，只記一行
        $maintain = & node (Join-Path $repo "scripts\admin-db.js") maintain 2>&1
        Log "  admin.db $($maintain -join ' ')"
        $adminBackup = & node (Join-Path $repo "scripts\admin-db.js") backup (Join-Path $dest "data\admin.db") 2>&1
        if ($LASTEXITCODE -ne 0) { throw "admin.db 備份失敗：$adminBackup" }
        Log "  $adminBackup"
    }
    Copy-IfExists (Join-Path $repo ".git\config") (Join-Path $dest "git\config")
    foreach ($name in "deploy.log", "watchdog.log", "backup.log") {
        Copy-IfExists (Join-Path $repo "logs\$name") (Join-Path $dest "logs\$name")
    }

    # --- 只加不刪的鏡像（大檔，只在本機 D:，見檔案開頭第 3 點）---
    $mirrorRoot = Join-Path $backupRoot "mirror"
    Invoke-Robocopy (Join-Path $repo "content\drafts") (Join-Path $mirrorRoot "drafts-images") @("*.png", "*.jpg", "*.jpeg", "*.webp", "*.gif", "*.avif", "*.mp4", "*.webm")
    # 國道即時路況歷史（2026-12-07 起每 5 分鐘一筆，一年約 230 MB，保留 400 天）：TDX 只給現在的路況，漏掉就補不回來
    Invoke-Robocopy (Join-Path $repo "data\freeway-history") (Join-Path $mirrorRoot "freeway-history") @()
    Log "  mirror：草稿截圖 $(Get-FolderMB (Join-Path $mirrorRoot 'drafts-images')) MB、國道歷史 $(Get-FolderMB (Join-Path $mirrorRoot 'freeway-history')) MB（D: 剩 $([math]::Round((Get-PSDrive D -ErrorAction SilentlyContinue).Free / 1GB)) GB）"

    # --- 系統設定（不在任何檔案裡，只活在 Task Scheduler / 服務設定）---
    $tasksDir = Join-Path $dest "tasks"
    New-Item -ItemType Directory -Path $tasksDir -Force | Out-Null
    foreach ($task in "kbs0830_NextJS", "GitHubActionsRunner", "kbs0830_Watchdog") {
        $xml = schtasks /query /tn $task /xml 2>$null
        if ($LASTEXITCODE -eq 0) { $xml | Out-File (Join-Path $tasksDir "$task.xml") -Encoding Unicode }
        else { Log "  （略過，查不到排程工作）$task" }
    }
    @(sc.exe qc Cloudflared; sc.exe qfailure Cloudflared) | Out-File (Join-Path $dest "cloudflared-service.txt") -Encoding utf8

    @(
        "kbs0830 backup $stamp ($env:COMPUTERNAME)"
        "site commit: $(git -C $repo log --oneline -1)"
        ""
        Get-ChildItem $dest -Recurse -File | ForEach-Object { "{0,10}  {1}" -f $_.Length, $_.FullName.Substring($dest.Length + 1) }
    ) | Out-File (Join-Path $dest "manifest.txt") -Encoding utf8

    # --- 本機只留最近 30 份 ---
    Get-ChildItem $backupRoot -Directory | Where-Object Name -match '^\d{4}-\d{2}-\d{2}_\d{4}$' |
        Sort-Object Name -Descending | Select-Object -Skip $keepLocal | Remove-Item -Recurse -Force

    # 本機那份完成就算「今天備份過」：GitHub 失敗時不能讓 watchdog 每 5 分鐘重跑、
    # 每次多一個本機資料夾把好的備份擠出 30 份。GitHub 失敗會寄信，隔天再試
    Set-Content -Path $stampFile -Value (Get-Date -Format o)
    $localDone = $true

    # --- GitHub（加密）---
    if (-not (Test-Path $keyFile)) {
        # 第一次跑：產生隨機金鑰。同一份也放到 D:，C: 壞掉時本機那份還解得開；
        # 但整台機器壞掉時兩份都會不見，所以要另外抄到密碼管理器（見 CLAUDE.md）
        $bytes = New-Object byte[] 32
        [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        Set-Content -Path $keyFile -Value ([Convert]::ToBase64String($bytes)) -NoNewline
        Copy-Item $keyFile (Join-Path $backupRoot "BACKUP-KEY.txt") -Force
        Log "已產生新的加密金鑰：$keyFile（請抄到密碼管理器）"
    }

    if (Test-Path (Join-Path $githubDir ".git")) {
        $tgz = Join-Path $env:TEMP "kbs0830-backup.tar.gz"
        & $tar -czf $tgz -C $dest .
        if ($LASTEXITCODE -ne 0) { throw "tar 失敗 (exit $LASTEXITCODE)" }
        & $openssl enc -aes-256-cbc -pbkdf2 -iter 600000 -salt -in $tgz `
            -out (Join-Path $githubDir "kbs0830-backup.tar.gz.enc") -pass "file:$keyFile"
        if ($LASTEXITCODE -ne 0) { throw "openssl 加密失敗 (exit $LASTEXITCODE)" }
        Remove-Item $tgz -Force

        git -C $githubDir add -A 2>&1 | Out-Null
        git -C $githubDir commit -q -m "backup $stamp" 2>&1 | Out-Null
        $push = git -C $githubDir push -q origin HEAD 2>&1
        if ($LASTEXITCODE -ne 0) { throw "GitHub push 失敗：$push" }
        Log "GitHub 加密備份已 push"
    } else {
        Log "（GitHub 備份尚未設定：$githubDir 不是 git clone，只做本機備份）"
    }

    Log "===== Backup succeeded ====="
    $notified = Clear-Alert -Key "backup" -Subject "✅ 自動備份已恢復正常"
    if ($notified) { Log "通知：$notified" }
    exit 0
}
catch {
    Log "[FAILED] $($_.Exception.Message)"
    if (-not $localDone -and $dest -and (Test-Path $dest)) { Remove-Item $dest -Recurse -Force -ErrorAction SilentlyContinue }
    Log "===== Backup FAILED ====="
    Log "通知：$(Send-Alert -Key 'backup' -CooldownMinutes 1440 -Subject '自動備份失敗' -Body "錯誤：$($_.Exception.Message)`n本機備份：$(if ($localDone) { '已完成' } else { '沒完成' })`n`n詳見 logs\backup.log。")"
    exit 1
}
