# A2 備援站（S3 版）：開 AWS 帳號要做的事

2026-12-10｜給站長在**手機上**照著做。備份放在 AWS S3 一個**私有** bucket，Cloudflare Worker 用唯讀金鑰讀它；桌機掛掉時訪客看到靜態備份頁。
設計與取捨見 `docs/failover-design.md`（Worker 邏輯不變，備份來源從 Pages 換成 S3）。

> **你只做到「帳號、bucket、兩把受限金鑰、預算告警」。** 其他（上傳、Worker 設定）由我做。
> **金鑰一律不要貼到聊天**：只告訴我「放好了」。Root 帳號的密碼、MFA 碼、金鑰都不要給任何人。
> 這份文件的所有步驟都不會讓網站停機；任何一步出錯都可以直接放棄，網站完全不受影響。

## 費用（查證日 2026-12-09～10）

| 項目 | 估算 | 依據 |
|---|---|---|
| S3 儲存 | 約 140 MB（壓縮後 137.6 MB，1,741 個檔，12/10 的實測 dry-run）→ **< $0.01／月** | 價格約 $0.025／GB·月 (?，官方價目頁抓不到表，數字小到不影響) |
| 上傳請求（PUT） | 每次發佈約 1,200 個 HTML 要重傳（每次 build 的 HTML 都不同，其他檔跳過）。**每天 1 次 ≈ $0.2／月；每 6 小時 1 次 ≈ $0.7～0.9／月** | PUT 約 $0.005／千次 (?) |
| 讀取（只有桌機掛掉時才有） | 一小時停機約 $0.05；整天停機約 $1～2 | GET 約 $0.0004／千次 (?)；流量落在「每月 100 GB 免費」內（官方 EC2 價目頁寫的是跨服務合計 100 GB） |
| **合計** | **約 $0.2～1／月** | 用 $100 額度花不完（超過 8 年）；實際限制是額度到期日（官方頁寫法不一，12 個月較可能 (?)，以 console 為準） |

出處（12/09 讀取）：[Free Tier 計畫說明](https://docs.aws.amazon.com/awsaccountbilling/latest/aboutv2/free-tier-plans.html)、[EC2 on-demand 價目頁](https://aws.amazon.com/ec2/pricing/on-demand/)。
**Free plan 6 個月到期帳號自動關閉**（資料保留 90 天，期間內升級 Paid plan 才救得回來）→ 長期用請在第 5 個月前升級（步驟 2 會設提醒）。
GitHub 學生包現在列的是 Azure $100，**沒有 AWS**；你的 $100 很可能是 AWS 新帳號一次性的註冊額度，不是學生專屬 (?)。

---

## 步驟 1：建 AWS 帳號
1. 手機瀏覽器開 `aws.amazon.com` → **Create an AWS Account**。
2. Root 電子郵件：用一個專門給 AWS 的信箱；帳戶名稱 `kbs0830`。
3. 付款方式綁信用卡（必須有；綁了不等於扣款）。
4. 計畫選 **Free plan**。電話驗證後選 **Basic support（免費）**。
- 出錯：卡被拒 → 換一張、或確認銀行有開網路刷卡；卡在驗證 → 把畫面截圖給我。

## 步驟 2：付款保護（開戶後 10 分鐘內）
1. 右上帳戶名 → **Security credentials** → **Multi-factor authentication (MFA)** → **Assign MFA device** → **Authenticator app**（或 passkey）→ 完成。**Root 一定要開 MFA。**
2. 右上帳戶名 → **Billing and Cost Management** → **Billing preferences** → 勾 **Receive Free Tier usage alerts**（填收信信箱）、**Receive AWS Billing alerts** → Save。
3. 記下 **Credits** 頁的「**額度金額**」與「**到期日**」（待會回報）。
4. 手機行事曆加兩個提醒：**開戶後第 5 個月**（Free plan 到期前升級 Paid plan）、**額度到期日前 1 個月**。

## 步驟 3：預算告警
1. **Billing and Cost Management** → **Budgets** → **Create budget** → **Customize (advanced)** → **Cost budget** → Next。
2. 名稱 `alert-small`、Monthly、**金額 `$2`**。
3. 找到 **Include costs related to** 的 **Credits**，**把它取消勾選**（讓預算看「折抵前」的實際用量，才抓得到異常；預設值我不確定，所以請你確認這個勾選）。
4. 加三個警報（都選 Email，填你的信箱）：**Actual > 50%**、**Actual > 100%**、**Forecasted > 100%** → Create。
5. 再建第二個預算 `alert-hard`、金額 **`$10`**，只設 **Actual > 100%**（這個響了就是出事了）。
6. 每個帳號前 2 個預算免費 (?)，剛好兩個。

## 步驟 4：建 S3 bucket
1. 搜尋框輸入 **S3** → 右上區域選 **Asia Pacific (Tokyo) ap-northeast-1**（請確認右上顯示的是 Tokyo）。
2. **Create bucket**。**Bucket name**：`kbs0830-failover-` 後面接 6 個隨機小寫字母或數字（例如 `kbs0830-failover-x7k2q9`；名稱全球唯一，只能小寫、數字、減號，**不要有點**）。
3. **Object Ownership**：維持預設 **ACLs disabled**。
4. **Block Public Access**：**四個勾全部維持勾選**（Block *all* public access）。**這個 bucket 永遠不開放公開**，只有帶金鑰的 Worker 讀得到。
5. **Bucket Versioning**：Disable（預設）。**Default encryption**：維持預設 SSE-S3。
6. **Create bucket**。記下完整的 bucket 名稱。
- 出錯：「Bucket name already exists」→ 換一組隨機碼。

## 步驟 5：建兩個 IAM 使用者（一個只能寫、一個只能讀）
> 為什麼兩個：放在 Cloudflare Worker 上的金鑰**只能讀**，萬一外洩也改不了備份；能寫的金鑰只放在桌機 `.env.local`。
> 下面 `BUCKET` 都換成你的實際 bucket 名稱。

**5-A 寫入用：`failover-deployer`**
1. 搜尋 **IAM** → **Users** → **Create user** → 名稱 `failover-deployer`。**不要**勾 Provide user access to the AWS Management Console。Next → **Next**（不選任何現成政策）→ **Create user**。
2. 點進這個使用者 → **Permissions** → **Add permissions** → **Create inline policy** → 切 **JSON** → 整段取代成下面這段（把兩處 `BUCKET` 換掉）→ Next → 名稱 `failover-deployer-policy` → **Create policy**。
```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "List", "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::BUCKET" },
    { "Sid": "Objects", "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"], "Resource": "arn:aws:s3:::BUCKET/*" }
  ]
}
```
3. **Security credentials** 分頁 → **Create access key** → 用途選 **Command Line Interface (CLI)** → 勾確認 → Next → **Create access key**。畫面會顯示 Access key 與 Secret access key，**只顯示一次**，**不要截圖、不要貼到聊天**。
4. 在桌機 `%USERPROFILE%\Desktop\kbs0830_web-master\.env.local` 加四行（變數名稱固定，等號後面自己填；在手機上要改桌機檔案的話，用 Parsec／Tailscale 連回桌機）：
```
AWS_FAILOVER_ACCESS_KEY_ID=（Access key）
AWS_FAILOVER_SECRET_ACCESS_KEY=（Secret access key）
AWS_FAILOVER_BUCKET=（bucket 名稱）
AWS_FAILOVER_REGION=ap-northeast-1
```
5. 存檔後回我「寫入金鑰放好了」。**這四個變數只有 `scripts/failover/publish-s3.mjs` 會讀**，不會進 git。

**5-B 唯讀用：`failover-reader`**
1. 同樣 **Create user** → 名稱 `failover-reader`（不開 console）→ 建立。
2. **Add permissions** → **Create inline policy** → **JSON** →（`BUCKET` 換掉）→ 名稱 `failover-reader-policy`：
```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Sid": "List", "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::BUCKET" },
    { "Sid": "Read", "Effect": "Allow", "Action": "s3:GetObject", "Resource": "arn:aws:s3:::BUCKET/*" }
  ]
}
```
（`ListBucket` 是為了讓「物件不存在」回 404 而不是 403；沒有它也能運作，只是除錯時比較難看。）
3. **Create access key**（CLI 用途）。這組金鑰**不放 `.env.local`**，之後放進 **Cloudflare Worker 的 Secrets**（步驟 7）。先把兩個值存在手機密碼管理員，用完就刪。

## 步驟 6：回報給我（不含任何金鑰）
- Bucket 名稱（這個不是機密）與區域確認是 `ap-northeast-1`。
- Credits 頁的**額度金額**與**到期日**（解開文件裡的 (?)）。
- 兩個預算 `alert-small`（$2）、`alert-hard`（$10）已建立。
- 「寫入金鑰放好了」。
- 步驟 5-B 的唯讀金鑰先**不用回報**，留到步驟 7。

## 步驟 7：（我做完上傳之後，你再做）把唯讀金鑰放進 Cloudflare Worker
1. 手機開 `dash.cloudflare.com` → **Workers & Pages** → 點 `kbs0830-failover`（Worker，我部署完才會有）→ **Settings** → **Variables and Secrets** → **Add**。
2. Type 選 **Secret**，名稱 `S3_READ_KEY_ID`，值貼唯讀 Access key → Deploy。再加一個 `S3_READ_SECRET`，值貼唯讀 Secret access key → Deploy。
3. 再加兩個 **Text** 變數（不是機密）：`S3_BUCKET`＝bucket 名稱、`S3_REGION`＝`ap-northeast-1`。
4. 完成回我「Worker 變數放好了」。之後的強制演練與路由，照 `docs/failover-design.md` §6 步驟 6～8（Worker 路由仍由你手動加、Failure mode 選 Fail open）。
- Cloudflare token：12/07 文件步驟 2 的 token **不再需要 Pages 權限**，只要 `Workers Scripts → Edit`（我用來部署 Worker）。

## 出錯對照
| 畫面 | 原因／做法 |
|---|---|
| 預算沒收到信 | 檢查垃圾信；Budgets 頁確認警報的 Email 欄 |
| 預算 `alert-small` 響了（> $1） | 先別慌：多半是上傳太頻繁；告訴我，我把發佈間隔拉長；真的異常（> $2）就到 IAM 把 `failover-deployer` 的金鑰 **Deactivate**（Security credentials → Make inactive），網站完全不受影響 |
| 我的備份頁打不開（403） | 多半是唯讀金鑰或 bucket 名稱貼錯；到 Worker Variables 檢查，不用重建任何東西 |
| 帳號被關（Free plan 到期） | 90 天內登入 → 升級 Paid plan 即可還原資料 |

## 之後我會做的（不需要你動手）
`node scripts/failover/publish-s3.mjs --slot <build> --dry-run`（不連 AWS，先看大小）→ 你步驟 6 回報後 → 正式發佈第一次 → 部署 Worker（不加路由）→ 步驟 7 → 強制演練（`?__failover=1`）。**接管流量（加路由）與真的斷線演練都等你點頭。**
