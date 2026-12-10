# A2 備援站（Azure 版）：開儲存體帳戶要做的事

2026-12-11｜給站長照著點。備份放在 Azure **Blob Storage 的一個私有容器**，Cloudflare Worker 用「只能讀、有到期日」的 SAS token 讀它；桌機掛掉時訪客看到靜態備份頁。
設計與取捨見 `docs/failover-design.md`（Worker 邏輯不變，備份來源從 S3 換成 Azure Blob；S3 版 12/11 作廢（AWS 帳號還沒開），程式碼留在 git 歷史）。

> **你只做到「儲存體帳戶、容器、兩組 SAS token、預算提醒」。** 其他（上傳、Worker 設定與部署）由我做。
> **SAS token、帳戶金鑰、連線字串一律不要貼到聊天、不要截圖**：只告訴我「放好了」。
> 這份文件的所有步驟都不會讓網站停機；任何一步出錯都可以直接放棄（刪掉資源群組就清乾淨，見最後），網站完全不受影響。
> 建議用**電腦**（Parsec／Tailscale 連回桌機也行）：入口網站在手機上很難操作。

## 我選的認證方式：兩組「容器層級 SAS token」（不用帳戶金鑰）

| | 寫入用（桌機 `.env.local`） | 唯讀用（Cloudflare Worker secret） |
|---|---|---|
| 權限 | 讀、新增、建立、寫入、刪除、列出（`racwdl`） | 只有讀（`r`） |
| 範圍 | 只有 `failover` 這一個容器 | 同左 |
| 到期日 | 1 年 | 1 年 |
| 放哪 | `AZURE_FAILOVER_WRITE_SAS` | Worker secret `AZURE_READ_SAS`（另外也可放 `.env.local` 的 `AZURE_FAILOVER_READ_SAS`，讓發佈腳本幫你檢查它有沒有過期） |

為什麼不用帳戶金鑰（Shared Key）：帳戶金鑰等於整個儲存體帳戶的全部權限，外洩就是整個帳戶；SAS 只能動一個容器、只有列出的權限、會自己過期。而且 SAS 在入口網站點幾下就產生，不用自己算簽名。
為什麼寫、讀分兩組：放在 Cloudflare 上的那組**只能讀**，萬一外洩也改不了備份；能寫的那組只放桌機。
也考慮過 Microsoft Entra 的「使用者委派 SAS」（最安全）：它最長只有 7 天，而且要有人定期登入產生，不適合長期自動運作，所以不選。
**代價**：SAS 會過期。發佈腳本在寫入 SAS 剩不到 30 天時會印警告，過期則直接停止（exit 4）；唯讀那組有放進 `.env.local` 的話也一樣檢查。Worker 上那組過期時，備援頁會變成「backup unavailable」（502），所以**請把兩個到期日記在手機行事曆（到期前 1 個月提醒）**。

---

## 費用（查證日 2026-12-11；價格取自 Azure 官方 Retail Prices API）

**日本東部（japaneast）、Standard 效能、Hot 存取層、LRS 備援**：

| 項目 | 官方單價 | 我們的用量 | 每月 |
|---|---|---|---|
| 儲存 | $0.02／GB·月 | 約 0.14 GB（12/11 實測 dry-run：1,741 檔、壓縮後 139.8 MB） | **< $0.01** |
| 寫入（每次 PUT） | $0.05／1 萬次 | 每次發佈約 1,200 個 HTML 要重傳（每次 build 的 HTML 都不同，其他檔跳過）≈ $0.006／次 | 每天 1 次 ≈ **$0.18**；每 6 小時 1 次 ≈ **$0.72** |
| 列出（發佈時比對） | $0.05／1 萬次 | 每次發佈 1 次 | 可忽略 |
| 讀取（只有桌機掛掉時才有） | $0.004／1 萬次 | 一個頁面約 1～數十次 GET（靜態檔在 Cloudflare 邊緣快取一天） | 整天停機＋大流量也 < $1（估算） |
| 出站流量 | 每月前 100 GB $0，之後 $0.11／GB（Internet 路由）| 壓縮後每頁約 0.1 MB，10 萬次瀏覽 ≈ 10 GB | $0（落在免費的 100 GB 內） |
| **合計** | | | **約 $0.2～0.8／月** |

- 學生方案 $100 額度：花不完。**但額度要在 12 個月內用（官方頁寫法）**，之後訂用帳戶會怎樣（停用？轉付費？）我沒查到明文 (?)——到期前 1 個月請看一下入口網站的提示，決定升級（Pay-As-You-Go）或把備援搬走。這也是為什麼 SAS 我只建議到 1 年。
- 為什麼是 **Hot**：Cool 層儲存便宜一點（$0.011／GB），但寫入 $0.10／1 萬次（貴一倍）、讀取 $0.01／1 萬次，還有 30 天提早刪除費；我們檔案小（0.14 GB 一個月只差 $0.001）、天天覆寫，Hot 總成本較低。
- 為什麼是 **LRS**（本地備援，資料在同一個資料中心存 3 份）：這只是「備份的備份」——原始資料在桌機與 git，整個資料中心壞了下一次發佈就重建；GRS／ZRS 較貴（沒查價格），對這個用途沒有價值。
- 為什麼是**日本東部**：離 Cloudflare 台灣／日本節點近；東亞（香港）儲存單價 $0.024，貴 20%，寫入價相同。**學生訂用帳戶可能只開放部分區域 (?)**：下拉選單沒有日本東部就選「East Asia」或清單裡離台灣最近的，回報我區域名稱即可（程式不綁區域，只綁帳戶名稱）。
- 價格來源（可自己驗證）：
  - 日本東部：<https://prices.azure.com/api/retail/prices?currencyCode=USD&$filter=serviceName%20eq%20%27Storage%27%20and%20armRegionName%20eq%20%27japaneast%27%20and%20productName%20eq%20%27General%20Block%20Blob%20v2%27%20and%20skuName%20eq%20%27Hot%20LRS%27>（Hot LRS：`Data Stored`、`Write Operations`、`Read Operations`、`LRS List and Create Container Operations`）
  - 出站流量：<https://prices.azure.com/api/retail/prices?currencyCode=USD&$filter=serviceName%20eq%20%27Bandwidth%27%20and%20armRegionName%20eq%20%27japaneast%27%20and%20priceType%20eq%20%27Consumption%27>（`Standard Data Transfer Out`，`tierMinimumUnits` 0 → $0、100 → $0.11）
  - Cool 層對照：同上，`skuName eq 'Cool LRS'`
  - 學生方案內容：<https://azure.microsoft.com/en-us/pricing/offers/students/>（$100、不用信用卡）、<https://azure.microsoft.com/pricing/offers/ms-azr-0170p>（額度 12 個月內使用）
  - 人看得懂的價目頁（我沒讀過內容，只確認 API 數字）：<https://azure.microsoft.com/en-us/pricing/details/storage/blobs/>
- 「出站前 100 GB 免費」是每月、整個帳戶所有服務合計；這裡只列出 API 表格的第一段價格。

---

## 步驟 1：確認訂用帳戶
1. 電腦瀏覽器開 <https://portal.azure.com>，用學校帳號登入（你已經登入過了）。
2. 上方搜尋框輸入 **Subscriptions** → 點進去，應該看到 **Azure for Students**，狀態 **Active**。點進去記下「**Credits remaining**／剩餘額度」與到期日（如果有顯示）→ 步驟 7 回報。
- 出錯：看不到任何訂用帳戶 → 登入的帳號不對（右上角頭像確認是學校帳號）；或學生驗證還沒完成，回 <https://azure.microsoft.com/free/students/> 重新驗證。

## 步驟 2：預算提醒（先做，之後才不怕）
1. **Subscriptions** → 點 **Azure for Students** → 左邊選單 **Budgets** → **+ Add**。
2. 名稱 `alert-small`；Reset period **Monthly**；Creation date 保持預設；Expiration date 選 2 年後；金額 **`2`**（USD）→ Next。
3. **Alert conditions** 加三個：**Actual** 50%、**Actual** 100%、**Forecasted** 100%；Alert recipients 填你的信箱（學校信箱也行，建議同時填你會看的私人信箱）。→ **Create**。
4. 再建第二個預算 `alert-hard`、金額 **`10`**、只設 **Actual 100%**（這個響了就是出事了，見「出錯對照」）。
- 官方說明：<https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets>。文件說**新訂用帳戶最多要等 48 小時才能用 Cost Management**，預算頁灰色或建不起來就先跳過、明天再做，不影響後面步驟。
- (?) 預算是看「用量金額」，學生額度折抵後可能還是顯示原金額；實際扣到額度還是現金，以 Subscriptions 頁的 Credits 為準。找不到 Budgets 選單（學生方案畫面可能不同）→ 截圖給我（不含任何金鑰）。

## 步驟 3：建儲存體帳戶
1. 搜尋框輸入 **Storage accounts** → **Create**。
2. **Basics** 分頁：
   - Subscription：**Azure for Students**
   - Resource group：**Create new** → 名稱 `kbs0830-failover-rg`（全部資源放這一個資料夾，之後刪它就全清掉）
   - Storage account name：`kbs0830fo` 加 6 個隨機小寫字母或數字，例如 `kbs0830fox7k2q9`（全 Azure 唯一；**3～24 字、只能小寫字母與數字，不能有減號**；這個名稱不是機密，會寫進 `wrangler.toml`）
   - Region：**(Asia Pacific) Japan East**
   - Primary service：選 **Azure Blob Storage or Azure Data Lake Storage Gen 2**（如果畫面有這個欄位）
   - Performance：**Standard**
   - Redundancy：**Locally-redundant storage (LRS)**
3. **Advanced** 分頁：
   - Require secure transfer for REST API operations：**勾選**（預設）
   - Allow enabling anonymous access on individual containers：**取消勾選**（這個備份永遠不公開，只有帶 SAS 的請求讀得到）
   - Enable storage account key access：**勾選**（預設；SAS 是用帳戶金鑰簽的，關掉的話 SAS 全部失效）
   - Minimum TLS version：**Version 1.2**（預設）
   - Access tier：**Hot**
4. **Networking** 分頁：Public network access 保持 **Enabled from all networks**（Cloudflare Worker 的出口 IP 不固定，沒辦法白名單；安全靠私有容器＋SAS）。
5. **Data protection** 分頁：把 **Enable soft delete for blobs**（預設通常是勾選 7 天 (?)）**取消勾選**——備份每次發佈都會覆寫上千個檔，soft delete 會把舊版留 7 天一起計費；這份備份隨時能重建，不需要。
6. **Review + create** → 確認畫面寫 Japan East、Standard、LRS → **Create** → 等「Your deployment is complete」（約 1 分鐘）→ **Go to resource**。
- 記下**儲存體帳戶名稱**（步驟 7 回報；不是機密）。

## 步驟 4：建私有容器
1. 儲存體帳戶頁左邊 **Data storage** → **Containers** → **+ Container**。
2. Name：`failover`；**Anonymous access level：Private (no anonymous access)** → **Create**。

## 步驟 5：產生「寫入用」SAS token
1. 點進 `failover` 容器 → 左邊 **Settings** → **Shared access tokens**。
2. 欄位照下面填：
   - Signing method：**Account key**；Signing key：**Key 1**
   - Stored access policy：**None**
   - **Permissions：勾 Read、Add、Create、Write、Delete、List（六個）**，其他不勾
   - Start and expiry date/time：**Start 設成現在往前 1 天**（避免電腦與 Azure 時鐘差幾分鐘就被拒絕）；**Expiry 設成 1 年後**（例如今天 2026-12-11 → 2027-12-10）
   - Allowed IP addresses：留空
   - Allowed protocols：**HTTPS only**
3. 按 **Generate SAS token and URL**。畫面下面出現 **Blob SAS token**（一長串，開頭是 `sp=`）與 Blob SAS URL。**只複製「Blob SAS token」那一欄**（不要 URL；貼了整條 URL 腳本也會自己切掉 `?` 前面，但不要多此一舉）。
4. 在桌機開 `.env.local`（用 Parsec／Tailscale 連回桌機），在 PowerShell 輸入：
   ```powershell
   notepad "$env:USERPROFILE\Desktop\kbs0830_web-master\.env.local"
   ```
   在檔案最後加三行（變數名稱固定，等號後面自己填，**不要加引號、不要有空白**）：
   ```
   AZURE_FAILOVER_ACCOUNT=（儲存體帳戶名稱）
   AZURE_FAILOVER_CONTAINER=failover
   AZURE_FAILOVER_WRITE_SAS=（剛複製的 Blob SAS token）
   ```
   存檔。**這三個變數只有 `scripts/failover/publish-azure.mjs` 會讀**，`.env.local` 不進 git。
5. 想確認變數名稱有沒有放對（只印名稱、不印值）：
   ```powershell
   Select-String -Path "$env:USERPROFILE\Desktop\kbs0830_web-master\.env.local" -Pattern '^AZURE_FAILOVER_\w+=' | ForEach-Object { ($_.Line -split '=')[0] }
   ```
6. 在手機行事曆加提醒：**2027-11-10**（寫入 SAS 到期前 1 個月；實際日期依你選的到期日）。

## 步驟 6：產生「唯讀」SAS token
1. 同一頁（`failover` 容器 → Shared access tokens），**Permissions 只勾 Read**，其他欄位同步驟 5（Start 現在往前 1 天、Expiry 1 年後、HTTPS only、Account key／Key 1）。**Generate** → 複製 **Blob SAS token**。
2. 同一個 `.env.local` 再加一行（選填，但建議：發佈腳本會用它讀一次容器，確認 Worker 那組沒壞、快到期會警告）：
   ```
   AZURE_FAILOVER_READ_SAS=（唯讀的 Blob SAS token）
   ```
3. 這組之後也要放進 **Cloudflare Worker**（等我部署好 Worker 才做，見步驟 8）。**在那之前把它留在 `.env.local` 就好**，不要貼到任何地方。
4. 行事曆再加一個提醒：唯讀 SAS 到期前 1 個月。

## 步驟 7：回報給我（不含任何 SAS）
- 儲存體帳戶名稱（不是機密）與區域（Japan East？還是別的）。
- Subscriptions 頁的剩餘額度與到期日（解開文件裡的 (?)）。
- 預算 `alert-small`（$2）、`alert-hard`（$10）已建立（或「Cost Management 還不能用，明天補」）。
- 一句：**「放好了」**（寫入 SAS 與唯讀 SAS 都已放進 `.env.local`）。

## 步驟 8：（我部署 Worker 之後，你再做）把唯讀 SAS 放進 Cloudflare Worker
我會先把 `wrangler.toml` 的 `AZURE_ACCOUNT` 改成你的帳戶名稱、部署 Worker（**不加路由，不接管流量**）。然後你做其中一種（擇一）：
- **A. dashboard**：<https://dash.cloudflare.com> → **Workers & Pages** → `kbs0830-failover` → **Settings** → **Variables and Secrets** → **Add** → Type 選 **Secret**，名稱 `AZURE_READ_SAS`，值貼唯讀 Blob SAS token → **Deploy**。
- **B. 指令**（在桌機專案資料夾；執行後會提示輸入值，貼上後按 Enter，畫面不會顯示內容）：
  ```powershell
  cd "$env:USERPROFILE\Desktop\kbs0830_web-master\scripts\failover"; npx wrangler@4 secret put AZURE_READ_SAS
  ```
然後回我「Worker 變數放好了」。之後的強制演練（`?__failover=1`，要暫時把 `FORCE_FAILOVER_ALLOWED` 改成 `"1"`、驗完改回 `"0"`）與路由，照 `docs/failover-design.md` §6 步驟 6～8。**接管流量（加路由）與真的斷線演練都等你點頭。**
- Worker 用到的名稱：vars（`wrangler.toml`，非機密）`AZURE_ACCOUNT`、`AZURE_CONTAINER`；secret `AZURE_READ_SAS`。**寫入用 SAS 絕對不要放在 Worker 上。**

## 出錯對照
| 畫面／訊息 | 原因／做法 |
|---|---|
| 建帳戶時「The storage account name is already taken」 | 名稱要全 Azure 唯一：換一組隨機碼 |
| 名稱欄打不進去／紅字 | 只能小寫字母與數字、3～24 字，不能有減號或大寫 |
| Region 下拉沒有 Japan East，或建立時出現 policy／「RequestDisallowedByAzure」 | 學生訂用帳戶限制區域 (?)：選清單裡離台灣最近的（例如 East Asia），回報區域名稱 |
| 「The subscription is not registered to use namespace 'Microsoft.Storage'」 | Subscriptions → 你的訂用帳戶 → **Resource providers** → 搜尋 `Microsoft.Storage` → **Register**，等 1 分鐘再建 |
| 容器頁沒有 Shared access tokens，或產生時說不能用帳戶金鑰 | 儲存體帳戶 → **Settings → Configuration** → **Allow storage account key access** 改 **Enabled** → Save |
| 發佈腳本印 `skipped：.env.local 缺 …`（exit 3） | 照訊息列的變數名稱補到 `.env.local`；名稱要完全一樣 |
| 發佈腳本停止，訊息說「已在 … 到期」或「權限少了 …」或「範圍不是整個容器」（exit 4） | 重新到容器的 Shared access tokens 產生（權限六個勾齊、要在**容器**頁而不是單一檔案頁）；替換 `.env.local` 那一行 |
| `403 AuthenticationFailed` | SAS 貼錯（少一段、多了空白或引號）、已過期，或 Start 時間在未來（時鐘差）：重新產生，Start 設成昨天 |
| `403 AuthorizationPermissionMismatch` | SAS 權限不夠（寫入用漏了 Write／Delete／List 其中之一）：重新產生並勾齊 |
| `403 AuthorizationFailure`（"not authorized to perform this operation"） | 儲存體帳戶 → **Security + networking → Networking** 被設成只允許特定網路：改回 **Enabled from all networks** |
| `404 ContainerNotFound` | `AZURE_FAILOVER_CONTAINER` 打錯（要完全等於 `failover`）或帳戶名稱打錯 |
| 發佈後印「唯讀 SAS 讀 … 失敗」 | `AZURE_FAILOVER_READ_SAS` 貼錯或已過期；Cloudflare 上那組多半也一樣，重新產生唯讀 SAS 兩邊都換 |
| 備援頁顯示「backup unavailable」（HTTP 502） | Worker 上的唯讀 SAS 過期或貼錯：重新產生，更新 Worker secret（步驟 8） |
| `alert-small` 響了（> $1） | 先別慌：多半是上傳太頻繁；告訴我，我把發佈間隔拉長；真的異常（> $2）→ 儲存體帳戶 → **Security + networking → Access keys** → Key 1 旁 **Rotate key**（所有 SAS 立即失效，網站完全不受影響），再回報我 |
| 懷疑 SAS 外洩 | 同上：**Rotate key**（Key 1）→ 兩組 SAS 全部作廢 → 重做步驟 5、6 |
| 學生額度到期／訂用帳戶被停用 | 容器資料可能一起被停用／刪除 (?)：到期前 1 個月升級 Pay-As-You-Go，或告訴我換地方放備份 |

## 不要了／想清乾淨
入口網站 → **Resource groups** → `kbs0830-failover-rg` → **Delete resource group**（輸入名稱確認）→ 儲存體帳戶、容器、所有 SAS 一起消失、不再計費。網站不受影響（備援只是額外一層）。

## 之後我會做的（不需要你動手）
`node scripts/failover/publish-azure.mjs --slot <build> --dry-run`（不連 Azure，先看大小；12/11 實測 1,741 檔、139.8 MB）→ 你步驟 7 回報後 → 正式發佈第一次 → 部署 Worker（不加路由）→ 步驟 8 → 強制演練。
發佈指令：`node scripts/failover/publish-azure.mjs --slot <build 目錄> [--min-interval-hours 6]`；本機模擬（假原站＋假 Azure，不連網路）：`node scripts/failover/simulate.mjs <bundle 資料夾>`。
