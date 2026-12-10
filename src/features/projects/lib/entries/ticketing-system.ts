// 作品「ticketing-system」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Project } from "../projects.ts";

export default {
  slug: "ticketing-system",
  thumb: "/image/projects/icons/ticketing-system.jpg",
  icon: "🎫",
  title: "Event Registration System",
  titleJa: "イベント受付システム",
  titleZh: "活動報名系統",
  description:
    "Event registration system for a cultural event organizer. Handles registration, bank-transfer payment confirmed over LINE or email, Google Sheets storage, and an email retry queue.",
  descriptionZh:
    "文化活動線上報名系統。匯款付款、參加者用 LINE／Email 回報帳號後五碼對帳，Google Sheets 資料儲存、Email 重試機制，部署至 Render。",
  tags: ["Python", "Flask", "JavaScript", "Google Sheets API", "SMTP", "Gunicorn"],
  github: "",
  sourceNote: "程式碼未公開（已停止維護）",
  sourceNoteEn: "Source not public (no longer maintained)",
  highlight: "Full registration flow: form → payment → email notification",
  highlightZh: "完整報名流程：填表 → 付款確認 → Email 通知",
  status: "完成",
  period: { zh: "2025", en: "2025" }, // about.ts 時間軸：2025 完成
  // 2026-11-25 圖：本機跑 frontend 截的真實報名表單；/api/bootstrap 用設定預設值假資料，客戶品牌、活動名稱、銀行帳號換成範例文字
  image: "/image/projects/cover/ticketing-system.webp",
  isPersonal: true,
  detail: {
    caseStudy: {
      "problem": "為一場鐵道旅遊型的文化活動做線上報名售票。需求包括：依車廂分配有限名額、一次可以替 1–10 人報名、不同票種跟加購項目、參加者必須讀完活動規範才能勾選同意、報名後三天內匯款，主辦方對帳後通知參加者。",
      "decisions": [
        {
          "what": "資料寫進 Google Sheets，不另外架資料庫",
          "why": "主辦單位直接在試算表裡看名單、對帳，系統不用另外做管理後台；部署在 Render 免費方案也不用維護資料庫。"
        },
        {
          "what": "報名序號＝日期＋流水號，產生序號跟寫入都加鎖，寫入前依序號去重",
          "why": "使用者重按送出或網路重送時，名單裡不會出現兩筆一樣的報名。"
        },
        {
          "what": "每一列都記下資料表結構的版本",
          "why": "欄位改版後，系統啟動時會偵測到版本不一致並嘗試自動修正，舊資料不會錯位。"
        },
        {
          "what": "錯誤分層編碼，寄信失敗進重試佇列",
          "why": "E_VALIDATION、E_SHEET_UNAVAILABLE、E_SHEET_WRITE、E_SMTP_SEND 一看就知道問題出在哪一層；付款信寄不出去時可以用 API 重送，不會默默遺失。"
        },
        {
          "what": "Google Sheets 連不上時切換成暫時模式",
          "why": "報名頁不會整個掛掉，參加者仍然可以先填寫資料。"
        }
      ],
      "tradeoffs": [
        "名額檢查跟寫入靠同一個程序裡的鎖保護；目前 Render 只跑一個 gunicorn worker 所以成立，要擴充成多個 worker，就得改成有交易保證的資料庫",
        "每次寫入前會先讀整張表做去重，名單越長，每次寫入前讀表的成本越高"
      ],
      "results": [
        // 2026-11-30 使用者提供（作品量化成果待辦）：真實報名約 20～30 筆；機器人灌單後「加了驗證／限制擋掉」是使用者選的答案 A，
        // 原始碼（Yartix-main 全部 16 個 commit）裡沒找到對應的防機器人程式，只照使用者的說法寫、不加細節；問過使用者，確認「保留」，不用再問
        "上線期間處理了約 20～30 筆真實報名；也遇過機器人大量送出假報名，之後加了驗證與限制擋掉",
        "完整流程上線：填表 → 系統計算金額並寄付款信 → 參加者用 LINE 或 Email 回報帳號後五碼 → 主辦對帳",
        "手機上多人報名改成下拉選單切換參加者，一次只顯示一位、每位分三個步驟",
        "部署在 Render 免費方案（gunicorn），前後端分離"
      ]
    },
    intro:
      "為文化活動主辦單位製作的線上報名售票系統，前後端分離架構：後端 Flask API 處理報名、付款與通知邏輯，前端純 HTML/CSS/JS 頁面，部署在 Render（gunicorn 啟動）。",
    sections: [
      {
        heading: "架構",
        headingEn: "Architecture",
        body: [
          "後端（backend/）：Flask API 入口 app.py，拆分 config／registration_service／sheet_service／email_service／models／errors／logging_utils／startup_guard 等模組",
          "前端（frontend/）：templates + static 靜態資源，與後端完全分離",
          "資料儲存：Google Sheets API 即時寫入，非傳統資料庫",
          "部署：Render 免費方案，WSGI 入口 backend.app:app，並保留根目錄 app.py shim 相容舊版 gunicorn 啟動指令",
        ],
      },
      {
        heading: "技術亮點",
        headingEn: "Highlights",
        body: [
          "雙軌付款確認：LINE 私訊或 Email 回覆皆可，並附「帳號後五碼」加速對帳",
          "Email 發送失敗有獨立重試佇列（/api/retry-email-queue），不會靜默丟信",
          "明確的錯誤碼系統：E_VALIDATION、E_SHEET_UNAVAILABLE、E_SHEET_WRITE、E_SMTP_SEND 等，方便追蹤問題發生在哪一層",
          "響應式前端設計，行動裝置參加者選擇器改為下拉式選單操作",
        ],
      },
      {
        heading: "API",
        body: [
          "GET /api/bootstrap — 載入活動設定與剩餘名額",
          "POST /api/register — 送出報名",
          "POST /api/retry-email-queue — 重送失敗付款信",
        ],
      },
    ],
    architectureDiagram: `flowchart TD
  U["訪客"] -->|"填寫報名表單"| F["前端<br/>frontend/ 靜態頁面"]
  F -->|"POST /api/register"| B["Flask API<br/>backend/app.py"]
  B --> R["registration_service"]
  R --> S["sheet_service"]
  S --> G[("Google Sheets")]
  R --> E["email_service"]
  E -->|"付款確認信"| U
  E -.失敗重試.-> Q["/api/retry-email-queue"]`,
  },
} satisfies Project;
