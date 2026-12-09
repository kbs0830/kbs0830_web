// 作品「ma-backtest」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Project } from "../projects.ts";

export default {
  slug: "ma-backtest",
  thumb: "/image/projects/icons/ma-backtest.jpg",
  icon: "📈",
  title: "Moving-Average Backtest",
  titleJa: "移動平均バックテスト",
  titleZh: "均線交叉回測",
  description:
    "Backtest engine for Taiwan stocks: yfinance daily prices, MA10 / MA60 crossover signals, fees and securities tax per trade, with several stocks backtested in parallel via ThreadPoolExecutor.",
  descriptionZh:
    "台股均線交叉回測：yfinance 抓日線，收盤價站上／跌破 MA10 買賣、跌破 MA60 清倉，每筆交易計算手續費與證交稅，多支股票用 ThreadPoolExecutor 同時回測。",
  tags: ["Python", "Pandas", "Yahoo Finance API"],
  github: "", // 2026-11-29：school 是私有 repo，訪客點了是 404，連結拿掉（使用者選 A）
  highlight: "One engine object per stock, run in parallel threads",
  highlightZh: "每支股票一個回測物件，多執行緒並行",
  status: "課程專題",
  image: "/image/projects/cover/ma-backtest.webp",
  detail: {
    caseStudy: {
      "problem": "把一個簡單的均線交易策略寫成可以重複執行的回測程式，用 2024 年台積電、鴻海、聯發科的日線資料，看策略會在哪裡進出場、成本怎麼計算。",
      "decisions": [
        {
          "what": "每支股票一個 BacktestEngine 物件",
          "why": "資金、持股、交易紀錄、損益全部包在物件裡，彼此不共用狀態。"
        },
        {
          "what": "用 ThreadPoolExecutor 同時回測多支股票",
          "why": "因為狀態不共用，不需要加鎖就能並行。"
        },
        {
          "what": "逐根 K 棒餵進引擎",
          "why": "模擬「只看得到今天以前的資料」，避免用到未來的價格。"
        }
      ],
      "tradeoffs": [
        "每次只交易一張、沒有計算滑價，只是練習回測的寫法，不是投資建議",
        "2026-11 回頭檢查時修正了三個計算錯誤：沒有持股時不會再記一筆 0 張的賣出、賣出的手續費與證交稅改成從金額扣除、買進前先檢查本金夠不夠"
      ],
      "results": [
        "MA10 進出場、跌破 MA60 清倉，每筆交易計入手續費 0.1425% 與證交稅 0.3%",
        "三支股票並行回測，輸出最終資金、持倉、交易與損益紀錄",
        "本金 100 萬、2024 全年實際跑出來：三支股票的已實現損益都是正的，但勝率都不到一半（台積電 9 勝 11 敗、鴻海 4 勝 9 敗、聯發科 1 勝 2 敗）",
        "台積電一年交易 41 筆，手續費＋證交稅共 104,541 元，大約是已實現損益（156,998 元）的三分之二"
      ]
    },
    intro:
      "「投資決策及應用」課程作業：把一個簡單的均線策略寫成回測程式，用 2024 年台積電、鴻海、聯發科的日線資料跑一遍，看策略會在哪裡進出場。",
    sections: [
      {
        heading: "策略",
        headingEn: "Strategy",
        body: [
          "買進：前一天收盤在 MA10 下、今天站上 MA10，而且手上沒有持股",
          "賣出：前一天收盤在 MA10 上、今天跌破 MA10",
          "清倉：收盤跌破 MA60 就全部出場",
          "成本：手續費 0.1425%，賣出另計證交稅 0.3%",
        ],
      },
      {
        heading: "程式設計",
        headingEn: "Design",
        body: [
          "BacktestEngine 類別把一支股票的資金、持股、交易紀錄、損益全部包在物件裡，彼此不共用狀態",
          "因為狀態不共用，多支股票可以直接丟進 ThreadPoolExecutor 同時跑，不用加鎖",
          "逐根 K 棒餵進引擎，模擬「只看得到今天以前的資料」",
        ],
      },
      {
        heading: "2024 年實際回測結果",
        headingEn: "2024 results",
        part: "result",
        body: [
          "條件：本金 100 萬、每次買一張、2024/1/1–12/31 日線（yfinance 未還原權息的收盤價），2026-11 重跑兩次數字一樣",
          "台積電（2330）：買 21 次、賣 20 次，已實現損益 +156,998 元，9 勝 11 敗；年底還抱著 1 張。交易成本 104,541 元（手續費 51,519＋證交稅 53,022）",
          "鴻海（2317）：來回 13 次，已實現損益 +31,706 元（本金 +3.2%），4 勝 9 敗，交易成本 12,694 元",
          "聯發科（2454）：2024 收盤價在 879–1,500 元之間，一張就要將近百萬甚至超過，有 11 次買進訊號因為本金不夠沒買成；實際來回 3 次，已實現損益 +145,737 元，1 勝 2 敗",
          "看得出來的事：MA10 很短，盤整時會一直進出、小賠居多，賺錢靠少數幾段大波段——台積電最賺的兩筆共 153,717 元，就佔了全年已實現損益的 98%；鴻海扣掉最賺的兩筆，其餘 11 筆合計是賠的",
          "交易越頻繁，成本吃掉的比例越高：台積電的交易成本大約是已實現損益的三分之二",
        ],
      },
    ],
    context: "「投資決策及應用」課程作業，只是練習回測的寫法，不是投資建議。截圖是 2024 年台積電的實際買賣點（用程式的訊號邏輯畫出來的）。",
    // 直的（TD）：橫的 LR 在手機上縮到看不清楚（2026-11-09）
    architectureDiagram: `flowchart TD
  YF["yfinance<br/>日線資料"] --> FMT["整理欄位"]
  FMT --> TA["計算 MA10／MA60"]
  TA -->|"逐根 K 棒"| SIG["訊號判斷<br/>買／賣／清倉"]
  SIG --> TRADE["下單<br/>手續費＋證交稅"]
  TRADE --> PNL["損益紀錄"]
  POOL["ThreadPoolExecutor"] -.->|"每支股票一個引擎"| TA`,
  },
} satisfies Project;
