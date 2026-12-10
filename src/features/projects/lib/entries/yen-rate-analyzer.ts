// 作品「yen-rate-analyzer」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
// ── 課程專題 ─────────────────────────────────
import type { Project } from "../projects.ts";

export default {
  slug: "yen-rate-analyzer",
  thumb: "/image/projects/icons/yen-rate-analyzer.jpg",
  icon: "💴",
  title: "JPY Rate Analyzer",
  titleJa: "円相場分析システム",
  titleZh: "日圓匯率分析系統",
  description:
    "Real-time JPY rate monitor. Fetches the posted rates of 6 banks at once; if a bank can't be reached, it uses that bank's last successful rate. Yahoo Finance fills in the history. Shows 'buy now' or 'wait' based on the current rate and your budget.",
  descriptionZh:
    "即時日圓匯率監控平台。同時抓 6 家銀行的牌告匯率，某家抓不到時改用上一次成功抓到的資料；歷史走勢從 Yahoo Finance 補齊。依現在匯率和預算，直接顯示「現在買」或「再等等」。",
  tags: ["Python", "Flask", "SQLite", "BeautifulSoup4", "Pandas", "Matplotlib", "Yahoo Finance API"],
  github: "", // 2026-11-29：school 是私有 repo，訪客點了是 404，連結拿掉（使用者選 A）
  highlight: "Falls back to the last good rate when a bank fails, and says 'buy now' or 'wait'",
  highlightZh: "某家銀行抓不到時改用上次的資料，並直接給「現在買／再等等」建議",
  status: "課程專題",
  image: "/image/projects/cover/yen-rate-analyzer.webp",
  liveWidget: "jpy-rate",
  detail: {
    caseStudy: {
      "problem": "要換日幣時，得一家一家去看銀行牌價；就算看到了數字，也不知道「現在換划不划算」。這個專題把多家銀行的匯率集中起來，並直接回答該不該換。",
      "decisions": [
        {
          "what": "銀行清單寫在設定檔，6 條執行緒並行抓取",
          "why": "新增一家銀行只要改設定檔；6 家銀行的網路等待時間重疊，不用一家等完再抓下一家。"
        },
        {
          "what": "用 Repository Pattern 包住 SQLite",
          "why": "所有資料存取集中在同一層，交易管理跟一致性在這裡處理，上層不直接碰資料庫。"
        },
        {
          "what": "抓取失敗時回傳上一次成功的資料（Last Known Good）",
          "why": "某家銀行暫時抓不到時，畫面顯示最近一次的牌價，而不是一片空白。"
        },
        {
          "what": "用 Yahoo Finance 回填歷史匯率",
          "why": "銀行網頁只有當下的牌價，歷史走勢由 Yahoo Finance 補齊。"
        },
        {
          "what": "把匯率轉成購買建議",
          "why": "目標匯率＝台幣預算 ÷ 商品的日圓價格；銀行現金賣出價低於目標，就建議現在換，否則建議再等等。"
        }
      ],
      "tradeoffs": [
        "爬蟲依賴銀行網頁的結構，銀行改版時要更新對應的解析設定",
        "歷史走勢用的是 Yahoo Finance 的市場匯率（JPYTWD=X 每日收盤），6 家銀行套用同一條線，不是各銀行真正的歷史牌價；銀行之間的差距只看得到爬蟲開始記錄之後的部分",
        "快取 5 分鐘：這段時間內重新整理看到的是上一次抓的牌價，換來的是不會一直打銀行網站"
      ],
      "results": [
        "台銀、第一、華南、玉山、國泰世華、元大 6 家銀行的匯率整合在同一個介面，表格標出現在最便宜的那家",
        "Flask 介面加 REST API，附商品換算跟近 90 天趨勢圖",
        "商品換算內建 23 件常見商品＋ 10 件熱門伴手禮（例如 PS5 光碟版 66,980 日圓、一蘭拉麵 5 入 2,100 日圓）",
        "這個網站的作品頁有線上版：即時抓台銀、玉山牌價，照同一套規則給建議"
      ]
    },
    intro:
      "基於 Python 的即時日圓匯率監控與分析平台，把多家銀行的匯率整合在一起，同時抓取各家最新匯率、SQLite 落盤保存，Flask 提供介面與 REST API，並附商品換算與歷史趨勢圖。「大數據倉儲」課程期末專題。",
    sections: [
      {
        heading: "架構重點",
        headingEn: "Architecture",
        body: [
          "配置驅動爬蟲：6 家銀行（台銀、第一、華南、玉山、國泰世華、元大）定義於獨立 config，新增資料源只需改設定檔，6 條執行緒並行抓取",
          "資料持久化層：Repository Pattern 統一資料存取介面，支援交易管理與一致性保證",
          "業務服務層：整合快取減少網路請求，實作 Last Known Good（LKG）回退策略確保服務可用性",
          "歷史資料補全：整合 Yahoo Finance API 自動回填歷史匯率，支援長期趨勢分析",
        ],
      },
      {
        heading: "爬蟲細節",
        headingEn: "Crawler",
        body: [
          "每次請求前隨機等 0.2–0.5 秒並輪換 User-Agent，逾時 10 秒；抓不到不重試，直接交給 LKG 補上一筆（設定檔裡有重試次數，但爬蟲沒用到）",
          "6 家銀行的網頁結構都不一樣：哪一列是日圓、哪一欄是現金賣出，寫在設定檔的選擇器裡；玉山的頁面差最多，另外寫了一支專用解析器",
          "解析完用 pandas 一次清理：去掉逗號、空白、破折號，用正規表示式取出數字再轉型；匯率不在 0.1–0.5（1 日圓換多少台幣）之間的當成解析錯誤丟掉，最後每家銀行只留一筆",
        ],
      },
      {
        heading: "資料與快取",
        headingEn: "Data & cache",
        body: [
          "SQLite 一張 rates 表（銀行、匯率、時間），在（銀行, 時間）建索引；「每家銀行最新一筆」用視窗函式一次查出來",
          "快取 5 分鐘：期限內重新整理不會再爬一次，過期才重新抓",
          "LKG 以銀行為單位：某一家抓不到，就補上那家在資料庫裡最近一筆有效紀錄，其他家照常用即時牌價",
          "趨勢圖畫近 90 天每天的最佳（最低）與平均匯率；資料不夠時自動從 Yahoo Finance 補（遇到 429 會退避重試）",
        ],
      },
      {
        heading: "購買決策",
        headingEn: "Purchase Decision Engine",
        body: [
          "目標匯率＝台幣預算 ÷ 商品的日圓價格，跟銀行現金賣出價比較：賣出價小於等於目標就「現在就買」，否則「再等等」",
          "直接輸出可執行的建議，而不只是丟一張匯率圖表給使用者自己判斷",
          "另外可以填一個匯率加成（%），商品換算用「最佳匯率 ×（1＋加成）」算台幣價格",
        ],
      },
      {
        heading: "API",
        body: [
          "GET /api/rates — 各銀行最新匯率（JSON，附快取狀態）",
          "GET /health — 健康檢查：目前有幾筆匯率、快取多久前更新",
          "GET /export_csv — 匯出歷史匯率",
          "GET /import_top10 — 匯入熱門商品清單（也可以用 flask init-data 指令）",
        ],
      },
    ],
    context: "「大數據倉儲」課程期末專題。",
    architectureDiagram: `flowchart TD
  C["並行爬蟲<br/>crawler.py"] -->|"多家銀行"| D[("SQLite<br/>db_manager.py")]
  Y["Yahoo Finance API"] -->|"歷史資料回補"| D
  D --> S["rate_service.py<br/>快取 + LKG 回退"]
  S --> E["購買力決策引擎"]
  E -->|"現在就買 / 再等等"| U["Flask 前端<br/>app.py"]
  S --> T["trend_chart.py<br/>趨勢圖"]
  T --> U`,
  },
} satisfies Project;
