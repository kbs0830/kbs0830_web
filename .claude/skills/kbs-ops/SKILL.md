---
name: kbs-ops
description: kbs0830_web 部署與維運：Cloudflare Tunnel 架構、www 導向、桌機排程服務（kbs0830_NextJS／Cloudflared／Runner／Watchdog）、CI/CD 雙槽部署與退回、Renovate、Watchdog 監控與 Email 通知、提醒信、週報、Search Console、備份與還原演練、Log、維修模式、手動啟動、區網 DNS。碰 scripts/*.ps1、.github/workflows、deploy、server.js、排程工作、Cloudflare 設定，或網站掛掉／部署失敗／部署卡住（deploy.log）／收到告警信時先讀。
---

# kbs-ops：部署與維運

**怎麼讀**：先看目錄，只讀這次工作有關的 `parts/NN.md`；檔案大小以 `ls -l` 為準。
通用：網站掛掉／部署失敗／收到告警信 → 先讀 `parts/03.md`（CI/CD、雙槽、退回）跟 `parts/05.md`（Watchdog 告警 key 對照）。
**桌機限定地雷**（port 3100 留給 CI、不要手動裝套件、維修旗標檔不要手動建、重啟只用 `Stop-`／`Start-ScheduledTask kbs0830_NextJS`、沒有管理員權限）在 CLAUDE.md，這裡不重抄。
新的維運功能寫進對應的 parts，並寫成部落格、附 slug。

## 目錄

| 想做什麼 | 讀 | 內容 |
|---|---|---|
| 了解整體：Tunnel、www 導向、對外架構 | `parts/01.md` | 部署架構 |
| 排程服務（kbs0830_NextJS／Cloudflared／Runner／Watchdog）、開機自動啟動 | `parts/02.md` | 桌機服務 |
| 部署流程、雙槽零停機、退回、GitHub Actions、前門 | `parts/03.md` | CI/CD |
| Renovate、依賴更新 | `parts/04.md` | 依賴更新 |
| Watchdog 監控、告警信、提醒信、週報、直播看門狗 | `parts/05.md` | 健康監控 |
| 備份、還原演練 | `parts/06.md` | 自動備份 |
| 各種 log 在哪、怎麼看 | `parts/07.md` | Log |
| 維修模式 | `parts/08.md` | `scripts/maintenance.ps1` |
| 手動啟動 | `parts/09.md` | 排程壞了時的手動做法 |
| 區網 DNS／存取問題 | `parts/10.md` | 區網存取問題 |
| 斷線備援：Azure Blob 同步、`failover-publish.log`、SAS 到期、Rotate key、預算告警、Worker、演練、退場 | `parts/11.md` | 斷線備援維運 |
