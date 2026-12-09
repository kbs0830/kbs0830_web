// 作品「lukou-pailei」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
// ── 2026-11-09 使用者：「全部都放，能放的都放，記得去識別化」──
// 以下內容全部對過原始碼／報告（C:\Users\user\Desktop\02_課程專題・學習記錄\school、road-refactor）。
// 去識別化：不放學號、本名、班級組別、組員姓名；路口排雷的 GitHub repo README 有組員本名，所以不連過去。
import type { Project } from "../projects.ts";

export default {
  slug: "lukou-pailei",
  thumb: "/image/projects/icons/lukou-pailei.jpg",
  icon: "🚦",
  title: "Road Hazard Map",
  titleJa: "道路危険マップ",
  titleZh: "路口排雷",
  description:
    "Community road-hazard map: report potholes and dangerous intersections on a Leaflet map, upvote, earn badges. Express + SQLite backend with a separate demo database and an admin review dashboard. Group project; I rebuilt v2.",
  descriptionZh:
    "社群道路危險點地圖：在地圖上回報坑洞、危險路口，大家附議驗證，回報累積積分與徽章。Express ＋ SQLite 後端，展示帳號走獨立資料庫，管理後台審核狀態。小組專題，v2 重構版由我完成。",
  tags: ["JavaScript", "Node.js", "Express", "SQLite", "Leaflet", "PWA"],
  highlight: "Demo accounts run on a separate database — real data is never touched",
  highlightZh: "展示帳號自動切到獨立資料庫，真實資料不會被動到",
  status: "課程專題",
  image: "/image/projects/cover/lukou-pailei.webp",
  detail: {
    caseStudy: {
      "problem": "道路坑洞、標線不清、危險路口的資訊很分散。這個專題讓用路人在地圖上回報、其他人附議驗證，管理員在後台追蹤處理狀態，從「待審」推到「已驗證」「已修復」。",
      "role": "「系統分析與設計」小組專題；v2 重構版（模組化、雙資料庫、Render 部署）由我完成。",
      "decisions": [
        {
          "what": "真實資料跟展示資料分成兩個資料庫",
          "why": "middleware 依登入帳號切換資料庫；展示帳號怎麼操作都不會動到真實資料，展示資料每次啟動自動重建。"
        },
        {
          "what": "後端拆成 routes／middleware／db 三層",
          "why": "Express 只負責組裝，每一層可以單獨修改跟測試。"
        },
        {
          "what": "密碼跟 Session 照標準做法",
          "why": "密碼用 PBKDF2-SHA256（10 萬次迭代、每人隨機 salt），Session 用 192-bit 隨機 token 存在 HttpOnly cookie。"
        },
        {
          "what": "所有輸入都驗證",
          "why": "SQL 全部參數化；字串長度、數值範圍、上傳檔案的大小與類型都有檢查；附議用資料表的複合主鍵擋重複投票。"
        },
        {
          "what": "前端不用打包工具，做成 PWA",
          "why": "Vanilla JS 單頁應用可以直接加到手機桌面，拍照回報不用另外裝 App。"
        }
      ],
      "tradeoffs": [
        "SQLite 是單一檔案的資料庫，適合專題規模；同時寫入的人多了要換成資料庫伺服器"
      ],
      "results": [
        "地圖回報（GPS 定位或手動點選、可附照片）、社群附議、留言、6 種成就徽章、管理後台（審核、統計圖表、匯出 CSV）",
        "展示帳號可以放心交給任何人試用"
      ]
    },
    intro:
      "讓用路人一起標記、驗證道路危險點：看到坑洞、標線不清、危險路口就拍照回報，其他人附議確認，管理員在後台把狀態從「待審」推到「已驗證」「已修復」。前端是不用打包工具的 Vanilla JS 單頁應用，可以加到手機桌面（PWA），部署在 Render。",
    sections: [
      {
        heading: "功能",
        headingEn: "Features",
        body: [
          "地圖首頁：Leaflet 深色地圖，6 種類別篩選，嚴重度 1–5 對應不同大小的標記，最嚴重的會脈動",
          "快速回報：GPS 自動定位，瀏覽器拒絕定位時改成在地圖上點選；可附現場照片",
          "社群附議：每人每篇限投一票（資料表用複合主鍵擋重複），可留言",
          "成就系統：6 枚徽章由後端在回報時自動計算發放，例如晚上 6 點到早上 6 點回報 5 次的「夜鷹」",
          "管理後台：審核狀態、置頂／下架貼文、使用者管理、統計圖表、匯出 CSV",
        ],
      },
      {
        heading: "後端設計",
        headingEn: "Backend",
        body: [
          "雙資料庫：真實資料跟展示資料各一個 SQLite 檔，middleware 依登入帳號切換，展示帳號怎麼操作都不會污染真實資料",
          "展示資料每次啟動重建：虛構使用者＋ 20 個高雄地點（座標用 OpenStreetMap Nominatim 查過）",
          "密碼用 PBKDF2-SHA256（10 萬次迭代、每人隨機 salt），Session 用 192-bit 隨機 token 存在 HttpOnly cookie",
          "所有 SQL 都是參數化查詢；字串長度、數值範圍、上傳檔案大小與類型都有驗證",
          "程式拆成 routes／middleware／db 三層，Express 只負責組裝",
        ],
      },
    ],
    context: "「系統分析與設計」小組專題。v2 重構版（模組化、雙資料庫、Render 部署）由我完成。截圖是展示帳號的虛構資料。",
    architectureDiagram: `flowchart TD
  FE["Vanilla JS 單頁應用<br/>Leaflet 地圖＋PWA"] -->|"fetch /api"| APP["Express app.js"]
  ADMIN["管理後台 admin.html"] -->|"Basic Auth"| APP
  APP --> AUTH["middleware<br/>依帳號切換資料庫"]
  AUTH --> ROUTES["routes<br/>hazards／posts／users／admin"]
  ROUTES --> REAL[("data.sqlite<br/>真實資料")]
  ROUTES --> DEMO[("data-demo.sqlite<br/>展示資料，啟動時重建")]`,
  },
} satisfies Project;
