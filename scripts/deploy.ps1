# 統一的部署腳本：pull + build + restart + 健檢，manual (deploy.bat) 跟 CI 都呼叫這支，
# 避免兩邊邏輯各自維護、慢慢長歪。所有步驟都會帶時間戳寫進 logs/deploy.log，
# 之後要查「上次到底幾點部署的、有沒有過健檢」直接看這個檔案就好。

# -TestRollback：切換新版之後故意當成健檢失敗，驗證自動退回上一版真的會動（只給手動測試用）
param([switch]$TestRollback)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$repo = Split-Path -Parent $PSScriptRoot
$logFile = Join-Path $repo "logs\deploy.log"

. (Join-Path $PSScriptRoot "lib\logger.ps1")
. (Join-Path $PSScriptRoot "lib\notify.ps1")
function Log($msg) { Write-TimestampedLog -LogFile $logFile -Message $msg }

# 兩個 build 槽 .next-a / .next-b 輪流用：build 到「沒在線上」那槽（線上照常服務，build 失敗
# 完全不影響），成功才改 data\next-dist-dir.txt 指過去、重啟；健檢沒過就指回原本那槽再重啟。
# 不搬資料夾：VS Code 的 TypeScript 服務會鎖住 tsconfig 收進去的 <distDir>/types，
# 2026-11 第一版用「.next-build 改名成 .next」就是撞到這個鎖（Access denied）。
#
# 2026-11-28（TODO C13）起兩個槽都在乾淨副本 .live\ 裡：.live 是 git worktree，每次部署 checkout origin/main（只有已 push 的程式碼）。
# 以前直接在正式站資料夾 build，好幾個 Claude session 在這裡改到一半、沒 commit 的檔案也會被 build（11/26 兩次 build 失敗；
# build 得過的話更糟：上線了、git 裡卻沒有）。指標檔寫 ".live/.next-a"，server.js 就從 .live 執行，資料、log、node_modules 還是用這裡的。
# 舊格式 ".next-a"（這個資料夾本身的槽）照樣認得：第一次切過去健檢沒過，退回的就是它。
$live = Join-Path $repo ".live"
$pointerFile = Join-Path $repo "data\next-dist-dir.txt"
$activeSlot = if (Test-Path $pointerFile) { (Get-Content $pointerFile -Raw).Trim() } else { ".next" }
$targetName = if ($activeSlot -eq ".live/.next-a") { ".next-b" } else { ".next-a" }
$targetSlot = ".live/$targetName"

# 零停機切槽（2026-12-01，TODO U1）：scripts\server.js 是「前門」，Next 跑在它底下的子行程（一個槽一個）。
# 換槽不用停排程：frontdoor-ctl.js activate 叫前門在旁邊開新版、健檢（首頁＋chunk）過了、預熱完才把新請求切過去，舊版留著；
# 部署健檢過了 commit（舊版等手上的請求跑完再關），沒過 rollback（瞬間切回還開著的舊版）。
# 前門不在（還是舊版 server.js、data\frontdoor.disabled、前門剛好掛了）→ 退回以前的「停排程 → 換槽 → 再啟動」（停 3.5～4.7 秒）。
# 這個部署腳本 PowerShell 一開始就整份讀進來，所以 push 這個改動的那次部署跑的還是舊版腳本（重啟一次），下一次起才是零停機
$frontDoorCtl = Join-Path $PSScriptRoot "frontdoor-ctl.js"
$script:liveSwitched = $false
# 這次部署有沒有用「停排程 → 再啟動」重啟過前門（前門不能用時的退路、pnpm install 前的停站）：重啟過就已經載入磁碟上的程式了
$script:frontDoorRestarted = $false

# 回傳 frontdoor-ctl.js 的結束代碼（0 成功、1 前門說失敗、2 連不上／逾時、3 沒有前門），輸出寫進 deploy.log
function Invoke-FrontDoor([string[]]$CtlArgs) {
    if (-not (Test-Path $frontDoorCtl)) { return 3 }
    $out = & node $frontDoorCtl @CtlArgs 2>&1
    $code = $LASTEXITCODE
    $out | ForEach-Object { Log "  frontdoor $($CtlArgs[0])：$_" }
    return $code
}

function Stop-Site {
    # 前門的 worker 在前門被停掉時自己結束（IPC 斷線）；pnpm install 要等它們真的不在了，不然 .node 檔還被鎖著
    $workerPids = @()
    try {
        $state = Get-Content (Join-Path $repo "data\frontdoor.json") -Raw -ErrorAction Stop | ConvertFrom-Json
        $workerPids = @($state.active, $state.previous) + @($state.retiring) | Where-Object { $_ -and $_.pid } | ForEach-Object { [int]$_.pid }
    } catch { }
    Stop-ScheduledTask -TaskName "kbs0830_NextJS" -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 2
    for ($i = 0; $i -lt 30 -and $workerPids.Count -gt 0; $i++) {
        $workerPids = @($workerPids | Where-Object { Get-Process -Id $_ -ErrorAction SilentlyContinue })
        if ($workerPids.Count -gt 0) { Start-Sleep -Milliseconds 500 }
    }
    if ($workerPids.Count -gt 0) { Log "[WARN] 停排程 15 秒後還有 Next worker 沒結束（pid $($workerPids -join ', ')）" }
}

function Switch-Slot($slot) {
    $code = Invoke-FrontDoor @("activate", $slot)
    if ($code -eq 0) {
        Set-Content -Path $pointerFile -Value $slot -NoNewline
        $script:liveSwitched = $true
        Log "前門已切到 $slot（沒有停站；舊版還開著，等健檢結果決定 commit 或 rollback）"
        return
    }
    if ($code -eq 1) {
        # 新版自己的健檢沒過：根本沒切過去，線上一直是舊版
        throw "前門 activate $slot 失敗（新版沒通過切換前的健檢，線上沒動、還是原本那槽）"
    }
    Log "前門不能用（frontdoor-ctl exit $code），改用重啟換槽（會停幾秒）"
    $script:liveSwitched = $false
    Stop-Site
    Set-Content -Path $pointerFile -Value $slot -NoNewline
    Start-ScheduledTask -TaskName "kbs0830_NextJS"
    $script:frontDoorRestarted = $true
}

# 部署後的背景工作只處理這次改到的網址（2026-12-13 健康檢查 §4.2(2)：12 天部署 100 次，每次都送 IndexNow 全部 1,255 個網址、
# 跑 8～10 分鐘 320px 溢出檢查）。scripts\lib\deploy-scope.js 比「上次部署的 commit → 這次」：
# full＝全部（第一次、比不出來、改到全域 CSS／layout／共用版面）、changed＝只有 paths、none＝沒有一頁受影響。判斷規則寫在那支檔案開頭
$lastDeployedFile = Join-Path $repo "data\last-deployed-commit.txt"
function Get-LastDeployed {
    if (-not (Test-Path $lastDeployedFile)) { return "" }
    return (Get-Content $lastDeployedFile -Raw).Trim()
}
function Get-DeployScope([string]$From, [string]$Purpose) {
    # PowerShell 5.1 傳給外部程式時會把空字串參數丟掉，所以 --from 沒值就整個不帶
    $scopeArgs = @((Join-Path $PSScriptRoot "lib\deploy-scope.js"), "--repo", $live, "--to", "HEAD", "--purpose", $Purpose)
    if ($From) { $scopeArgs += @("--from", $From) }
    try {
        $json = (& node @scopeArgs 2>$null) -join ""
        $r = $json | ConvertFrom-Json
        if ($r -and $r.mode) { return $r }
        throw "deploy-scope.js 沒有輸出"
    } catch {
        return [pscustomobject]@{ mode = "full"; reason = "計算範圍失敗：$($_.Exception.Message)"; paths = @() }
    }
}

# IndexNow：網站內容跟上次部署比有變，就把改到的網址通知 Bing（ChatGPT 搜尋、Copilot
# 用的就是 Bing 的索引）、Yandex 等，不用等它們自己來爬。Google 不支援 IndexNow，靠 sitemap。
# 只送內容有變的頁（Get-DeployScope 的 indexnow：只改樣式、測試、依賴不算內容有變）；第一次部署或比不出來才送 sitemap 全部。
# 金鑰檔是 public/<key>.txt（搜尋引擎抓它來確認網站是我們的），換金鑰要兩邊一起換。
# 要在 Update-ResumePdf 之前跑：它會更新 last-deployed-commit.txt。失敗只記 log。
$indexNowKey = "9e53d4be27b74af07737c631c0d7721e"
function Submit-IndexNow {
    $scope = Get-DeployScope (Get-LastDeployed) "indexnow"
    if ($scope.mode -eq "none") { Log "IndexNow、Google sitemap：略過（$($scope.reason)）"; return }
    try {
        $sitemap = [xml](Invoke-WebRequest "https://kbs0830.com/sitemap.xml" -UseBasicParsing -TimeoutSec 15).Content
        $all = @($sitemap.urlset.url | ForEach-Object { $_.loc })
        if ($scope.mode -eq "full") {
            $urls = $all
        } else {
            $want = New-Object 'System.Collections.Generic.HashSet[string]'
            foreach ($p in @($scope.paths)) { $null = $want.Add([string]$p) }
            $urls = @($all | Where-Object {
                $p = ([uri]$_).AbsolutePath
                if ($p.Length -gt 1) { $p = $p.TrimEnd('/') }
                $want.Contains($p)
            })
        }
        if ($urls.Count -eq 0) {
            Log "IndexNow：略過（改到的 $(@($scope.paths).Count) 頁在線上 sitemap 裡都找不到）"
        } else {
            $body = @{
                host        = "kbs0830.com"
                key         = $indexNowKey
                keyLocation = "https://kbs0830.com/$indexNowKey.txt"
                urlList     = $urls
            } | ConvertTo-Json
            $resp = Invoke-WebRequest "https://api.indexnow.org/indexnow" -Method Post -Body $body `
                -ContentType "application/json; charset=utf-8" -UseBasicParsing -TimeoutSec 20
            $what = if ($scope.mode -eq "full") { "全部，$($scope.reason)" } else { "sitemap $($all.Count) 個裡這次改到的" }
            Log "IndexNow：已通知 $($urls.Count) 個網址（$what；HTTP $($resp.StatusCode)）"
        }
    } catch {
        Log "[WARN] IndexNow 通知失敗：$($_.Exception.Message)"
    }
    # Google：沒有 IndexNow，改成重新提交 sitemap（2026-11-25；11/21 之後加的 16 頁 Google 都不知道，因為它 4 天沒回來讀 sitemap）。
    # 用 Search Console 服務帳號（scripts\lib\search-console.js --submit-sitemap）；沒設 GSC_KEY_FILE 就跳過。失敗只記 log
    try {
        $out = (& node (Join-Path $PSScriptRoot "lib\search-console.js") --submit-sitemap 2>$null) -join ""
        $r = $out | ConvertFrom-Json
        if ($r.ok) { Log "Google：已重新提交 sitemap" }
        elseif ($r.skipped) { Log "Google sitemap 提交跳過：$($r.skipped)" }
        else { Log "[WARN] Google sitemap 提交失敗：$($r.error)" }
    } catch {
        Log "[WARN] Google sitemap 提交失敗：$($_.Exception.Message)"
    }
}

# 新功能上線（2026-11-12，使用者：「推送新功能（持續 12 小時）就給我櫻花粉」）：這次部署的 commit 裡有 feat 開頭的，
# 就寫 data/feature-release.json（12 小時後到期）；/api/visitor-stats 帶出去，VisitBeacon 把分頁圖示的指示燈點亮成櫻花粉。
# 要在 Update-ResumePdf 之前跑：它會更新 last-deployed-commit.txt。失敗只記 log。
function Update-FeatureRelease {
    $lastFile = Join-Path $repo "data\last-deployed-commit.txt"
    try {
        if (-not (Test-Path $lastFile)) { return }
        $subjects = @(git log --format=%s "$((Get-Content $lastFile -Raw).Trim())..HEAD")
        $feat = $subjects | Where-Object { $_ -match '^feat(\(|:|!)' } | Select-Object -First 1
        if (-not $feat) { return }
        $info = @{ until = (Get-Date).ToUniversalTime().AddHours(12).ToString("o"); title = $feat; commit = (git rev-parse --short HEAD).Trim() }
        [IO.File]::WriteAllText((Join-Path $repo "data\feature-release.json"), ($info | ConvertTo-Json), (New-Object Text.UTF8Encoding($false)))
        Log "新功能上線：$feat → 分頁圖示指示燈亮櫻花粉 12 小時"
    } catch {
        Log "[WARN] feature-release 沒更新：$($_.Exception.Message)"
    }
}

# public/resume.pdf 是 /resume 的列印快照，不會自己更新。內容來源跟上次部署比有變，
# 就對剛上線的正式站重印一份（由 Publish-GeneratedFiles commit）。PDF 每次產生 bytes
# 都不同，所以不能每次部署都印。失敗只記 log，不影響這次部署的結果。
function Update-ResumePdf {
    $lastFile = Join-Path $repo "data\last-deployed-commit.txt"
    $head = (git rev-parse HEAD).Trim()
    try {
        # 2026-12-01 雙語版：頁面搬進 src/app/(zh)/（路由群組，網址不變）
        $sources = "src/app/(zh)/resume", "src/features/resume/components/ResumeView.tsx", "src/config/site.config.ts", "src/features/seo/lib/page-content.ts", "src/features/about/lib/about.ts", "src/features/projects/lib/projects.ts", "src/features/projects/lib/entries", "src/app/globals.css", "src/app/fonts.ts"
        $changed = if (Test-Path $lastFile) { git diff --name-only (Get-Content $lastFile -Raw).Trim() $head -- $sources }
        if ($changed) {
            Log "resume 內容有變（$($changed -join ', ')），重新產生 public/resume.pdf"
            node scripts\generate-resume-pdf.js 2>&1 | ForEach-Object { Log "  $_" }
            if ($LASTEXITCODE -ne 0) { throw "generate-resume-pdf.js 失敗 (exit $LASTEXITCODE)" }
        }
        # 只有成功（或沒變）才記下這次的 commit；失敗的話下次部署會再試一次
        Set-Content -Path $lastFile -Value $head -NoNewline
    } catch {
        Log "[WARN] 履歷 PDF 沒有更新：$($_.Exception.Message)"
    }
}

# 部署過程中自動產生的檔案（架構圖 SVG、履歷 PDF）有變就 commit + push，repo 才會跟線上一致。
# commit 訊息帶 [skip ci]（2026-12-01）：以前這個 push 會再觸發一次部署（11-28～12-01 有 37 次），但線上已經是新的了——
#   架構圖是 build 前畫的，已經編進這次的 build；履歷 PDF 寫在 .live\public，Next 每次請求從磁碟讀
#   （public/ 預設 max-age=0，Cloudflare 每次都回來 REVALIDATED，所以不用再清快取）。
#   下一次部署 checkout origin/main 本來就包含這個 commit；last-deployed-commit.txt 停在它前一個，下次比對時它只改了 PDF，不會重印。
#   這個 push 只會有這一個 commit（.live 是 origin/main 加一個 commit，main 這段時間有人推就 non-fast-forward 失敗），不會連帶跳過別人的部署
function Publish-GeneratedFiles {
    $paths = "src/generated", "public/resume.pdf"
    if (-not (git status --porcelain -- $paths)) { return }
    try {
        git add -A -- $paths
        git commit -q -m "chore: 自動更新部署產生的檔案（架構圖 SVG／履歷 PDF）[skip ci]" 2>&1 | ForEach-Object { Log "  $_" }
        git push -q origin HEAD:main 2>&1 | ForEach-Object { Log "  $_" }
        if ($LASTEXITCODE -ne 0) { throw "push 失敗 (exit $LASTEXITCODE)" }
        Log "已 commit 並 push 自動產生的檔案"
    } catch {
        Log "[WARN] 自動產生的檔案沒有推上去：$($_.Exception.Message)"
    }
}

# Cloudflare 靜態頁快取（scripts/cloudflare-config.ps1 第 5 項）：版本換了就清掉。
# 失敗只寫 log、不擋部署（最壞情況是舊頁面多留一陣子）；token 沒有 Cache Purge 權限時 cloudflare-config 自己會 skip
function Clear-CloudflareCache {
    try {
        & (Join-Path $PSScriptRoot "cloudflare-config.ps1") -Purge -Quiet | Out-Null
        if ($LASTEXITCODE -ne 0) { Log "[WARN] Cloudflare 清快取失敗（exit $LASTEXITCODE），見上一行" }
    } catch { Log "[WARN] Cloudflare 清快取失敗：$($_.Exception.Message)" }
}

# 新版 server 能回首頁（任何 HTTP 回應）就算好了；逾時不丟例外
function Wait-SiteReady([int]$MaxSeconds = 30) {
    $until = (Get-Date).AddSeconds($MaxSeconds)
    while ((Get-Date) -lt $until) {
        try { Invoke-WebRequest "http://localhost:3000/" -UseBasicParsing -TimeoutSec 3 | Out-Null; return $true } catch {
            if ($_.Exception.Response) { return $true }
            Start-Sleep -Milliseconds 300
        }
    }
    Log "[WARN] 切槽後 $MaxSeconds 秒內 server 沒回應，照樣清快取，交給健檢判斷"
    return $false
}

function Test-Deploy {
    & (Join-Path $repo "scripts\verify-deploy.ps1") *>&1 | ForEach-Object { Log "  $_" }
    return $LASTEXITCODE -eq 0
}

Set-Location $repo

Log "===== Deploy started ====="
# 部署鎖（2026-11-29）：scripts/test-server.js 看到這個檔就先等部署做完再 build，不要跟部署搶 CPU
# （18:15 那次就是測試 build、E2E 跟部署擠在一起，部署的 build 逾時、把快取弄壞）。finally 一定會刪
$deployLock = Join-Path $repo "data\deploying.lock"
# 寫鎖前先看有沒有別人的鎖（2026-12-13）：孤兒鎖（上次部署被砍）記一行就蓋掉；還活著的部署只記警告，不擋（CI 的 concurrency 已經排隊，撞上多半是手動跑）
. (Join-Path $PSScriptRoot "lib\deploy-lock.ps1")
$prevLock = Get-DeployLockState -LockPath $deployLock
if ($prevLock.Deploying -and $prevLock.LockPid -ne $PID) { Log "[WARN] 已經有另一個部署在跑：$($prevLock.Reason)。兩個部署可能 build 進同一個槽" }
elseif ($prevLock.Orphan) { Log "上次部署留下孤兒鎖：$($prevLock.Reason)，蓋掉" }
try { Set-Content -Path $deployLock -Value "$PID $(Get-Date -Format o)" -Encoding ascii } catch { }

try {
    Log "git fetch origin main"
    git fetch origin main 2>&1 | ForEach-Object { Log "  $_" }
    if ($LASTEXITCODE -ne 0) { throw "git fetch failed (exit $LASTEXITCODE)" }

    # 正式站資料夾是大家的工作區：盡量跟上（只 fast-forward），跟不上也不擋部署——部署只看 .live
    git merge --ff-only origin/main 2>&1 | ForEach-Object { Log "  $_" }
    if ($LASTEXITCODE -ne 0) {
        # 跟不上的代價：排程工作（watchdog、備份、週報…）跑的是正式站資料夾的 scripts\，會一直是舊版。
        # 把擋住的檔案寫出來（2026-11-29 兩次：別的 session 解衝突解到一半、沒 commit 的 deploy.ps1），落後太多就寄信
        $blocking = @(git status --porcelain --untracked-files=no 2>$null) + @(git log --oneline origin/main..HEAD 2>$null | ForEach-Object { "本機 commit：$_" })
        $behind = [int](git rev-list --count HEAD..origin/main 2>$null)
        Log "[WARN] 正式站資料夾沒辦法 fast-forward 到 origin/main（落後 $behind 個 commit）；不影響部署，但排程跑的 scripts\ 是舊版。擋住的："
        $blocking | Select-Object -First 15 | ForEach-Object { Log "    $_" }
        if ($behind -ge 10) {
            Log "通知：$(Send-Alert -Key 'repo-ff' -CooldownMinutes 360 -Subject '正式站資料夾跟不上 origin/main' -Body "落後 $behind 個 commit，排程工作跑的是舊版 scripts\。`n擋住的檔案（別的 session 沒 commit 的改動或本機 commit）：`n$(($blocking | Select-Object -First 15) -join "`n")`n`n處理：是誰的改動就 commit＋push 或移到 worktree，之後下一次部署會自動跟上。")"
        }
    } else {
        $notified = Clear-Alert -Key "repo-ff" -Subject "正式站資料夾已跟上 origin/main"
        if ($notified) { Log "通知：$notified" }
    }

    # 乾淨副本：第一次建 worktree，之後每次強制 checkout origin/main（這裡不會有人改檔案，-f 只會蓋掉上次部署產生的架構圖／PDF）
    if (-not (Test-Path (Join-Path $live ".git"))) {
        Log "建立乾淨副本 .live（git worktree add）"
        git worktree prune
        git worktree add --detach $live origin/main 2>&1 | ForEach-Object { Log "  $_" }
    } else {
        git -C $live checkout -f --detach origin/main 2>&1 | ForEach-Object { Log "  $_" }
    }
    if ($LASTEXITCODE -ne 0) { throw ".live checkout origin/main failed (exit $LASTEXITCODE)" }
    Log "build 的是 $((git -C $live log --oneline -1) -join '')（.live：只有已 push 的程式碼，正式站資料夾裡沒 commit 的改動不會進來）"
    # .env.local 不進 git：複製一份給 build 用（執行時 server.js 會先讀正式站資料夾那份）
    if (Test-Path (Join-Path $repo ".env.local")) { Copy-Item (Join-Path $repo ".env.local") (Join-Path $live ".env.local") -Force }

    # 套件有變才重新安裝，平常部署不多花這一步。比對的是「上次成功 install 時的
    # lockfile 雜湊」（存在 node_modules 裡），不是 pull 前後有沒有變——2026-11 在正式站
    # 目錄直接 git merge，pull 回報 Already up to date，舊判斷就跳過 install、build 失敗。
    # 安裝前先停掉正式站：Windows 會鎖住執行中 process 載入的 native .node 檔
    # （@next/swc、sharp 等），不停掉直接裝會 EPERM，或裝出新舊混雜的 node_modules。
    # 代價是套件更新那次部署會有「install + build」這段時間的停機，換來不會裝壞。
    # node_modules 只有正式站資料夾一份（.live 往上層找）。要的是 .live 那份 lockfile 的套件，但 pnpm install 是照正式站資料夾的 lockfile 裝：
    # 兩份不一樣（正式站資料夾沒 fast-forward 成功）就不能裝，直接失敗、線上不動
    $lockHash = (Get-FileHash (Join-Path $live "pnpm-lock.yaml")).Hash
    $stampFile = Join-Path $repo "node_modules\.deploy-lock-hash"
    $installedHash = if (Test-Path $stampFile) { (Get-Content $stampFile -Raw).Trim() } else { "" }
    if ($lockHash -ne $installedHash) {
        if ((Get-FileHash (Join-Path $repo "pnpm-lock.yaml")).Hash -ne $lockHash) {
            throw "套件有更新，但正式站資料夾的 pnpm-lock.yaml 跟 origin/main 不一樣（上面的 fast-forward 沒成功），不能安裝。先讓正式站資料夾跟上 origin/main 再部署"
        }
        Log "node_modules out of date with pnpm-lock.yaml — stopping Next.js before pnpm install"
        Stop-Site

        # 跟 package.json scripts 同一個思路：直接用 node 執行 pnpm 的 JS 入口，
        # 不依賴 runner 執行環境的 PATH 有沒有 pnpm。
        # bin\pnpm.mjs：pnpm 11 跟 12 都有（12 是原生執行檔，pnpm.mjs 會去找它來跑）；pnpm.cjs 只有 11 有（2026-11-29）
        $pnpmEntry = @("bin\pnpm.mjs", "bin\pnpm.cjs") | ForEach-Object { Join-Path $env:APPDATA "npm\node_modules\pnpm\$_" } |
            Where-Object { Test-Path $_ } | Select-Object -First 1
        Log "pnpm install --frozen-lockfile（$(if ($pnpmEntry) { $pnpmEntry } else { 'PATH 上的 pnpm' })）"
        if ($pnpmEntry) {
            node $pnpmEntry install --frozen-lockfile 2>&1 | ForEach-Object { Log "  $_" }
        } else {
            pnpm install --frozen-lockfile 2>&1 | ForEach-Object { Log "  $_" }
        }
        if ($LASTEXITCODE -ne 0) { throw "pnpm install failed (exit $LASTEXITCODE)" }
        Set-Content -Path $stampFile -Value $lockHash -NoNewline
    }

    # 架構圖預先畫成 SVG（只畫新增／改過的，沒變就秒過）。失敗不擋部署：ArchitectureDiagram
    # 找不到 SVG 會退回瀏覽器端即時渲染，網站照常
    # 從這裡開始都在 .live 裡做：架構圖、build、之後的 git diff／履歷 PDF／自動 commit 都對著部署的那個版本
    Set-Location $live

    Log "render architecture diagrams"
    node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON scripts\render-diagrams.mjs 2>&1 | ForEach-Object { Log "  $_" }
    if ($LASTEXITCODE -ne 0) { Log "[WARN] 架構圖預先渲染失敗，這次改由瀏覽器端即時畫" }

    # 有跑 pnpm install 的部署網站已經停了（見上），停站時間 = install + build，2026-11 實測約 35 秒
    $siteState = if ($lockHash -ne $installedHash) { "網站已停（剛裝完套件）" } else { "線上是 $activeSlot，照常服務" }
    Log "next build → $targetSlot（$siteState）"
    $targetPath = Join-Path $live $targetName
    # 整個資料夾清掉重 build，但「cache」留著：Turbopack 的編譯快取放在 <distDir>/cache，每次整個刪掉就等於每次從頭編譯
    # （log 一直寫「No build cache found」，光編譯就 20 秒）。兩個槽輪流用，所以每個槽的快取隔一次部署就能用上（2026-11-29，使用者：「部署也太久」）
    if (Test-Path $targetPath) {
        Get-ChildItem $targetPath -Force | Where-Object { $_.Name -ne "cache" } | Remove-Item -Recurse -Force
    }
    # tsconfig.deploy.json：Next 會往裡面加 <distDir>/types，用副本才不會弄髒 tsconfig.json（見 next.config.ts）
    Copy-Item (Join-Path $live "tsconfig.json") (Join-Path $live "tsconfig.deploy.json") -Force
    # 部署的型別檢查不用再檢查測試、e2e、scripts、各種 config（pre-commit 已經用 tsconfig.json 全專案檢查過，
    # 而且只有 push 上來的程式碼才會部署）。2026-11-29 實測 tsc 10.9 秒 → 8.3 秒；deploy.log 的 Finished TypeScript 是 13.8 秒（TODO W1）。
    # 失敗就維持原樣（照全專案檢查），不擋部署
    try {
        $deployTs = Join-Path $live "tsconfig.deploy.json"
        $cfg = Get-Content $deployTs -Raw -Encoding UTF8 | ConvertFrom-Json
        $skip = @("**/*.test.ts", "**/*.test.tsx", "e2e", "scripts", "playwright*.ts", "vitest*.ts")
        $cfg.exclude = @(@($cfg.exclude) + $skip | Where-Object { $_ } | Select-Object -Unique)
        [System.IO.File]::WriteAllText($deployTs, ($cfg | ConvertTo-Json -Depth 20), (New-Object System.Text.UTF8Encoding($false)))
    } catch { Log "[WARN] tsconfig.deploy.json 排除測試檔失敗，照全專案檢查：$($_.Exception.Message)" }
    # build 時讀到的資料（prerender）跟執行時同一份：正式站資料夾的 data／logs／草稿（server.js 也是設這幾個）
    $env:NEXT_DIST_DIR = $targetName
    $env:DATA_DIR = Join-Path $repo "data"
    $env:LOGS_DIR = Join-Path $repo "logs"
    $env:BLOG_DRAFTS_DIR = Join-Path $repo "content\drafts"
    node (Join-Path $repo "node_modules\next\dist\bin\next") build 2>&1 | ForEach-Object { Log "  $_" }
    $buildExit = $LASTEXITCODE
    # 失敗而且這一槽有留快取 → 快取可能壞了，整槽（連快取）清掉從頭再 build 一次。
    # 2026-11-29：18:15 那次 build 在機器高負載時（好幾個 session 同時 build／跑測試）postcss 子程序逾時，之後 .next-b 每次 build 都在幾秒內
    # 同樣「deadline has elapsed」，連續失敗 9 次、所有 push 都上不了線；手動清掉 .next-b\cache\turbopack 後第一次就成功。
    # 失敗的部署不換槽，下一次又 build 到同一槽、讀到同一份壞快取，所以不會自己好。程式真的有錯的話第二次一樣失敗，只多花一次 build 的時間
    $cacheDir = Join-Path $targetPath "cache"
    if ($buildExit -ne 0 -and (Test-Path $cacheDir)) {
        Log "[WARN] build 失敗（exit $buildExit），清掉 $targetSlot 的快取，從頭再 build 一次"
        Remove-Item $targetPath -Recurse -Force
        node (Join-Path $repo "node_modules\next\dist\bin\next") build 2>&1 | ForEach-Object { Log "  $_" }
        $buildExit = $LASTEXITCODE
        if ($buildExit -eq 0) { Log "清掉快取重 build 成功（上一次失敗是快取壞掉）" }
    }
    Remove-Item Env:NEXT_DIST_DIR, Env:DATA_DIR, Env:LOGS_DIR, Env:BLOG_DRAFTS_DIR
    if ($buildExit -ne 0) { throw "Build failed (exit $buildExit)，線上沒動、還是 $activeSlot" }
    # 型別檢查（2026-12-02）：next.config.ts 的部署 build 設了 ignoreBuildErrors（Next 內建的檢查走 TS 6 要 88 秒），改在這裡用 TS 7 跑，約 6 秒。
    # 放在 build 之後：這時 <slot>/types 的路由型別才是這次的；失敗跟 build 失敗一樣中止（線上沒動）。有人 --no-verify 繞過 pre-commit 也上不了線
    $tscBin = Join-Path $repo "node_modules\@typescript\native\bin\tsc"
    if (-not (Test-Path $tscBin)) { $tscBin = Join-Path $repo "node_modules\typescript\bin\tsc" }
    Push-Location $live
    try {
        node $tscBin --noEmit -p tsconfig.deploy.json --incremental false 2>&1 | ForEach-Object { Log "  $_" }
        $tscExit = $LASTEXITCODE
    } finally { Pop-Location }
    if ($tscExit -ne 0) { throw "TypeScript 型別檢查失敗（exit $tscExit），線上沒動、還是 $activeSlot" }
    Log "TypeScript 型別檢查通過"
    # 這一槽是哪個 commit build 的（2026-12-01）：frontdoor-ctl.js code 拿它跟前門跑的程式比（watchdog 的「前門落後」告警），deploy.log 也看得到兩邊各是哪一版
    try {
        [IO.File]::WriteAllText((Join-Path $targetPath "kbs-commit.txt"), (git -C $live rev-parse HEAD).Trim())
    } catch { Log "[WARN] 槽的 build commit 沒寫進去：$($_.Exception.Message)" }

    Log "switching $activeSlot → $targetSlot"
    Switch-Slot $targetSlot
    # Cloudflare 快取的是舊版 HTML，裡面引用的是舊版的 JS chunk。所以要清，而且不能等健檢、IndexNow 跑完（2026-11-10 加 Cloudflare 快取時）。
    # 2026-11-29（TODO U1）：改成「新版 server 回得出首頁了才清」，不是切完槽就清。重啟那約 4 秒，Cloudflare 還留著舊 HTML 可以回，
    # 訪客不會看到 502（/_next/static 不再被清，舊版 HTML 要的 chunk 還在邊緣）。最多等 30 秒，等不到也照清（健檢會抓出問題）
    Wait-SiteReady
    Clear-CloudflareCache

    Log "verifying deployment"
    if (-not (Test-Deploy) -or $TestRollback) {
        Log "[ROLLBACK] 健檢沒過，指回 $activeSlot"
        # 前門切過去的：舊版還開著，瞬間切回（不用重新開機）；不行再走 Switch-Slot（前門 activate 舊槽，或重啟）
        if ($script:liveSwitched -and (Invoke-FrontDoor @("rollback")) -eq 0) {
            Set-Content -Path $pointerFile -Value $activeSlot -NoNewline
            Log "前門已切回 $activeSlot（沒有停站）"
        } else {
            Switch-Slot $activeSlot
        }
        Clear-CloudflareCache
        $rolledBack = Test-Deploy
        throw "Deployment verification failed，$(if ($rolledBack) { "已自動退回 $activeSlot，網站正常" } else { '退回上一版後健檢還是沒過，需要人工介入' })"
    }

    # 舊版等手上的請求跑完（最多 60 秒）再關；commit 失敗也沒關係，前門 15 分鐘後自己 commit
    if ($script:liveSwitched) {
        if ((Invoke-FrontDoor @("commit")) -ne 0) { Log "[WARN] 前門 commit 失敗，舊版 15 分鐘後會自動關" }
    }

    # 前門自己的程式有變就重啟前門（2026-12-01）：切槽只換 Next，前門（server.js＋它 require 的 scripts\lib）是長駐行程，
    # 程式改了不重啟就一直跑舊的——12-01 的安全修正 6cc1e59 就是這樣，推上去 33 分鐘都沒生效，手動重啟才載入。
    # 比的是前門開機時記下的檔案雜湊（data\frontdoor-code.json）跟磁碟上（上面 git merge 之後）同一批檔案，沒變就照舊零停機。
    # 重啟後版本不對或健檢沒過 → 丟例外（寄部署失敗信）；這時 Next 槽已經是新版而且驗證過，問題在前門程式本身。
    # 部署失敗（build 沒過、健檢沒過退回）不會走到這裡：前門跟著舊的 Next 槽一起留在舊版，下一次成功的部署再重啟
    $fdLib = Join-Path $PSScriptRoot "lib\frontdoor-code.ps1"
    if (Test-Path $fdLib) {
        . $fdLib
        $null = Sync-FrontDoorCode -CtlPath $frontDoorCtl -AlreadyRestarted:$script:frontDoorRestarted `
            -Log { param($m) Log $m } `
            -Restart { Stop-Site; Start-ScheduledTask -TaskName "kbs0830_NextJS"; $null = Wait-SiteReady 60 } `
            -Verify { Test-Deploy } `
            -IsRunning { (Get-ScheduledTask -TaskName "kbs0830_NextJS").State -eq "Running" }
    } else {
        Log "[WARN] 找不到 $fdLib，這次沒檢查前門程式有沒有變"
    }
    Log "===== Deploy succeeded — https://kbs0830.com updated ====="
    # 邊緣快取預熱（2026-11-29）：上面清掉了 Cloudflare 的頁面快取，一天部署幾十次，訪客幾乎每次都 MISS、回桌機拿（TTFB 0.9 秒 vs HIT 0.46 秒）。
    # 背景跑 scripts\edge-warm.js 照 sitemap 每頁打一次，結果寫 logs\edge-warm.log。
    # RUNNER_TRACKING_ID 清空：GitHub Actions runner 在 job 結束時會把它開的子程序全部砍掉，清掉這個變數才不會被當成這個 job 的
    try {
        $savedTracking = $env:RUNNER_TRACKING_ID
        $env:RUNNER_TRACKING_ID = ""
        Start-Process -FilePath "node" -ArgumentList "`"$(Join-Path $PSScriptRoot 'edge-warm.js')`"" -WindowStyle Hidden -WorkingDirectory $repo
        $env:RUNNER_TRACKING_ID = $savedTracking
        Log "邊緣快取預熱已在背景開始（logs\edge-warm.log）"
    } catch { Log "[WARN] 邊緣快取預熱沒啟動：$($_.Exception.Message)" }
    # 320px 橫向溢出檢查（2026-11-30）：sitemap 每一頁 320px 寬不能左右滑。不放進 GitHub Actions（唯一的 runner 會讓部署排隊），
    # 一樣丟到背景：等 90 秒（預熱跑完）、低優先順序、新的部署一開始就自己停；有溢出寄信。結果在 logs\overflow-check.log
    try {
        $checkScript = Join-Path $PSScriptRoot "overflow-check.ps1"
        if (Test-Path $checkScript) {
            $savedTracking = $env:RUNNER_TRACKING_ID
            $env:RUNNER_TRACKING_ID = ""
            $sha = (git -C $live rev-parse --short HEAD).Trim()
            # -Since：只掃上次部署之後改到的頁（全站那一輪留給每晚的 nightly-scan.ps1）；範圍怎麼算見 overflow-check.ps1 開頭
            $since = Get-LastDeployed
            $sinceArg = if ($since) { " -Since $since" } else { "" }
            Start-Process -FilePath "powershell" -ArgumentList "-NoProfile -ExecutionPolicy Bypass -File `"$checkScript`" -Sha $sha$sinceArg" -WindowStyle Hidden -WorkingDirectory $repo
            $env:RUNNER_TRACKING_ID = $savedTracking
            Log "320px 溢出檢查已在背景開始（logs\overflow-check.log）"
        }
    } catch { Log "[WARN] 320px 溢出檢查沒啟動：$($_.Exception.Message)" }
    # 斷線備援（2026-12-13，A2）：把剛切上線的那一槽轉成靜態備份，同步到 Azure Blob（Cloudflare Worker 在桌機掛掉時讀它）。
    # 背景跑、不等結果：publish-bg.mjs 自己寫 logs\failover-publish.log、拿鎖（上一次還在傳就略過）、低優先順序；
    # 距離上次成功發佈不到 6 小時就略過（每次 build 的 HTML 都不同，全傳約 1,200 檔）；.env.local 沒設 Azure 變數＝exit 3 只寫 log。
    # 跑的是 .live 裡的版本（跟剛 build 的那一槽同一個 commit，public\ 也是同一版）。任何錯誤都不能讓部署變失敗
    try {
        $publishScript = Join-Path $live "scripts\failover\publish-bg.mjs"
        if (Test-Path $publishScript) {
            $savedTracking = $env:RUNNER_TRACKING_ID
            $env:RUNNER_TRACKING_ID = ""
            $slotPath = Join-Path $repo $targetSlot
            Start-Process -FilePath "node" -ArgumentList "`"$publishScript`" --repo `"$repo`" -- --slot `"$slotPath`" --min-interval-hours 6" -WindowStyle Hidden -WorkingDirectory $repo
            $env:RUNNER_TRACKING_ID = $savedTracking
            Log "備援發佈已在背景開始（$targetSlot → Azure Blob，logs\failover-publish.log）"
        }
    } catch { Log "[WARN] 備援發佈沒啟動：$($_.Exception.Message)" }
    # 改用 .live 之前、在正式站資料夾裡的兩個舊槽：上一版也已經在 .live 裡（退回用不到它們）才清掉
    if ($activeSlot -like ".live/*") {
        foreach ($old in ".next-a", ".next-b") {
            $oldPath = Join-Path $repo $old
            if (Test-Path $oldPath) {
                try { Remove-Item $oldPath -Recurse -Force -ErrorAction Stop; Log "清掉舊的 $old（改用 .live 之前的 build 槽）" }
                catch { Log "[WARN] 舊的 $old 沒清掉（可能被 VS Code 鎖住）：$($_.Exception.Message)" }
            }
        }
    }
    Submit-IndexNow
    Update-FeatureRelease
    # Cloudflare 設定有沒有被改掉（www 導向、HTTPS、HSTS、WAF）：只檢查，漂移就寫 log＋寄信，不擋部署
    try { & (Join-Path $PSScriptRoot "cloudflare-config.ps1") -Check -Quiet | Out-Null } catch { Log "[WARN] cloudflare-config 檢查失敗：$($_.Exception.Message)" }
    Update-ResumePdf
    Publish-GeneratedFiles
    $notified = Clear-Alert -Key "deploy" -Subject "部署已恢復正常" -Body "$(git log --oneline -1) 部署成功，網站已更新。"
    if ($notified) { Log "通知：$notified" }
    exit 0
}
catch {
    Log "[FAILED] $($_.Exception.Message)"
    # pnpm install 那條路會先停站；之後 build 失敗的話站還是停著，至少把舊版拉起來
    if ((Get-ScheduledTask -TaskName "kbs0830_NextJS").State -ne "Running") {
        Log "Next.js 沒在跑，用現有的 .next 重新啟動"
        Start-ScheduledTask -TaskName "kbs0830_NextJS"
    }
    Log "===== Deploy FAILED ====="
    # 附上這次部署的 log 尾巴（從 Deploy started 那行起），收信就看得到卡在哪
    $lines = Get-Content $logFile -Encoding utf8
    $start = ($lines | Select-String -Pattern "===== Deploy started =====" | Select-Object -Last 1).LineNumber
    $tail = if ($start) { $lines[($start - 1)..($lines.Count - 1)] | Select-Object -Last 40 } else { $lines | Select-Object -Last 40 }
    $dirtyNote = if ($script:dirtySource -and $script:dirtySource.Count -gt 0) {
        "`n⚠️ 部署時工作目錄有 $($script:dirtySource.Count) 個還沒 commit 的程式檔（可能是別的 session 改到一半，build 失敗多半是這個原因）：`n" + (($script:dirtySource | Select-Object -First 10) -join "`n") + "`n"
    } else { "" }
    $body = "commit：$(git log --oneline -1)`n錯誤：$($_.Exception.Message)`n$dirtyNote`n完整 log：logs\deploy.log`n`n$($tail -join "`n")"
    Log "通知：$(Send-Alert -Key 'deploy' -CooldownMinutes 0 -Subject '部署失敗' -Body $body)"
    exit 1
}
finally {
    Remove-Item $deployLock -Force -ErrorAction SilentlyContinue
}
