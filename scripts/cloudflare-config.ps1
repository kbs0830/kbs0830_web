# Cloudflare 設定寫成程式（TODO「Cloudflare 設定寫成腳本」，2026-11-09）。
# 之前這些設定只存在 dashboard：www 導向 9 月「設好了」其實沒存成功、HTTP→HTTPS 一直沒開，都是事後才發現。
#
# 管四件事：
#   1. Always Use HTTPS（http:// → https:// 301）
#   2. HSTS（瀏覽器記住只走 https；max-age 一年、含子網域、不 preload——2026-11-30 使用者確認 kbs0830.com 底下沒有只能走 HTTP 的子網域後，
#      從半年／不含子網域改成這樣（TODO R8）；不加 preload：進了瀏覽器內建清單要撤掉得等好幾個月）
#   3. www → 裸網域 301（Single Redirect；dashboard 用範本建的那條也算數，不會重複建）
#   4. WAF 自訂規則：擋掃描器（/wp-*、*.php、/.env、/.git、xmlrpc，2026-11-30 TODO R4 再加實際在 404 紀錄裡常出現的：/.svn、/.claude、/.cursor、credentials.json、
#      terraform.tfstate、id_rsa、appsettings.json、web.config、heapdump、Joomla 的 /components/com_ 跟 /plugins/）。網站本身沒有這些路徑，
#      server.log 裡這類請求佔大宗，在 Cloudflare 擋掉就不會打到桌機
#   5. 快取規則（2026-11-10）：靜態頁的 HTML 由 Cloudflare 直接回，不用每次經 Tunnel 繞回桌機（TTFB ~0.7s → ~0.05s），
#      桌機掛掉時快取過的頁面也還看得到。快取多久照 Next.js 送的 Cache-Control（靜態頁 s-maxage 一年、/stats no-store），
#      所以「部署後一定要清快取」：deploy.ps1 部署成功（或退回）後帶 -Purge 呼叫。
#      排除：/api/（沒送 Cache-Control，不排除的話 Cloudflare 會照預設存 2 小時）、/stats、
#      Accept 要 text/markdown 的請求（Markdown for Agents 跟網頁同一個網址，快取 key 不看 Accept，混在一起會互相蓋掉）、
#      首頁的 RSC 預取 /?_rsc=…（2026-11-30，TODO C20：-Purge 對首頁只能清 https://kbs0830.com/ 這個網址，帶查詢字串的清不到，
#      部署後 Cloudflare 一直回舊建置的預取，A21s 上出現「preload 了舊字型卻沒用到」的警告；其他路徑用 prefix 清得到，照舊快取）
#   5b. 站內搜尋 API 快取（2026-12-10，使用者：「Cloudflare 快取搜尋結果改呀」）：/api/search/text 照 origin 的 Cache-Control
#      （public, max-age=60, s-maxage=86400；429／500 是 no-store）存在邊緣，同一個字第二個人搜就不用穿過 Tunnel。
#      5. 排除了整個 /api/，所以另外一條、只對這一個路徑；-Purge 也清 kbs0830.com/api/search/text（部署換了文章就清）
#
# 用法（Windows PowerShell 5.1）：
#   powershell -File scripts\cloudflare-config.ps1          只檢查，列出跟預期不同的地方（不改任何東西）
#   powershell -File scripts\cloudflare-config.ps1 -Apply   把不同的地方改成預期的樣子，改完用 curl 回查
#   powershell -File scripts\cloudflare-config.ps1 -Purge   清掉會變的頁面的快取（部署後用；不清 /_next/ 靜態檔，TODO W2）
#   powershell -File scripts\cloudflare-config.ps1 -PurgeAll 清掉 Cloudflare 全部快取
# deploy.ps1 每次部署帶 -Check -Quiet 呼叫：有設定被改掉（漂移）就寫 log＋寄信，不擋部署。
#
# 金鑰：.env.local 的 CLOUDFLARE_CONFIG_TOKEN。沒設就什麼都不做（log 寫 skipped）。
# 權限、只限 kbs0830.com：Zone Settings:Edit、Single Redirect:Edit、Zone WAF:Edit、Cache Rules:Edit、Cache Purge:Purge
# （後兩個是 5. 快取要的；token 還沒加的話快取那項只寫 skipped，不當成漂移、不寄信）
# （跟讀流量的 CLOUDFLARE_ANALYTICS_TOKEN 分開：那把只能讀，外洩也改不了設定）
# 不能用 ??、?.、三元運算子（PS 5.1）。

param([switch]$Apply, [switch]$Check, [switch]$Quiet, [switch]$Purge, [switch]$PurgeAll)

[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$repo = Split-Path -Parent $PSScriptRoot
# 在 worktree（.claude\worktrees\<名字>）裡跑時沒有 .env.local、logs\：改用主資料夾（正式站）那份，才能在推上去之前先 -Apply（2026-11-30，C20）
if (-not (Test-Path (Join-Path $repo ".env.local"))) {
    $common = ""
    try { $common = (& git -C $repo rev-parse --path-format=absolute --git-common-dir 2>$null | Select-Object -First 1) } catch {}
    if ($common) {
        $main = Split-Path -Parent ($common -replace '/', '\')
        if (Test-Path (Join-Path $main ".env.local")) { $repo = $main }
    }
}
$zone = "bedff9fea6cd187647a5f2dbd02ae833"  # kbs0830.com（不是機密，features/stats/lib/cloudflare-analytics.ts 也寫死）
$api = "https://api.cloudflare.com/client/v4/zones/$zone"
$logFile = Join-Path $repo "logs\deploy.log"

. (Join-Path $PSScriptRoot "lib\logger.ps1")
. (Join-Path $PSScriptRoot "lib\notify.ps1")
function Say($msg) { if (-not $Quiet) { Write-Host $msg } }

# --- 金鑰 ---
$token = $null
$envFile = Join-Path $repo ".env.local"
if (Test-Path $envFile) {
    foreach ($line in [IO.File]::ReadAllLines($envFile)) {
        if ($line -match '^\s*CLOUDFLARE_CONFIG_TOKEN\s*=\s*"?([^"\s]+)"?\s*$') { $token = $Matches[1] }
    }
}
if (-not $token) {
    Say "skipped：.env.local 沒有 CLOUDFLARE_CONFIG_TOKEN"
    exit 0
}
$headers = @{ Authorization = "Bearer $token" }

function Cf($method, $path, $body) {
    $req = @{ Method = $method; Uri = "$api$path"; Headers = $headers; ContentType = "application/json; charset=utf-8" }
    if ($body) { $req.Body = [Text.Encoding]::UTF8.GetBytes(($body | ConvertTo-Json -Depth 10 -Compress)) }
    try {
        return Invoke-RestMethod @req
    } catch {
        # 權限不夠時 Cloudflare 有時回 403 但沒有錯誤內容（ErrorDetails 是 null），所以狀態碼一定要帶上
        $status = ""
        if ($_.Exception.Response) { $status = "HTTP $([int]$_.Exception.Response.StatusCode) " }
        $msg = $_.Exception.Message
        if ($_.ErrorDetails -and $_.ErrorDetails.Message) {
            try { $msg = (($_.ErrorDetails.Message | ConvertFrom-Json).errors | ForEach-Object { "$($_.code) $($_.message)" }) -join "；" } catch {}
        }
        throw "$method $path → $status$msg"
    }
}

# --- 預期的樣子 ---
$hsts = @{ enabled = $true; max_age = 31536000; include_subdomains = $true; preload = $false; nosniff = $true }
$wwwRule = @{
    ref = "kbs0830_www_to_apex"
    description = "www → kbs0830.com（scripts/cloudflare-config.ps1）"
    expression = '(http.host eq "www.kbs0830.com")'
    action = "redirect"
    action_parameters = @{ from_value = @{
        status_code = 301
        target_url = @{ expression = 'concat("https://kbs0830.com", http.request.uri.path)' }
        preserve_query_string = $true
    } }
}
# 只用 contains（免費方案的規則語言都能用）。網站沒有任何路徑含這些字串：改路由前想一下會不會被擋
$scannerPaths = @("/wp-", ".php", "/.env", "/.git", "xmlrpc", "/.svn", "/.claude", "/.cursor", "/credentials.json", "terraform.tfstate", "/id_rsa", "appsettings.json", "web.config", "heapdump", "/components/com_", "/plugins/editors", "/plugins/system")
$scannerExpr = (($scannerPaths | ForEach-Object { '(http.request.uri.path contains "' + $_ + '")' }) -join " or ")
$wafRule = @{
    ref = "kbs0830_block_scanners"
    description = "擋掃描器：/wp-*、*.php、dotfile、金鑰／設定檔、Joomla 外掛（scripts/cloudflare-config.ps1）"
    expression = $scannerExpr
    action = "block"
}

# 5. 快取：靜態頁照 origin 的 Cache-Control 存在 Cloudflare。not (... contains ...) 要加括號，not 的優先順序比 contains 高
$cacheExpr = '(http.host eq "kbs0830.com" and not (http.request.uri.path contains "/api/") and http.request.uri.path ne "/stats" and not any(http.request.headers["accept"][*] contains "text/markdown") and not (http.request.uri.path eq "/" and http.request.uri.query contains "_rsc="))'
$cacheRule = @{
    ref = "kbs0830_cache_static"
    description = "靜態頁快取，照 origin Cache-Control；排除 /api/、/stats、Markdown、首頁的 RSC 預取（scripts/cloudflare-config.ps1）"
    expression = $cacheExpr
    action = "set_cache_settings"
    action_parameters = @{
        cache = $true
        edge_ttl = @{ mode = "respect_origin" }
        browser_ttl = @{ mode = "respect_origin" }
    }
}

# 5b. 站內搜尋 API：回應只跟網址有關（沒有 cookie、不看是誰），照 origin 的 Cache-Control 存（s-maxage 1 天、瀏覽器 60 秒；429／500 是 no-store 不會存）
$searchCacheExpr = '(http.host eq "kbs0830.com" and http.request.uri.path eq "/api/search/text")'
$searchCacheRule = @{
    ref = "kbs0830_cache_search"
    description = "站內搜尋 API 快取，照 origin Cache-Control（s-maxage 1 天）；部署時 -Purge 清（scripts/cloudflare-config.ps1）"
    expression = $searchCacheExpr
    action = "set_cache_settings"
    action_parameters = @{
        cache = $true
        edge_ttl = @{ mode = "respect_origin" }
        browser_ttl = @{ mode = "respect_origin" }
    }
}

# 權限不夠時 Cloudflare 回 10000 Authentication error／9109 Unauthorized
function Test-NoPermission($err) { return "$err" -match "HTTP 403|10000|9109|Authentication error|Unauthorized|not authorized" }

if ($Purge -or $PurgeAll) {
    try {
        # 預設只清「會變的頁面」（2026-11-29，TODO W2）：一天部署 30～47 次，purge_everything 連檔名帶 hash、內容永遠不變的
        # /_next/static、字型、圖片也一起清，每次部署後 Cloudflare 都是空的。現在照 src/app 的第一層資料夾逐一清（prefix），
        # 加上首頁跟幾個根目錄檔案；/_next/、/image/ 不清。-PurgeAll 或 prefix 清失敗時退回 purge_everything。
        $purged = $false
        if (-not $PurgeAll) {
            try {
                $appDir = Join-Path $PSScriptRoot "..\src\app"
                # 2026-12-01 雙語版：中文頁面搬進 src/app/(zh)/（路由群組，括號不在網址裡），英文在 src/app/en/。
                # 路由群組本身不是網址，要往裡面再列一層；en 是一般資料夾，照第一層算（/en 底下全清）
                $groupDirs = @(Get-ChildItem $appDir -Directory -ErrorAction Stop | Where-Object { $_.Name -match '^\(.+\)$' } | ForEach-Object { Get-ChildItem $_.FullName -Directory -ErrorAction Stop })
                $dirs = @(@(Get-ChildItem $appDir -Directory -ErrorAction Stop) + $groupDirs | Where-Object { $_.Name -notmatch '^[_(\[@]' -and $_.Name -ne "api" } | ForEach-Object { $_.Name })
                $roots = @("sitemap", "robots", "feed.xml", "llms", "manifest", "site.webmanifest", "sw.js", "offline.html", "icon", "apple-icon", "jump-index", "favicon", "api/search/text")
                $prefixes = @($dirs + $roots | Select-Object -Unique | ForEach-Object { "kbs0830.com/$_" })
                if ($dirs.Count -lt 5) { throw "src/app 的資料夾只讀到 $($dirs.Count) 個，不像是對的" }
                Cf POST "/purge_cache" @{ files = @("https://kbs0830.com/", "https://kbs0830.com") } | Out-Null
                for ($i = 0; $i -lt $prefixes.Count; $i += 30) {
                    Cf POST "/purge_cache" @{ prefixes = @($prefixes[$i..([Math]::Min($i + 29, $prefixes.Count - 1))]) } | Out-Null
                }
                $purged = $true
                Say "已清除 Cloudflare 快取（首頁＋$($prefixes.Count) 個路徑，不含 /_next/ 靜態檔）"
                Write-TimestampedLog -LogFile $logFile -Message "Cloudflare 快取已清除（首頁＋$($prefixes.Count) 個路徑 prefix，保留 /_next/static）"
            } catch {
                if (Test-NoPermission $_) { Say "skipped：token 沒有 Cache Purge 權限"; exit 0 }
                Write-TimestampedLog -LogFile $logFile -Message "[WARN] Cloudflare 依路徑清快取失敗，改清全部：$($_.Exception.Message)"
            }
        }
        if (-not $purged) {
            Cf POST "/purge_cache" @{ purge_everything = $true } | Out-Null
            Say "已清除 Cloudflare 快取（全部）"
            Write-TimestampedLog -LogFile $logFile -Message "Cloudflare 快取已清除（purge_everything）"
        }
        exit 0
    } catch {
        if (Test-NoPermission $_) { Say "skipped：token 沒有 Cache Purge 權限"; exit 0 }
        Write-TimestampedLog -LogFile $logFile -Message "[WARN] Cloudflare 清快取失敗：$($_.Exception.Message)"
        exit 1
    }
}

function Get-Entrypoint($phase) {
    try { return (Cf GET "/rulesets/phases/$phase/entrypoint").result } catch { if ("$_" -match "10003|not found|404") { return $null } else { throw } }
}
function Set-RuleIfMissing($phase, $rule, $isPresent) {
    $ep = Get-Entrypoint $phase
    $rules = @()
    if ($ep -and $ep.rules) { $rules = @($ep.rules) }
    $found = $rules | Where-Object { & $isPresent $_ } | Select-Object -First 1
    if ($found -and $found.enabled -ne $false) { return "ok" }
    if (-not $Apply) { if ($found) { return "規則在但被停用" } else { return "沒有這條規則" } }
    if ($found) {
        Cf PATCH "/rulesets/$($ep.id)/rules/$($found.id)" (@{ enabled = $true } + $rule) | Out-Null
        return "已重新啟用"
    }
    if ($ep) { Cf POST "/rulesets/$($ep.id)/rules" $rule | Out-Null }
    else { Cf PUT "/rulesets/phases/$phase/entrypoint" @{ rules = @($rule) } | Out-Null }
    return "已建立"
}

$drift = @()
$report = @()
try {
    # 1. Always Use HTTPS
    $https = (Cf GET "/settings/always_use_https").result.value
    if ($https -ne "on") {
        if ($Apply) { Cf PATCH "/settings/always_use_https" @{ value = "on" } | Out-Null; $report += "Always Use HTTPS：已打開" }
        else { $drift += "Always Use HTTPS 是 $https" }
    } else { $report += "Always Use HTTPS：ok" }

    # 2. HSTS
    $sh = (Cf GET "/settings/security_header").result.value.strict_transport_security
    if (-not $sh.enabled -or [int]$sh.max_age -lt $hsts.max_age -or [bool]$sh.include_subdomains -ne $hsts.include_subdomains) {
        if ($Apply) { Cf PATCH "/settings/security_header" @{ value = @{ strict_transport_security = $hsts } } | Out-Null; $report += "HSTS：已設成 max-age 一年＋含子網域" }
        else { $drift += "HSTS 跟預期不同（enabled=$($sh.enabled) max_age=$($sh.max_age) includeSubDomains=$($sh.include_subdomains)；預期 一年＋含子網域）" }
    } else { $report += "HSTS：ok" }

    # 2b. Email Obfuscation 關掉（2026-11-29，使用者同意）：頁尾有 Email，Cloudflare 就在每一頁插一支 email-decode.min.js 把網址還原——
    #     多一個請求、要在 CSP 開洞，/colophon 的 SVG 連結還讓它丟例外（o.href.indexOf is not a function）。
    #     信箱本來就公開在 JSON-LD、llms.txt，混淆擋不了什麼爬蟲
    $eo = (Cf GET "/settings/email_obfuscation").result.value
    if ($eo -ne "off") {
        if ($Apply) { Cf PATCH "/settings/email_obfuscation" @{ value = "off" } | Out-Null; $report += "Email Obfuscation：已關" }
        else { $drift += "Email Obfuscation 是 $eo（應該關）" }
    } else { $report += "Email Obfuscation：ok（關）" }

    # 3. www → 裸網域（dashboard 範本建的那條也算：導向規則、條件裡有 www）
    $r = Set-RuleIfMissing "http_request_dynamic_redirect" $wwwRule { param($x) $x.action -eq "redirect" -and "$($x.expression)" -match "www" }
    if ($r -eq "ok") { $report += "www 導向：ok" } elseif ($Apply) { $report += "www 導向：$r" } else { $drift += "www 導向：$r" }

    # 4. WAF 擋掃描器
    $r = Set-RuleIfMissing "http_request_firewall_custom" $wafRule { param($x) $x.ref -eq "kbs0830_block_scanners" }
    if ($r -eq "ok") {
        # 規則在、也啟用中：內容（expression）跟預期不一樣的話也要更新（Set-RuleIfMissing 只看規則在不在）
        $epWaf = Get-Entrypoint "http_request_firewall_custom"
        $curWaf = @($epWaf.rules) | Where-Object { $_.ref -eq "kbs0830_block_scanners" } | Select-Object -First 1
        if ($curWaf -and "$($curWaf.expression)" -ne $scannerExpr) {
            if ($Apply) { Cf PATCH "/rulesets/$($epWaf.id)/rules/$($curWaf.id)" (@{ enabled = $true } + $wafRule) | Out-Null; $report += "WAF 擋掃描器：規則內容已更新（$($scannerPaths.Count) 種路徑）" }
            else { $drift += "WAF 擋掃描器：規則內容跟預期不同（-Apply 會更新）" }
        } else { $report += "WAF 擋掃描器：ok" }
    } elseif ($Apply) { $report += "WAF 擋掃描器：$r" } else { $drift += "WAF 擋掃描器：$r" }

    # 5. 靜態頁快取（token 還沒加 Cache Rules 權限就 skipped，不算漂移）
    try {
        $r = Set-RuleIfMissing "http_request_cache_settings" $cacheRule { param($x) $x.ref -eq "kbs0830_cache_static" }
        if ($r -eq "ok") {
            # 規則在、也啟用中：條件（expression）跟預期不同也要更新（2026-11-30 C20 加排除首頁 RSC 預取時補的，之前只看規則在不在）
            $epCache = Get-Entrypoint "http_request_cache_settings"
            $curCache = @($epCache.rules) | Where-Object { $_.ref -eq "kbs0830_cache_static" } | Select-Object -First 1
            if ($curCache -and "$($curCache.expression)" -ne $cacheExpr) {
                if ($Apply) { Cf PATCH "/rulesets/$($epCache.id)/rules/$($curCache.id)" (@{ enabled = $true } + $cacheRule) | Out-Null; $report += "靜態頁快取：規則條件已更新" }
                else { $drift += "靜態頁快取：規則條件跟預期不同（-Apply 會更新）" }
            } else { $report += "靜態頁快取：ok" }
        } elseif ($Apply) { $report += "靜態頁快取：$r" } else { $drift += "靜態頁快取：$r" }
    } catch {
        if (Test-NoPermission $_) { $report += "靜態頁快取：skipped（token 沒有 Cache Rules 權限）" } else { throw }
    }

    # 5b. 站內搜尋 API 快取（跟 5. 同一個 phase、不同 ref；條件不同也算漂移）
    try {
        $r = Set-RuleIfMissing "http_request_cache_settings" $searchCacheRule { param($x) $x.ref -eq "kbs0830_cache_search" }
        if ($r -eq "ok") {
            $epCache = Get-Entrypoint "http_request_cache_settings"
            $curSearch = @($epCache.rules) | Where-Object { $_.ref -eq "kbs0830_cache_search" } | Select-Object -First 1
            if ($curSearch -and "$($curSearch.expression)" -ne $searchCacheExpr) {
                if ($Apply) { Cf PATCH "/rulesets/$($epCache.id)/rules/$($curSearch.id)" (@{ enabled = $true } + $searchCacheRule) | Out-Null; $report += "搜尋 API 快取：規則條件已更新" }
                else { $drift += "搜尋 API 快取：規則條件跟預期不同（-Apply 會更新）" }
            } else { $report += "搜尋 API 快取：ok" }
        } elseif ($Apply) { $report += "搜尋 API 快取：$r" } else { $drift += "搜尋 API 快取：$r" }
    } catch {
        if (Test-NoPermission $_) { $report += "搜尋 API 快取：skipped（token 沒有 Cache Rules 權限）" } else { throw }
    }
} catch {
    $err = "Cloudflare API 失敗：$($_.Exception.Message)"
    Say $err
    Write-TimestampedLog -LogFile $logFile -Message "[WARN] cloudflare-config：$err"
    exit 1
}

$report | ForEach-Object { Say "  $_" }

if ($Apply) {
    # 改完回查（Cloudflare 生效通常幾秒內）
    Start-Sleep -Seconds 5
    $checks = @(
        @{ name = "http:// → https"; url = "http://kbs0830.com/"; want = 301 },
        @{ name = "www → 裸網域"; url = "https://www.kbs0830.com/"; want = 301 },
        @{ name = "擋 /wp-admin"; url = "https://kbs0830.com/wp-admin"; want = 403 },
        @{ name = "擋 /terraform.tfstate"; url = "https://kbs0830.com/terraform.tfstate"; want = 403 },
        @{ name = "擋 /.claude/settings.local.json"; url = "https://kbs0830.com/.claude/settings.local.json"; want = 403 },
        @{ name = "/.well-known/security.txt 照常"; url = "https://kbs0830.com/.well-known/security.txt"; want = 200 },
        @{ name = "首頁照常"; url = "https://kbs0830.com/"; want = 200 }
    )
    foreach ($c in $checks) {
        # 不用 Invoke-WebRequest -MaximumRedirection 0：PS 5.1 遇到 301 會丟例外、拿不到狀態碼（第一次跑顯示 0）
        $code = 0
        try {
            $wr = [Net.HttpWebRequest]::Create($c.url)
            $wr.AllowAutoRedirect = $false
            $wr.Method = "HEAD"
            $wr.UserAgent = "kbs0830-cloudflare-config"
            $resp = $wr.GetResponse()
            $code = [int]$resp.StatusCode
            $resp.Close()
        } catch [Net.WebException] {
            if ($_.Exception.Response) { $code = [int]$_.Exception.Response.StatusCode; $_.Exception.Response.Close() }
        }
        $mark = "NG"; if ($code -eq $c.want) { $mark = "OK" }
        Say "  [$mark] $($c.name)：$code（預期 $($c.want)）"
    }
    # 快取：同一頁打兩次，第二次要是 HIT（/stats、首頁的 RSC 預取要一直是 BYPASS／DYNAMIC，不能被存）
    $cacheStatus = {
        param($url)
        try {
            $wr = [Net.HttpWebRequest]::Create($url)
            $wr.UserAgent = "kbs0830-cloudflare-config"
            $resp = $wr.GetResponse(); $s = $resp.Headers["cf-cache-status"]; $resp.Close(); return "$s"
        } catch { return "error" }
    }
    foreach ($u in "https://kbs0830.com/", "https://kbs0830.com/stats", "https://kbs0830.com/?_rsc=cfcheck") {
        & $cacheStatus $u | Out-Null
        Start-Sleep -Seconds 2
        $s = & $cacheStatus $u
        $want = "HIT"; if ($u -like "*/stats" -or $u -like "*_rsc=*") { $want = "不是 HIT" }
        $ok = ($want -eq "HIT" -and $s -eq "HIT") -or ($want -ne "HIT" -and $s -ne "HIT")
        $mark = "NG"; if ($ok) { $mark = "OK" }
        Say "  [$mark] 快取 $u：cf-cache-status=$s（預期 $want）"
    }
    # 搜尋 API（5b）：正式站要先部署送 public, s-maxage 的版本才會 HIT；還是 private 的舊版就只提示、不算 NG
    $searchUrl = "https://kbs0830.com/api/search/text?kind=post&limit=10&q=cfcheck"
    $searchCc = ""
    try {
        $wr = [Net.HttpWebRequest]::Create($searchUrl); $wr.UserAgent = "kbs0830-cloudflare-config"
        $resp = $wr.GetResponse(); $searchCc = "$($resp.Headers["Cache-Control"])"; $resp.Close()
    } catch { $searchCc = "error" }
    if ($searchCc -notmatch "s-maxage") {
        Say "  [--] 快取 $searchUrl：origin 送的是「$searchCc」，正式站部署新版（public, s-maxage）後再跑一次 -Apply 或 curl -sI 兩次看 HIT"
    } else {
        Start-Sleep -Seconds 2
        $s = & $cacheStatus $searchUrl
        $mark = "NG"; if ($s -eq "HIT") { $mark = "OK" }
        Say "  [$mark] 快取 $searchUrl：cf-cache-status=$s（預期 HIT）"
    }
    Write-TimestampedLog -LogFile $logFile -Message "cloudflare-config -Apply：$($report -join '；')"
    exit 0
}

if ($drift.Count -gt 0) {
    $msg = "Cloudflare 設定跟預期不同：`n- " + ($drift -join "`n- ") + "`n`n修正：powershell -File scripts\cloudflare-config.ps1 -Apply"
    Say $msg
    Write-TimestampedLog -LogFile $logFile -Message "[WARN] cloudflare-config 漂移：$($drift -join '；')"
    if ($Check) { $r = Send-Alert -Key "cloudflare-config" -CooldownMinutes 1440 -Subject "🟠 Cloudflare 設定被改掉了" -Body $msg; Write-TimestampedLog -LogFile $logFile -Message "  通知：$r" }
    exit 2
}
Say "全部符合預期"
exit 0
