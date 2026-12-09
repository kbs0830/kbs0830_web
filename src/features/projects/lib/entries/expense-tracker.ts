// 作品「expense-tracker」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Project } from "../projects.ts";

export default {
  slug: "expense-tracker",
  thumb: "/image/projects/icons/expense-tracker.jpg",
  icon: "🧾",
  title: "Personal Finance Tracker",
  titleJa: "家計簿アプリ",
  titleZh: "個人記帳分析系統",
  description:
    "Desktop expense tracker built with PyQt5, storing records in CSV files. Budget monitoring with 3-level alerts, live pie chart by category. Group project for the Programming III course.",
  descriptionZh:
    "PyQt5 桌機記帳應用，資料存在 CSV 檔。支援預算監控（三段警示）、類別圓餅圖即時更新。程式設計（三）小組期末專題。",
  tags: ["Python", "PyQt5", "CSV", "Matplotlib", "資料視覺化"],
  github: "", // 2026-11-29：school 是私有 repo，訪客點了是 404，連結拿掉（使用者選 A）
  highlight: "Desktop GUI with live pie chart and 3-level budget alerts",
  highlightZh: "桌機 GUI ＋ 即時圓餅圖，預算超支三段警示",
  status: "課程專題",
  period: { zh: "2026/01", en: "January 2026" }, // kbs-site 技能作品集那段：程式設計三小組專題（2026/01）
  image: "/image/projects/cover/expense-tracker.webp",
  detail: {
    caseStudy: {
      "problem": "大學生的收入多半是每月固定的生活費，但聚餐、娛樂、通勤這類瑣碎開銷很容易讓人月底透支。目標是做一個不用註冊、沒有廣告、打開就能記的桌面記帳程式。",
      "role": "「程式設計（三）」小組期末專題，與組員共同完成。",
      "decisions": [
        {
          "what": "資料存在 CSV 檔，不裝資料庫",
          "why": "第一次執行自動建立檔案，使用者不用另外安裝或設定任何東西。"
        },
        {
          "what": "預算三段式警示",
          "why": "依花費佔預算的比例顯示「狀況良好／即將超支／已超支」，文字顏色跟著變，一眼看得出狀態。"
        },
        {
          "what": "讀檔放在背景執行緒（QThread）",
          "why": "表格跟圓餅圖等資料讀完才一起更新，讀取期間畫面不會卡住。"
        }
      ],
      "tradeoffs": [
        "CSV 沒有交易跟並行寫入保護，適合單人、單機使用；刪除一筆是把整個檔案重寫一次",
        "預算欄寫的是「本月預算」，但總花費是 CSV 裡全部紀錄的加總、沒有依月份篩選，跨月使用要手動清檔（2026-11 回頭看程式時發現，還沒改）",
        "類別固定四種（飲食、交通、娛樂、其他），不能自訂"
      ],
      "results": [
        "新增／刪除消費記錄、設定每月預算、類別圓餅圖即時更新的桌面應用（PyQt5）",
        "日期自動填當天、金額只接受整數，刪除前會再問一次"
      ]
    },
    intro:
      "專為大學生設計的桌面端記帳應用：大多數大學生經濟來源依賴每月固定生活費，卻常因聚餐、娛樂課金、通勤等瑣碎開銷導致月底透支。本系統用 PyQt5 圖形介面搭配 CSV 檔案儲存與 Matplotlib 視覺化，提供無廣告、輕量化、啟動快速的記帳方案。「程式設計(三)」小組期末專題。",
    sections: [
      {
        heading: "核心理念",
        headingEn: "Design Principles",
        body: [
          "簡潔優先：去除複雜功能，專注核心記帳需求",
          "輕量快速：CSV 檔案儲存，不用裝資料庫，第一次執行自動建立檔案",
          "預算監控：三段式警示（狀況良好／即將超支／已超支），文字顏色跟著變",
        ],
      },
      {
        heading: "功能特色",
        headingEn: "Features",
        body: [
          "記帳管理：新增／刪除消費記錄（日期、項目、類別、金額），表格化顯示",
          "預算設定：設定本月預算上限，即時顯示總花費／預算",
          "資料視覺化：圓餅圖即時顯示類別分布，沒有資料時也能正常顯示",
          "不卡畫面：讀取資料放在背景執行緒（QThread），表格跟圖表讀完才一起更新",
        ],
      },
      {
        heading: "程式結構",
        headingEn: "Code structure",
        body: [
          "main.py（約 210 行）：PyQt5 主視窗，上面是預算列、中間是輸入列跟表格、旁邊是圓餅圖",
          "data_manager.py：ExpenseManager 用單例模式（__new__ 只建一次），整個程式共用同一個資料管理物件；紀錄存 expenses.csv（日期、項目、類別、金額），預算另存 budget.txt",
          "chart_utils.py：把 Matplotlib 的 Figure 包成 PyQt5 元件（FigureCanvasQTAgg）嵌進視窗，圓餅圖顯示百分比，中文字型設成微軟正黑體避免亂碼",
          "預算警示的門檻：花費超過預算 → 紅字「已超支」；超過 80% → 橘字「即將超支」；其餘綠字「狀況良好」；沒設預算就只顯示總花費",
          "背景讀檔的 QThread 讀完用 signal 把資料交回主執行緒更新畫面；上一次還沒讀完就不會再開一條",
        ],
      },
    ],
    context: "「程式設計(三)」小組期末專題，與組員共同完成。截圖為示範資料。",
    architectureDiagram: `flowchart TD
  UI["PyQt5 主視窗"] -->|"新增／刪除紀錄"| DM["data_manager.py"]
  DM --> DB[("CSV 檔<br/>expenses.csv／budget.txt")]
  DB --> DM
  DM --> CU["chart_utils.py<br/>圓餅圖"]
  CU --> UI
  DM -->|"比對月度預算"| BW["三段式警示<br/>良好／接近／超支"]
  BW --> UI`,
  },
} satisfies Project;
