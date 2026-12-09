// 作品「school」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Route } from "next";
import type { Project } from "../projects.ts";

export default {
  slug: "school",
  thumb: "/image/projects/icons/school.jpg",
  icon: "📚",
  title: "Learning Records",
  titleJa: "学習記録",
  titleZh: "課程學習記錄",
  description:
    "Coursework spanning HTML/CSS/PHP, Python, databases, big data, AI & deep learning, and investment analysis — organised by semester.",
  descriptionZh:
    "涵蓋 HTML／CSS／PHP、Python 程式設計二三、資料庫、大數據倉儲、人工智慧與深度學習、投資決策應用等課程，依學期整理。",
  tags: ["HTML/CSS", "PHP", "Python", "SQL", "PyQt5", "Flask", "Orange", "深度學習"],
  github: "", // 2026-11-29：school 是私有 repo，訪客點了是 404，連結拿掉（使用者選 A）
  highlight: "Organised learning journey from web basics to AI applications",
  highlightZh: "從網頁基礎到 AI 應用的完整學習歷程記録",
  status: "學習記錄",
  // 2026-11-25 圖：school repo 實際的課程資料夾跟檔案數做的封面（不放學號、姓名、報告內容）
  image: "/image/projects/cover/school.webp",
  imageAlt: "課程學習記錄的封面：school repo 的課程資料夾跟檔案數",
  detail: {
    intro:
      "大學課程的作業、考試練習跟期末報告，依課程分資料夾整理。比較完整的已經獨立成上面的課程專題（日圓匯率、記帳系統、空氣品質分類、SQL 分析、顧客流失預處理、均線回測），這裡是其餘的練習。",
    sections: [
      {
        heading: "網頁設計（HTML／CSS／PHP）",
        headingEn: "Web basics",
        body: [
          "每週練習：表單、表格、CSS 版面",
          "期末作品：虛構餐廳「卡皮巴拉餐飲中心」的響應式網頁，用 media query 切手機／平板／桌機三種欄寬",
          "考試練習：前端 fetch 搭配 PHP（PDO）做資料的新增、查詢、修改、刪除",
          "主題練習：麵包店購物網站（PHP＋MySQL，5 張表：會員、商品、最新消息、訂單、訂單明細）——註冊時密碼用 bcrypt 雜湊，購物車放在 session，結帳時先寫一筆訂單、再逐項寫訂單明細，SQL 都用 prepared statement",
        ],
        images: [
          { src: "/image/projects/school-capybara.jpg", alt: "卡皮巴拉餐飲中心網頁在桌機、平板、手機三種寬度的樣子：三欄、兩欄、一欄", caption: "期末作品在 1280／768／390px 下的版面（2026-11-25 用瀏覽器實際打開截的）", width: 1600, height: 1000 },
        ],
      },
      {
        heading: "程式設計（二）",
        headingEn: "Programming II",
        body: [
          "每週作業：身分證字號檢查碼驗證等基礎練習",
          "期末考複習：函式、類別與多型（付款方式、購物車）、NumPy 陣列運算",
        ],
      },
      {
        heading: "程式設計（三）",
        headingEn: "Programming III",
        body: [
          "期中考六題都是物件導向：類別與繼承（餐廳 → 冰淇淋店、使用者 → 管理員），以及抽象工廠（燃油車／電動車工廠各自產出轎車跟卡車）、裝飾者、模板方法三種設計模式",
          "課堂練習：PyQt5 入門——建立視窗、事件迴圈、QVBoxLayout 版面、按鈕 clicked 訊號接到關閉視窗",
          "期末小組專題：個人記帳分析系統（PyQt5＋CSV＋Matplotlib）",
        ],
        links: [{ href: "/projects/expense-tracker" as Route, label: "看個人記帳分析系統作品頁 →" }],
      },
      {
        heading: "資料庫",
        headingEn: "Databases",
        body: [
          "在 17 張表的範例公司資料庫上寫了 30 多支商業分析查詢（年度／季度業績、加班費、全勤名單、產品毛利…），每支查詢一個 .sql 檔，檔名就是題目",
          "另外整理了 SQL 函式速查表、期末題庫速查、模擬考跟考前複習筆記",
        ],
        links: [{ href: "/projects/sql-analysis" as Route, label: "看資料庫 SQL 分析作品頁 →" }],
      },
      {
        heading: "資料分析",
        headingEn: "Data analysis",
        body: [
          "大數據倉儲期中：九題程式題，pandas 讀 CSV、JSON 跟 SQLite 資料庫，matplotlib 畫圖——例如 2017 年 1 月台北每日最高氣溫折線圖、太陽能量測資料的取樣間隔分布、五款熱門電玩的銷售佔比圓餅圖；主程式用 ThreadPoolExecutor 一次跑完九題",
          "大數據倉儲期末：日圓匯率分析系統（6 家銀行並行爬蟲＋購買建議）",
          "Orange 期中：行動通信各業者每月通話分鐘數與用戶數的分布",
          "Orange 期末：五種分類模型預測空氣品質等級",
          "投資決策：用 ffn 計算台積電日報酬率、多執行緒讀取股價檔；後來把均線策略寫成完整的回測程式",
        ],
        links: [
          { href: "/projects/yen-rate-analyzer" as Route, label: "日圓匯率分析系統 →" },
          { href: "/projects/aqi-classification" as Route, label: "空氣品質等級分類 →" },
          { href: "/projects/ma-backtest" as Route, label: "均線交叉回測 →" },
        ],
      },
      {
        heading: "人工智慧與深度學習應用",
        headingEn: "AI & deep learning",
        body: [
          "期末專題做的是 FoodLens Advisor：瀏覽器端 YOLOv8 辨識食物、影像不離裝置，只把文字標籤交給 Gemini 做營養分析",
        ],
        // 動態路由的字串 typedRoutes 要明確轉型（slug 拼錯的話 e2e/sitemap 會抓到 404）
        links: [{ href: "/projects/foodlens-advisor" as Route, label: "看 FoodLens Advisor 作品頁 →" }],
      },
    ],
    context: "私有倉庫，報告裡的學號、姓名等個人資料不公開。",
  },
} satisfies Project;
