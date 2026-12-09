---
name: kbs-site
description: kbs0830_web 各頁面與區塊的設計紀錄全文：NavBar／Footer／彩蛋、Hero（3D、WebGPU、流星）、About、作品集、Contact、/blog、/changelog、/status、/colophon、/api/v1 與 /mcp、/developers、/airports、/resume、站長後台 /admin（資料庫、待辦、搜尋、報表、命令列工具），以及完整專案目錄結構。要改或新增任何頁面、區塊、元件，或找某個功能的檔案在哪時先讀。
---

# kbs-site：頁面與區塊紀錄

**怎麼讀**：先看下面的目錄，只讀這次工作有關的 `parts/NN.md`（Read 讀整檔）；檔案大小會一直變，以 `ls -l` 為準。
CLAUDE.md 搬出來的細節（深色模式架構、Tailwind v4 地雷經過、Server/Client 分工表、動畫元件對照表、pnpm、PS1 編碼、Git hooks、Hero 滑鼠互動例外）在 **`details.md`**（2026-11-25）。
**新紀錄寫進對應的 parts，不要加回 CLAUDE.md**；有意思的功能同時寫成部落格（`content/blog/*.mdx`，tags 只能從 `features/blog/lib/blog-topics.ts` 挑），並在 parts 裡寫出文章 slug。

## 目錄

| 想做什麼 | 讀 | 內容 |
|---|---|---|
| 改導覽列、頁尾、彩蛋、手機版規則 | `parts/01.md` | 0. 全站共用（NavBar／Footer／彩蛋、手機版規則） |
| 新增或改 /tools 小工具、城市天氣、水硬度地圖、國道客運、機場到市區 | `parts/02.md` | /tools 全部工具（最大一份，用 `grep -n "^### "` 找小節）；工具頁規則：結果放網址參數、`ToolNote`、進 `TOOL_PAGES`＋`sitemap.ts`＋`llms.txt` |
| 改首頁 Hero（3D、WebGPU、流星） | `parts/03.md` | 1. Hero |
| 改 About | `parts/04.md` | 2. 自己紹介 · 關於我 |
| 改作品集、作品封面 | `parts/05.md` | 3. 製作物 |
| 改 Contact | `parts/06.md` | 4. 連絡先（信箱規則見 CLAUDE.md） |
| 寫部落格、系列文、frontmatter、草稿流程 | `parts/07.md` | 5. `/blog`（含草稿→`/admin/blog` 核准） |
| 改 /changelog、/status、/colophon | `parts/08.md`、`09.md`、`10.md` | 5.5～5.7 |
| 公開 API `/api/v1`、MCP `/mcp`、/developers | `parts/11.md` | 5.8 |
| 機場時刻表 /airports、課程作品線上版 | `parts/12.md` | 5.9 |
| 隱私、Cookie、條款、無障礙、授權、AI、安全回報頁 | `parts/16.md` | 5.10（改了「收集什麼資料」要回來改） |
| 改 /resume | `parts/13.md` | 7. 履歷 |
| 站長後台 /admin（門禁、資料庫、`admin-db.js`、YouTube、工人看板、模板化、多 session 注意事項） | `parts/15.md` | 8. 後台 |
| 中英日三語（root layout、hreflang、字典、新增英文頁步驟） | `parts/17.md` | 9. 雙語版、10. 日文版 |
| 找檔案在哪、新檔案放哪 | `parts/14.md` | Project Structure（完整樹狀圖） |

> 別的 worktree 若新增了 `parts/18.md` 等新檔，合併後要回來補這張表。
