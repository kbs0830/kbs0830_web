import type { Route } from "next";

interface ProjectDetailSection {
  heading: string;
  headingEn?: string;
  body: string[];
  /** 這段相關的站內頁面（例：課程 → 那門課的期末專題作品頁），列在條列下面 */
  links?: { href: Route; label: string }[];
  /** 這段的附圖（2026-11-25：FRC 休士頓世界賽照片、卡皮巴拉餐飲中心的三種版面），放在條列下面 */
  images?: { src: string; alt: string; caption?: string; width: number; height: number }[];
  /** 作品頁 case study 版型（2026-12-01 改版）這段放在哪一大段：不寫＝「做法」；寫 "result"＝放進「結果」。
   *  只是歸位、不改內容。英文版（features/projects/lib/en/projects.ts）同一個位置的段落跟著這裡走 */
  part?: "result";
  /** 這段的附圖（Mermaid，2026-12-08 多張圖）：放在段落標題下、條列之前，作品頁自動編「圖 N」。
   *  跟 architectureDiagram 一樣部署前由 scripts/render-diagrams.mjs 預先畫成 SVG；內容要對得上 repo 裡真的程式，不要編造 */
  diagram?: ProjectDiagram;
}

/** 作品頁的一張圖：title＝圖的標題（例：「部署流程（scripts/deploy.ps1）」）、caption＝圖說（怎麼讀這張圖）、chart＝Mermaid 原始碼 */
export interface ProjectDiagram {
  title: string;
  caption?: string;
  chart: string;
}

/** 案例段落（TODO B9，2026-11-25）：背景 → 角色 → 關鍵決定（做了什麼＋為什麼）→ 取捨 → 成果。只寫查得到的事實 */
export interface CaseStudy {
  problem: string;
  role?: string;
  decisions: { what: string; why: string }[];
  tradeoffs?: string[];
  results: string[];
  /** 學到的（2026-12-01 作品頁改版預留）：只放使用者自己說過、或報告／紀錄裡寫得出來的心得，沒有就不寫，作品頁那一大段就不出現 */
  lessons?: string[];
}

export interface ProjectDetail {
  intro: string;
  caseStudy?: CaseStudy;
  sections: ProjectDetailSection[];
  context?: string; // 課程/團隊背景等補充說明，不含第三方姓名
  architectureDiagram?: string; // Mermaid flowchart 語法，內容須對應 sections 裡已經寫的真實架構，不要編造新細節
  /** 架構圖的圖說（可不寫）。其他圖放在各段落的 diagram */
  architectureCaption?: string;
}

/** 一份 detail 裡全部的 Mermaid 原始碼（架構圖＋各段落的圖）：scripts/render-diagrams.mjs 預先渲染、測試檢查用 */
export function detailCharts(d: ProjectDetail): string[] {
  return [d.architectureDiagram, ...d.sections.map((s) => s.diagram?.chart)].filter((c): c is string => !!c);
}

export interface Project {
  slug: string;
  title: string;
  titleJa: string;
  titleZh: string;
  description: string;
  descriptionZh: string;
  tags: string[];
  github?: string;
  highlight: string;
  highlightZh: string;
  status: "完成" | "製作中" | "學習記錄" | "課程專題";
  isPersonal?: boolean;
  /** 整個作品先隱藏：頁面 404、不進作品集／sitemap／API（資料留著，拿掉這行就恢復） */
  hidden?: boolean;
  /** 隱藏的作品，舊網址 308 轉去哪（有提到它的頁面）；不寫就是 404。redirect 由 next.config.ts 從這裡產生，恢復顯示（拿掉 hidden）就自動消失 */
  hiddenRedirect?: string;
  /** 有作品頁，但不列在首頁作品集、終端機、Ctrl+K（只從別的頁面連過去） */
  unlisted?: boolean;
  /** 卡片跟作品頁頂端的圖。2026-11-29 起統一用 public/image/projects/cover/*.webp：1600×900 透明畫布、
   *  中間 1376×774 圓角小視窗（截圖裁成 16:9），留白透明＝露出卡片的 --surface，深色模式自動換底。
   *  用 scripts/frame-project-covers.py 產生；新增作品照同樣做法，不要直接放原始截圖。
   *  卡片上如果 features/projects/lib/project-covers.ts 有這個 slug 的手繪示意圖，卡片改用示意圖，這張只在作品頁顯示 */
  image?: string;
  /** 圖不是截圖時寫清楚是什麼（示意圖、封面）；沒寫就用「○○ 截圖」 */
  imageAlt?: string;
  /** 手機作品卡片左邊的小圖示（2026-11-25 使用者：「換簡易版的」「先畫，畫不出來再用 emoji」，截圖點進作品頁才看）。
   *  thumb＝畫好的 480×480 圖示（public/image/projects/icons/，暖白底＋米色線＋靛藍），沒有才用 icon 的 emoji。
   *  換圖要換檔名：同網址會被 next/image 跟 Cloudflare 快取住舊圖（FR24 雷達圓盤就卡過） */
  thumb?: string;
  icon: string;
  /** 站內的即時展示（例：雷達 → /flights#radar），詳細頁顯示成連結 */
  live?: { href: Route; label: string };
  /** 作品頁上的即時資料區塊（TODO D2／D5：課程作品的「線上版」，資料由伺服器抓外部 API） */
  liveWidget?: "jpy-rate" | "air-quality" | "food-detect";
  /** 作品頁摘要卡的「期間」（2026-12-01 改版）：只寫查得到出處的（about.ts 時間軸、git 紀錄、報告），查不到就不寫、摘要卡那一列不出現 */
  period?: { zh: string; en: string };
  /** 有寫到這個作品的部落格文章 slug（content/blog/<slug>.mdx），列在作品頁最後。要真的在講這個作品，只拿它當網址範例的不算 */
  relatedPosts?: string[];
  detail?: ProjectDetail;
}

const allProjects: Project[] = [
  // ── 個人專案 ─────────────────────────────────
  {
    slug: "foodlens-advisor",
    thumb: "/image/projects/icons/foodlens-advisor.jpg",
    icon: "🍱",
    title: "FoodLens Advisor",
    titleJa: "フードレンズ",
    titleZh: "食物辨識助手",
    description:
      "Browser-side YOLOv8 (ONNX Runtime) detects food in-device; only text labels are sent to Gemini for dietary analysis. Thin client + cloud brain architecture.",
    descriptionZh:
      "瀏覽器端 YOLOv8（ONNX Runtime）辨識食物，影像不離裝置；僅傳送文字標籤至 Gemini 進行營養分析。薄客戶端＋雲端大腦架構，隱私優先。",
    tags: ["Python", "FastAPI", "YOLOv8", "ONNX Runtime", "Gemini API", "TensorFlow.js"],
    github: "https://github.com/kbs0830/FoodLens-Advisor",
    highlight: "Images stay on device; ~50–150 tokens per analysis vs. 5,000–10,000 for an image",
    highlightZh: "影像不上傳；每次分析約 50–150 token（傳圖片要 5,000–10,000）",
    status: "完成",
    period: { zh: "2025", en: "2025" }, // about.ts 時間軸：2025 完成
    relatedPosts: ["food-detection-in-browser-onnx-runtime"],
    // 2026-11-25 圖：GitHub main 分支的 web-client 實際跑起來的畫面（只把 BFF 健康檢查回成正常，其他照原樣）。
    // 一開始誤用本機舊分支（Android 版）畫了示意圖，查 origin/main 才發現現在是瀏覽器端版本，已換掉
    image: "/image/projects/cover/foodlens-advisor.webp",
    liveWidget: "food-detect", // 作品頁的瀏覽器端試玩（2026-11-28，通用 COCO 模型，原因寫在元件開頭）
    isPersonal: true,
    detail: {
      caseStudy: {
        "problem": "「拍照算熱量」的服務多半把整張照片上傳給雲端模型：照片會帶出使用者的生活環境，一張圖又要數千個 token，成本跟延遲都高。這個期末專題的目標，是做一套照片不離開裝置、仍然能給出營養分析與飲食建議的系統。",
        "decisions": [
          {
            "what": "食物辨識放在瀏覽器裡跑",
            "why": "ONNX Runtime Web（WASM）直接在瀏覽器執行 YOLOv8，照片不需要上傳到任何伺服器。"
          },
          {
            "what": "只把文字標籤交給大型語言模型",
            "why": "後端把偵測到的食物名稱交給 Gemini 2.5 Flash Lite 做營養分析，每次請求約 50–150 token；直接傳圖片則要 5,000–10,000 token。"
          },
          {
            "what": "前端跟模型之間隔一層 FastAPI 後端（BFF）",
            "why": "API 金鑰只放在伺服器的環境變數，瀏覽器拿不到；請求跟回應用 Pydantic v2 定義型別，格式不對直接擋下。"
          },
          {
            "what": "每一層都有備援",
            "why": "瀏覽器端的 ONNX 模型沒偵測到東西，就改用 TensorFlow.js 的 COCO-SSD；後端另外有 YOLOv8 跟 ResNet-50（Food-101）分類模型，任何一層失敗都能退到下一層。"
          }
        ],
        "tradeoffs": [
          "主模型認得的是 46 類中亞料理，台灣常見的食物要靠 COCO-SSD 的通用類別，能精確辨識的種類有限",
          "語言模型只看得到食物名稱，看不到份量跟烹調方式，熱量是依名稱推估的數字",
          "錯誤直接顯示真實原因、不用假資料填版面，代價是外部服務出問題時使用者會看到錯誤訊息"
        ],
        "results": [
          "照片全程只存在使用者的瀏覽器裡",
          "送給語言模型的資料量只有傳圖片的約 0.5–3%（50–150 對 5,000–10,000 token）",
          "前端不需要框架或打包工具，純 HTML／CSS／JavaScript"
        ]
      },
      // 2026-11-21 使用者確認：repo 裡那份課程說明 PDF 就是這門課的期末專題說明
      context: "這也是「人工智慧與深度學習應用」課程的期末專題。",
      intro:
        "FoodLens Advisor 是一套「瀏覽器端辨識 + 雲端 AI 分析」的輕量飲食助手，採用 Thin Client + Cloud Brain 混合架構：使用者上傳一張食物照片，立即獲得熱量估算、三大營養素分析與個人化飲食建議。",
      sections: [
        {
          heading: "架構管線",
          headingEn: "Pipeline",
          body: [
            "瀏覽器端：ONNX Runtime Web（WASM）執行 YOLOv8 ONNX 模型，偵測中亞料理食物（46 類），輸入 640×640 letterbox，信心度門檻 0.25",
            "備援層：ONNX 偵測結果為零時，自動切換 TensorFlow.js + COCO-SSD（80 類通用食物，CDN 載入）",
            "後端分析：偵測到的食物標籤（純文字，非圖片）POST 到 FastAPI 後端，呼叫 Google Gemini 2.5 Flash Lite 做深度分析",
            "後端備援：FastAPI 端另有 YOLOv8（伺服器端推理）與 ResNet-50 Food-101 分類模型作為多層備援",
          ],
        },
        {
          heading: "技術亮點",
          headingEn: "Highlights",
          body: [
            "圖片全程留在瀏覽器本地，只有文字標籤離開裝置，隱私優先",
            "傳送文字標籤取代圖片 base64：標籤本身約 10–30 token、每次請求約 50–150 token；傳圖片要 5,000–10,000 token（數字出自專案 README）",
            "ONNX → COCO-SSD → Gemini 多層備援鏈，任一層失敗系統仍可繼續運作",
            "前端無框架依賴：純 HTML5 / CSS3 / Vanilla JS，不需要 Node.js 或打包工具",
          ],
        },
        {
          heading: "技術棧",
          headingEn: "Stack",
          body: [
            "前端推理：ONNX Runtime Web（WASM）+ TensorFlow.js COCO-SSD",
            "後端框架：FastAPI + Pydantic v2（型別安全的請求/回應模型）",
            "AI 分析：Google Gemini 2.5 Flash Lite",
            "後端備援模型：Ultralytics YOLOv8、HuggingFace ResNet-50 Food-101",
          ],
        },
      ],
      architectureDiagram: `flowchart TD
  A["使用者上傳照片"] --> B["瀏覽器端<br/>ONNX Runtime Web (YOLOv8)"]
  B -->|"偵測到食物"| D["文字標籤"]
  B -->|"偵測為零"| C["TensorFlow.js<br/>COCO-SSD 備援"]
  C --> D
  D -->|"POST 純文字標籤<br/>圖片不上傳"| E["FastAPI 後端"]
  E --> F["Gemini 2.5 Flash Lite"]
  F --> G["熱量／營養素／飲食建議"]`,
    },
  },
  {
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
  },

  {
    slug: "frc-robot",
    icon: "🏆",
    // 2026-11-25 使用者：「frc 的專門頁面先隱藏，稍微提到就好」——高工學習記錄、自動跟隨機器人頁、About 時間軸裡有提
    hidden: true,
    // 2026-11-27（TODO R1）：舊網址還有人點（Google／別人的連結），轉到有寫到底盤沿用 FRC 的那頁，不要讓人撞 404
    hiddenRedirect: "/projects/auto-following-robot",
    title: "FRC Robot Team",
    titleJa: "ロボット競技団",
    titleZh: "FRC 機器人競技",
    description:
      "FRC Team 7527 member: Raspberry Pi vision, LabVIEW robot code, CNC machining and argon welding. Won the 2022 New Taipei City x Hon Hai Regional (Winner + Autonomous Award) and competed at the 2022 FIRST Championship in Houston.",
    descriptionZh:
      "FRC 7527 隊成員。2022 新北鴻海區域賽拿下聯盟冠軍與自動控制獎，並參加美國休士頓的 FIRST Championship 世界賽。",
    tags: ["Python", "Raspberry Pi", "LabVIEW", "CNC", "FRC"],
    github: "",
    highlight: "2022 New Taipei x Hon Hai Regional Winner · FIRST Championship, Houston",
    highlightZh: "2022 新北鴻海區域賽聯盟冠軍 · 休士頓世界賽",
    status: "完成",
    isPersonal: true,
    image: "/image/projects/frc-robot.jpg",
    detail: {
      caseStudy: {
        "problem": "FIRST Robotics Competition（FRC）是國際高中機器人競賽，每季在約六週內從零設計、製作一台符合當季任務的機器人，再跟其他隊伍組成聯盟比賽。",
        "role": "團隊成員：負責 Raspberry Pi 視覺系統、LabVIEW 機器人控制程式，並參與機構的 CNC 加工與氬焊。",
        "decisions": [
          {
            "what": "視覺處理交給獨立的 Raspberry Pi",
            "why": "影像辨識跟機器人控制分在不同的處理器上，視覺運算不會拖慢控制迴圈。"
          },
          {
            "what": "機構零件自己加工",
            "why": "用 CNC 跟氬焊製作機構零件，設計改了可以在隊上直接重做。"
          }
        ],
        "results": [
          "2022 FRC 新北鴻海區域賽（New Taipei City x Hon Hai Regional，2022/3/4–6）：聯盟冠軍（Winner）",
          "同一場拿下自動控制獎（Autonomous Award sponsored by Ford）：比賽開頭由程式自動操作的階段表現最好",
          "參加 2022 FIRST Championship（美國休士頓世界賽）",
          "這台機器人的底盤後來沿用到「自動跟隨機器人」專題"
        ]
      },
      intro:
        "參與 FIRST Robotics Competition（FRC）機器人競賽，負責 Raspberry Pi 視覺系統與 LabVIEW 程式，並參與機構的 CNC 加工與氬焊製作。隊伍編號 7527，2022 年在新北鴻海區域賽拿下聯盟冠軍與自動控制獎，並參加美國休士頓的世界賽。",
      sections: [
        {
          heading: "負責項目",
          headingEn: "Role",
          body: [
            "Raspberry Pi 視覺系統開發",
            "LabVIEW 機器人控制程式",
            "機構製作：CNC 加工、氬焊",
          ],
        },
        {
          heading: "2022 休士頓世界賽",
          headingEn: "FIRST Championship, Houston",
          part: "result",
          body: [
            "2022 年 3 月在新北鴻海區域賽拿下聯盟冠軍與自動控制獎，之後到美國休士頓參加 FIRST Championship 世界賽",
            "照片是隊上在休士頓拍的：7527 的機器人排隊等上場、比賽中的主場館、開賽前的場地（只挑沒有人臉的）",
          ],
          images: [
            { src: "/image/projects/frc/robot-7527.jpg", alt: "保險桿上印著 7527 的 FRC 機器人在場邊排隊", caption: "7527 的機器人，排隊等上場", width: 1600, height: 900 },
            { src: "/image/projects/frc/houston-match.jpg", alt: "休士頓世界賽主場館，比賽進行中，四周坐滿觀眾", caption: "比賽中的主場館", width: 1600, height: 1067 },
            { src: "/image/projects/frc/houston-arena.jpg", alt: "開賽前空蕩的世界賽場館與比賽場地", caption: "開賽前的場地", width: 1600, height: 900 },
          ],
        },
      ],
      context: "這是實體硬體競賽專案，沒有公開程式碼倉庫。比賽成績照獎狀與參賽證（2026-11-25 核對：原本誤寫成 2023 全國冠軍聯盟，已更正）。",
    },
  },
  {
    slug: "auto-following-robot",
    thumb: "/image/projects/icons/auto-following-robot.jpg",
    icon: "🤖",
    title: "Auto-Following Robot",
    titleJa: "自動追従ロボット",
    titleZh: "自動跟隨機器人",
    description:
      "Jetson Nano + YOLOv8 real-time person tracking driving a repurposed FRC chassis via Arduino and an H-bridge motor driver. Won an Excellence Award (Power Mechanical category) at the 2024 national vocational project competition.",
    descriptionZh:
      "Jetson Nano 執行 YOLOv8 即時人員辨識，透過 Arduino ＋ H 橋馬達驅動器控制沿用自 FRC 的底盤追蹤目標。參加 2024 年全國專題競賽，獲動力機械群全國佳作。",
    tags: ["Python", "Jetson Nano", "YOLOv8", "OpenCV", "Arduino"],
    github: "",
    highlight: "2024 National Special Projects Competition — Excellence Award",
    highlightZh: "2024 全國專題競賽 · 動力機械群全國佳作",
    status: "完成",
    period: { zh: "2024 · 高三專題", en: "2024 · final-year high school project" }, // about.ts 時間軸＋高工學習記錄的「高三專題」
    isPersonal: true,
    image: "/image/projects/cover/auto-following-robot.webp",
    detail: {
      caseStudy: {
        "problem": "汽修廠的工具車大多靠人力推動，技師一邊搬工具一邊移動車子，容易發生工安問題。專題的目標是做一台會自己跟在技師後面走的工具車（原競賽作品名稱「小跟班」）。",
        "decisions": [
          {
            "what": "辨識跟控制分在兩塊板子上",
            "why": "Jetson Nano 跑 YOLOv8 負責「看」，只用 GPIO 高／低電位告訴 Arduino 該前進、後退還是停止；Arduino 用 PWM 控制馬達。兩邊之間的介面只有幾條訊號線，好除錯。"
          },
          {
            "what": "用辨識框的高度判斷距離",
            "why": "框比預設值小代表人走遠了、要前進，比預設值大代表太近、要後退，不需要另外加測距感測器。"
          },
          {
            "what": "底盤沿用 FRC 競賽的 AM14U5 與 CIM 馬達",
            "why": "直接用現成、已經在比賽中驗證過的競賽級底盤，把時間花在辨識跟控制上。"
          },
          {
            "what": "加一顆實體停止按鈕",
            "why": "不管軟體狀態如何，按下去就切斷底盤動作。"
          }
        ],
        "tradeoffs": [
          "馬達控制器換了三次才定案：Spark SPX 的 PWM 跟 Arduino 不相容 → L298N 電流不足以驅動底盤馬達 → 最後用 BTS-7960（最大 43A）",
          "控制邏輯只有前進、後退、停止三種狀態，距離判斷只靠一支攝影機的辨識框高度"
        ],
        "results": [
          "112 學年度全國高級中等學校專業群科專題實作及創意競賽（動力機械群）全國佳作"
        ]
      },
      intro:
        "原始競賽作品名稱為「小跟班（跟隨工具車）」：以 Jetson Nano 執行 YOLOv8 即時物件追蹤辨識人員，透過 GPIO 訊號交由 Arduino 判斷，再用 BTS-7960 馬達驅動器控制沿用自 FRC 的 AM14U5 底盤與 CIM 馬達追蹤目標移動。發想自汽修廠工具車多仰賴人力搬運、易生工安風險，參加 112 學年度全國高級中等學校專業群科專題實作及創意競賽動力機械群，獲得全國佳作。",
      sections: [
        {
          heading: "系統組成",
          headingEn: "Components",
          body: [
            "Jetson Nano 4GB ＋ Logitech C270（720p）：即時影像辨識運算來源",
            "YOLOv8（Ultralytics 訓練、Roboflow 建立資料集）＋ OpenCV：物件偵測與追蹤，輸出辨識框高度／數量／信心值",
            "Arduino UNO ＋ BTS-7960 馬達驅動器（最大電流 43A）：接收 GPIO 訊號並以 PWM 控制底盤",
            "底盤沿用 FRC 競賽用 AndyMark AM14U5 六輪底盤 ＋ AM0255 2.5 吋 CIM 馬達（自由轉速 5310 RPM）＋ 6 吋 HiGrip 輪胎",
          ],
        },
        {
          heading: "辨識與控制邏輯",
          headingEn: "Detection & Control",
          body: [
            "YOLOv8 持續追蹤畫面中人員，輸出辨識框高度 H",
            "H 與預設值 X 比較後，Jetson Nano 透過 GPIO 輸出高／低電位給 Arduino",
            "Arduino 判讀電位：高電位前進、低電位後退、無訊號停止，並用 PWM 訊號控制底盤速度",
            "另設實體停止按鈕，按下即中斷底盤動作",
          ],
        },
        {
          heading: "硬體製作",
          headingEn: "Fabrication",
          body: [
            "上半部收納結構以角鋼／鋼板裁切、鑽孔、點焊自製，分上中下三層收納工具、零部件與空壓機",
            "馬達控制器經過三次迭代：Spark SPX（PWM 不相容 Arduino）→ L298N（電流不足以驅動底盤馬達）→ 最終採用 BTS-7960",
          ],
        },
      ],
      architectureDiagram: `flowchart TD
  C["Logitech C270<br/>攝影機"] --> J["Jetson Nano<br/>YOLOv8 物件追蹤"]
  J -->|"辨識框高度 H"| G["GPIO 輸出<br/>高／低電位"]
  G --> A["Arduino UNO"]
  A -->|"PWM 訊號"| M["BTS-7960<br/>馬達驅動器"]
  M --> D["AM0255 CIM 馬達<br/>+ AM14U5 底盤"]
  A -.按下停止鈕.-> S["停止"]`,
      context: "這是實體硬體競賽專案，沒有公開程式碼倉庫，技術細節整理自實際參賽的競賽作品說明書。",
    },
  },
  {
    // 數字全部有出處：kbs-ops 技能（部署／監控／備份）、後台完成紀錄（/admin/done）、git log。改這裡之前先確認還是真的
    slug: "kbs0830-web",
    thumb: "/image/projects/icons/kbs0830-web.jpg",
    icon: "🌐",
    title: "kbs0830.com — This Site",
    titleJa: "本サイト",
    titleZh: "個人網站（本站）",
    description:
      "This site, self-hosted on a home desktop and exposed through Cloudflare Tunnel. Push-to-deploy with dual-slot builds and automatic rollback, a watchdog that restarts failed services and sends email alerts, and daily encrypted off-site backups.",
    descriptionZh:
      "就是你正在看的這個網站：不租雲端主機，跑在自己的桌機上，經 Cloudflare Tunnel 對外。push 即部署、健檢失敗自動退回，watchdog 每 5 分鐘巡檢並寄信告警，每日加密異地備份。",
    tags: ["Next.js", "React", "TypeScript", "Cloudflare", "GitHub Actions", "PowerShell"],
    github: "https://github.com/kbs0830/kbs0830_web",
    highlight: "Zero-downtime deploys: the new build only takes traffic after its health check, with automatic rollback",
    highlightZh: "部署不停站：新版開好、健檢過才切換，沒過自動退回",
    status: "完成",
    period: { zh: "2026/06 起", en: "Since June 2026" }, // git 第一個 commit 2026-06-17
    // 2026-12-08 擴寫成完整案例研究：文中各段的 links 已經連到細節文章，這裡只留最能「講一整個故事」的幾篇
    relatedPosts: [
      "zero-downtime-deploy-front-door",
      "deploy-from-clean-worktree",
      "turbopack-cache-poisoned-deploy",
      "task-scheduler-72-hours",
      "tunnel-down-four-days",
      "nextjs-cache-components-traps",
      "multiple-ai-sessions-one-folder",
    ],
    // 2026-11-25 圖：正式站首頁截圖
    image: "/image/projects/cover/kbs0830-web-left.webp",
    isPersonal: true,
    live: { href: "/colophon", label: "看架構圖（即時數字）· Colophon" },
    detail: {
      // 2026-12-08 擴寫（使用者：「可以拿去當一個大專案，解釋很久的，流程圖、架構圖、部署流程圖我都需要」）。
      // 每張圖都對應 repo 裡真的程式：scripts/server.js（前門）、scripts/deploy.ps1、scripts/test-server.js、scripts/watchdog.ps1、
      // scripts/backup.ps1／restore-drill.ps1、.github/workflows/uptime.yml、src/shared/server/live-cache.ts、src/lib/stats/。
      // 數字出處：logs/deploy.log（2026-12-02～12-08 的部署）、data/uptime.log（watchdog 可用率紀錄）、logs/backup.log、
      // `playwright test --list`、`vitest run`、2026-12-08 用 Playwright 量正式站的 JS、部落格文章裡的實測。改之前先確認還是真的。
      // ⚠️ 不寫：雷達位置、區網 IP、私人信箱、金鑰與 token 放哪、備份 repo 名稱與路徑、後台門禁怎麼判斷
      caseStudy: {
        problem:
          "想要一個能展示作品、本身也算是作品的個人網站，但不想付雲端主機的月費；家用網路又封鎖了對外的 80／443 port。只有一個人維運，所以部署、監控、備份都必須自動化：壞了要自己救回來，救不回來要通知我。網站後來越長越大——工具頁、即時交通與天氣資料、自家雷達、站長後台、本地 AI 問答——而且正式站、CI、好幾個開發中的測試站全都擠在同一台桌機上。問題從「怎麼把網站放上網」變成「一台機器、一個人，怎麼讓網站一天部署幾十次還不停站、開發的負載不拖垮訪客、出事時一定有人知道」。",
        role: "一個人負責全部：需求、設計、前後端、部署與監控腳本、文章。開發時搭配多個 AI 工具分工（見下面的「開發流程」），我負責拆工作、驗收與上線。",
        decisions: [
          {
            what: "用 Cloudflare Tunnel 從家裡的桌機往外連，不開任何 port",
            why: "cloudflared 從桌機主動連到 Cloudflare，不需要固定 IP、不用在路由器開 port；HTTPS、DNS、快取、擋惡意流量都交給 Cloudflare。踩過的坑：有一次重開機後 cloudflared 服務顯示「執行中」、本機檢查也正常，網站卻對外斷了 4 天——服務的啟動指令少帶了 tunnel run。從那之後監控一定要「從外面打一次」，不能只看本機。",
          },
          {
            what: "server.js 當「前門」，Next.js 跑在底下的子行程：新版開好、健檢過才切過去",
            why: "對外的 port 永遠是同一個 process 在聽。部署時新版在旁邊開好，打過首頁和它引用的 JS、預熱完，才把新請求送過去；舊版做完手上的請求再關。以前是「停掉 → 換資料夾 → 再啟動」，每次停 3.5～4.7 秒，一天部署 30～47 次就是每天兩三分鐘打不開。這個做法連 Cloudflare Tunnel 跟排程工作的設定都不用改。",
          },
          {
            what: "兩個 build 資料夾輪流用，而不是「build 好再改名」",
            why: "最常見的原子部署是 build 到暫存資料夾、好了再改名換上去。在 Windows 上第一次跑就 Access denied：開著的 VS Code 的 TypeScript 服務鎖住了 build 資料夾裡的型別檔。改成 .next-a／.next-b 兩槽輪流用、一個指標檔記哪一槽在線上，完全不搬資料夾；build 失敗也只是那一槽沒換上去，線上不受影響。",
          },
          {
            what: "只 build 已經 push 的程式碼（乾淨副本 .live）",
            why: "正式站資料夾同時也是好幾個 AI session 的工作區。以前直接在這裡 build，別人改到一半、沒 commit 的檔案也被一起 build——失敗還好，build 得過的話更糟：上線了、git 裡卻沒有。改成每次在 git worktree .live 裡 checkout origin/main 再 build，資料、log、套件照舊共用原本那份，排程工作一行都不用改。",
          },
          {
            what: "Next.js 16 Cache Components：靜態外殼＋串流即時資料",
            why: "文章、作品頁完全靜態，由 Cloudflare 直接回；即時資料的頁面先送 build 時畫好的外殼，數字再串流補上，訪客不用等最慢的那個 API。這套的坑都是「不會報錯」的：同步讀檔的 API 沒先等 connection() 就在 build 時凍住、不存在的網址回 200、失敗時回的 null 被快取起來。",
          },
          {
            what: "外部 API 一律由伺服器去抓、存在記憶體",
            why: "訪客的瀏覽器不直接連第三方：不用放寬 Content-Security-Policy，也不會把訪客的 IP 交給別人。快取過期才重抓、同一時間只抓一次，對方掛了就繼續給上次成功的資料。交通部 TDX 的額度全站共用，新功能上線前先算用量；抓的頻率也刻意放慢，不要像在攻擊對方。",
          },
          {
            what: "訪客統計自己做，而且分成「造訪」與「未過濾流量」兩本帳",
            why: "不用第三方分析服務、不存 IP、不用 cookie，只存分類後的次數。只算「真的執行了 JS 的瀏覽器」才擋得掉偽裝成瀏覽器的掃描器；但這樣又數不到 AI 爬蟲，所以前門另外對每個請求計數。日報、週報、月報都從同一份資料產生。",
          },
          {
            what: "監控分三層，越外層越不依賴這台桌機",
            why: "第一層是前門自己：子行程掛了原地重開，幾秒內恢復。第二層是 watchdog，每 5 分鐘巡檢、自動重啟、寄信。第三層是 GitHub 的雲端機器，每 10 分鐘從外面打一次網站——停電或整台當機時，桌機上的監控會跟著一起停，只剩這層知道。",
          },
          {
            what: "開發的負載要排隊、要讓路給正式站",
            why: "只有一台桌機：正式站、CI、好幾個測試站一起搶 CPU。曾經 7 台測試站同時 build＋跑 E2E，部署的「產生靜態頁」從 7.6 秒拖到 111 秒；另一次正式站首頁 10 秒沒回應、掛了約 18 分鐘。現在正式站用「高於正常」的 CPU 優先順序、測試站用「低於正常」，build 一次一台、E2E 名額照 CPU 算，部署中一律讓路。",
          },
        ],
        tradeoffs: [
          "整個網站跑在一台桌機上，停電或斷網時就會停站；已經有自動重啟、外部監控跟開機通知，但沒有第二台機器能接手",
          "沒有用雲端平台的現成功能，部署、備份、監控都要自己寫腳本、自己維護；這些腳本本身也要測（例如部署腳本有 -TestRollback，故意讓健檢失敗、確認真的會退回）",
          "前門多一層代理：每個請求多約 1～2.6 毫秒，前門本身也變成單點。所以留了退路：一個旗標檔就退回以前的單一 process 模式；部署腳本找不到前門時自動改用「重啟換槽」，只是會停幾秒",
          "套件有更新的那次部署還是會停站：Windows 會鎖住執行中 process 載入的原生模組（.node 檔），安裝前一定要先停站，不然會裝壞",
          "E2E 不再每次 push 自動跑：只有一台 CI 機器，整套 E2E 會讓部署排在後面等。改成「工人只跑改到的、合併前跑整套、每晚對正式站全掃」，代價是單一 push 不保證跑過完整 E2E",
          "部署後要清 Cloudflare 的頁面快取，清完第一個訪客一定要回桌機拿（約 0.9 秒，命中快取約 0.46 秒），所以部署完再花一點 CPU 在背景把每頁打一次",
        ],
        results: [
          "部署不停站：2026-12-02～12-08 的 54 次部署，53 次成功，其中 52 次由前門無縫切換、1 次前門不能用而自動改用重啟換槽；唯一失敗的那次卡在型別檢查，線上完全沒動",
          "改前每次部署停 3.5～4.7 秒、一天 30～47 次 → 改後 0 秒。切換時壓測 7,124 個請求 0 失敗；前門多出來的延遲首頁 p50 約 1.35 毫秒",
          "一次部署從開始到完成中位數 85 秒（最近 52 次，57～190 秒），其中 build＋型別檢查中位數 64 秒；這段時間線上照常服務",
          "可用率：watchdog 每 5 分鐘記一筆，2026-11-21～12-08 共 4,799 筆，本機與外網都是 99.90%（各 5 筆失敗，約 25 分鐘）",
          "1,948 項單元測試（210 個檔）、1,004 項 Playwright E2E（87 支，含 axe 無障礙、CSP、320px 不能左右滑）",
          "每日加密異地備份；2026-11-23 第一次還原演練通過（從 GitHub 重新下載、解密，21 個檔案跟本機備份逐檔相同），之後每 90 天自動再演練一次",
        ],
      },
      intro:
        "這個網站本身。沒有租雲端主機，跑在家裡的桌機（i7-12700 + RTX 3070）上；家用網路封鎖了對外的 80／443 port，所以用 Cloudflare Tunnel 從桌機往外連。網頁之外，重點是「一個人維運」需要的自動化：部署、監控、告警、備份都不需要人守在旁邊。下面 6 張圖依序是整體架構、一個請求怎麼被回應、push 之後的部署流程、平常怎麼開發、出事時怎麼被發現，以及訪客統計的資料怎麼流——每張圖都對應 repo 裡真的腳本。",
      architectureCaption:
        "實線是請求與資料的方向，虛線是只在特定時候才發生的（部署時才開的另一槽、watchdog 的巡檢、雲端監控）。Cloudflare 快取得到的頁面根本不會回到桌機；回到桌機的請求全部先經過前門，由前門轉給「上線中的那一槽」。",
      sections: [
        {
          heading: "架構",
          headingEn: "Architecture",
          body: [
            "訪客 → Cloudflare（DNS、HTTPS、WAF、靜態頁快取）→ Cloudflare Tunnel → 桌機上的前門 scripts/server.js（port 3000）→ 上線中那一槽的 Next.js 16 子行程",
            "前門是自己寫的 Node.js server：請求 log、未過濾流量、404 統計、回應時間、維修模式、自家雷達的輪詢都在這一層，只有一個 process 寫這些檔案，換槽也不會中斷。Next 子行程只聽本機的隨機 port，跟前門之間的 IPC 一斷就自己結束——以前發生過「外層 process 被停了、子行程還佔著 port」導致全站白畫面，這個設計就是為了不讓它再發生",
            "開機由 Windows 工作排程器啟動，不用登入。踩過的坑：網站每 3 天準時掛一次，比對記憶體 log 排除了 memory leak，最後查到是工作排程器預設「執行超過 72 小時就強制停止」",
            "資料不需要資料庫伺服器：即時數字、統計是 data/ 底下的 JSON 檔，站長後台的待辦與紀錄是 SQLite（Node 內建的 node:sqlite，不用裝套件）。程式在乾淨副本 .live 裡，資料、log、設定檔留在正式站資料夾，部署換程式不會動到資料",
            "本地 AI 問答跑在同一台桌機的 Ollama（小型 Gemma 模型＋embedding 做語意搜尋），問題不會送到外部的 AI 服務",
            "首頁四個區塊都是 Server Component，只有打字效果、3D 背景、作品篩選這類小互動才送 JavaScript 到瀏覽器；Hero 的 3D 背景用 Three.js + React Three Fiber，只在桌機寬度載入，手機完全不下載",
          ],
          links: [{ href: "/blog/task-scheduler-72-hours" as Route, label: "網站每 72 小時準時掛掉 →" }],
        },
        {
          heading: "請求與渲染",
          headingEn: "Rendering",
          diagram: {
            title: "一個請求怎麼被回應",
            caption:
              "由上往下讀：先看 Cloudflare 有沒有快取，再看這條路由在 build 時被標成哪一種。即時頁不會等資料：外殼先送出去，資料從 live-cache 拿到後再串流補進來。虛線是部署時才發生的事：清快取、再預熱。對應的程式：Next.js 16 Cache Components、src/lib/live/live-cache.ts、scripts/cloudflare-config.ps1。",
            chart: `flowchart TD
  A["請求進來"] --> B{{"Cloudflare<br/>有快取嗎？"}}
  B -->|"有：靜態頁"| C["邊緣直接回<br/>不經過桌機"]
  B -->|"沒有"| D["Tunnel → 前門<br/>→ Next.js"]
  D --> E{{"這條路由<br/>build 時標成？"}}
  E -->|"靜態"| F["build 時畫好的<br/>HTML"]
  E -->|"API"| N["每次即時算"]
  E -->|"外殼＋串流"| G["先送靜態外殼<br/>＋Suspense 載入框"]
  G --> H["await connection()<br/>之後才讀資料"]
  H --> I{{"live-cache<br/>還新鮮？"}}
  I -->|"是"| J["記憶體裡的資料"]
  I -->|"過期"| K["抓外部 API<br/>同時只抓一次"]
  K -->|"失敗"| L["給上次成功的<br/>標成舊資料"]
  J --> M["數字串流<br/>補進外殼"]
  K -->|"成功"| M
  L --> M
  P["部署切到新版"] -.-> Q["清頁面快取<br/>保留 /_next/static"]
  Q -.-> R["照 sitemap<br/>背景預熱"]`,
          },
          body: [
            "每條路由在 build 輸出都標得出類型：○ 完全靜態（文章、作品頁）、◐ 靜態外殼＋串流（雷達這類即時頁）、ƒ 每次即時（API）。即時 API 一定要是 ƒ——部署前看一眼 build 輸出，就知道有沒有東西被凍住",
            "即時頁照同一個模式寫：外殼＋<Suspense>，內容元件第一行 await connection()，現在時間要在那之後才讀。為什麼這麼囉嗦：同步讀檔的 API 沒先等 connection()，build 時跑一次結果就被凍住，之後數字永遠不變、也不會報錯；不存在的網址會回 200；快取函式裡失敗回 null 會被快取起來——所以現在失敗一律丟例外",
            "外部 API（交通部 TDX、天氣、匯率、空氣品質、機場看板）走自己寫的 live-cache：存在伺服器記憶體、過期才重抓、同一時間只抓一次，對方掛了就給上次成功的資料。踩過的坑：頁面跟 API route 是分開打包的，各自 import 會各有一份快取，同一筆資料抓兩次、吃兩倍的共用額度；後來掛到 globalThis 讓兩邊共用同一張表",
            "Cloudflare 照 Next.js 送的 Cache-Control 快取：靜態頁存在邊緣，/api/、/stats、給 AI 讀的 Markdown 版不快取。部署後清掉頁面快取，但保留 /_next/static：還拿著舊版 HTML 的訪客，要的是舊版的 JS 檔，那些檔案還在邊緣；邊緣沒有的，前門也會從上一槽的資料夾補給它",
            "清完快取，第一個訪客一定要回桌機拿（約 0.9 秒，命中快取約 0.46 秒），所以部署完在背景照 sitemap 每頁打一次預熱；新版在切換之前也先在本機預熱一輪（實際紀錄：790 頁約 9 秒），訪客不會碰到冷的新版",
          ],
          links: [{ href: "/blog/nextjs-cache-components-traps" as Route, label: "Cache Components 三個不會報錯的坑 →" }],
        },
        {
          heading: "部署",
          headingEn: "Deploy",
          diagram: {
            title: "CI/CD 部署流程",
            caption:
              "從 push 到上線全自動，平常 1～3 分鐘。六角形是判斷點。每一個「失敗」都會走到「中止」——那時新版還沒接到任何請求，線上照舊是上一版；唯一會在切換之後才發現的問題（部署健檢沒過），走 rollback 瞬間切回還開著的舊版。對應的程式：.github/workflows/deploy.yml → scripts/deploy.ps1、scripts/frontdoor-ctl.js。",
            chart: `flowchart TD
  P["git push 到 main"] --> GA{{"只改了 *.md<br/>.claude/ docs/？"}}
  GA -->|"是"| SK["不部署"]
  GA -->|"否"| R["self-hosted runner<br/>一次只跑一個<br/>寫部署鎖"]
  R --> LV[".live 乾淨副本<br/>checkout origin/main"]
  LV --> I{{"lockfile<br/>有變嗎？"}}
  I -->|"有"| IN["停站<br/>pnpm install"]
  I -->|"沒有"| RD["Mermaid 圖<br/>畫成 SVG"]
  IN --> RD
  RD --> B["build 到<br/>沒上線的槽"]
  B -->|"失敗"| BC["清這槽快取<br/>重 build 一次"]
  BC -->|"還是失敗"| FAIL["中止，線上沒動<br/>寄失敗信"]
  BC -->|"成功"| TS
  B -->|"成功"| TS["型別檢查<br/>TypeScript 7"]
  TS -->|"失敗"| FAIL
  TS -->|"通過"| AC["前門 activate<br/>開好 → 健檢<br/>→ 預熱 → 切換"]
  AC -->|"新版健檢沒過"| FAIL
  AC -->|"前門不能用"| RST["退路：重啟換槽<br/>停幾秒"]
  AC -->|"切換成功"| CC["清 Cloudflare<br/>頁面快取"]
  RST --> CC
  CC --> VD{{"部署健檢<br/>首頁＋JS"}}
  VD -->|"沒過"| RB["rollback<br/>瞬間切回、寄信"]
  VD -->|"通過"| CM["commit<br/>舊版做完再關"]
  CM --> FD{{"前門程式<br/>有改？"}}
  FD -->|"有"| RS["重啟前門<br/>再健檢"]
  FD -->|"沒有"| AF["背景：預熱<br/>320px 檢查<br/>通知搜尋引擎"]
  RS --> AF
  AF --> GEN["產生檔自動 commit<br/>skip ci"]`,
          },
          body: [
            "push 到 main → GitHub Actions 的 self-hosted runner（就在同一台桌機）→ scripts/deploy.ps1。手動部署也呼叫同一支，兩邊不會慢慢長歪。只改 *.md、.claude/、docs/ 的 push 不部署；同時只跑一個部署，排隊的只留最新一個——腳本一開始就抓 origin/main，最新那次一定包含前面所有 commit",
            "套件有沒有變，比的是「lockfile 的雜湊」跟「上次成功安裝時記下的雜湊」，不是 pull 前後有沒有變——曾經 pull 回報已是最新，舊判斷就跳過安裝、build 失敗。要安裝的話必須先停站：Windows 會鎖住執行中 process 載入的原生模組，直接裝會 EPERM，或裝出新舊混雜的 node_modules",
            "build 到沒上線的那一槽，線上照常服務。為了變快保留了 Turbopack 的編譯快取，結果有一次桌機滿載、postcss 子程序逾時，快取壞掉，之後連續 9 次部署都在同一個錯誤失敗——失敗不換槽，每次都讀到同一份壞快取。現在 build 失敗會先清掉這一槽的快取、從頭再 build 一次",
            "型別檢查不用 next build 內建的（走 TypeScript 6，要 88 秒），改在 build 之後用 TypeScript 7 原生版跑，約 6 秒；有人繞過 commit 前的檢查也上不了線。2026-12-08 唯一一次失敗的部署就是在這一步擋下來的",
            "切換交給前門：新版開好 → 健檢（首頁 200、首頁引用的 JS 檔 200）→ 預熱 → 才把新請求送過去。部署腳本再做一次健檢：沒過就 rollback，瞬間切回還開著的舊版、清快取、寄信；過了就 commit，舊版等手上的請求跑完（最多 60 秒）再關。部署腳本中途當掉沒有下指令的話，前門 15 分鐘後自己 commit，不會兩版一直同時開著吃記憶體",
            "前門自己的程式有改就重啟前門：部署只換 Next 那一槽，前門是長駐的 process，不重啟就一直跑舊的——曾經有一個安全修正推上去 33 分鐘都沒生效，就是這個原因。現在前門開機時記下自己載入了哪些檔案、雜湊是多少，部署時比對磁碟，有變才重啟",
            "成功之後在背景做：照 sitemap 預熱邊緣快取、對正式站跑一輪 320px 溢出檢查、網站內容有變就通知 IndexNow 並重新提交 sitemap、檢查 Cloudflare 設定有沒有被改掉；架構圖 SVG、履歷 PDF 有變就自動 commit，訊息帶 [skip ci]，不會再觸發一次部署",
            "失敗信附上這次部署的 log 尾巴，收信就看得到卡在哪；之後第一次成功的部署寄一封「已恢復」",
          ],
          links: [
            { href: "/blog/zero-downtime-deploy-front-door" as Route, label: "部署不用再停站：前門的做法與壓測 →" },
            { href: "/blog/vscode-locks-next" as Route, label: "為什麼是兩槽輪流，而不是改名 →" },
            { href: "/blog/deploy-from-clean-worktree" as Route, label: "改在乾淨副本裡 build →" },
            { href: "/blog/turbopack-cache-poisoned-deploy" as Route, label: "壞掉的快取讓部署連續失敗 9 次 →" },
          ],
        },
        {
          heading: "開發流程",
          headingEn: "Development workflow",
          diagram: {
            title: "開發流程：從需求到上線",
            caption:
              "每件事一個 worktree、一個 session，檔案不重疊。最花資源的兩步——build 與 E2E——都要排隊拿名額，部署永遠優先。工人只跑跟自己改動有關的測試，整套留給總機合併時跑一次。對應的程式：git worktree、scripts/test-server.js（測試站與排隊）。",
            chart: `flowchart TD
  U["站長提出需求"] --> M["總機 session<br/>拆工作、派工"]
  M --> W["工人 session<br/>Claude Code<br/>一件事一個 worktree"]
  M -.->|"機械小改"| CP["Copilot CLI<br/>只改 worktree"]
  M -.->|"第二意見"| GM["Gemini<br/>審 diff、看截圖"]
  W --> TS["test-server.js<br/>port 3200～3299<br/>暫存 data／logs"]
  TS --> Q{{"build／E2E<br/>名額"}}
  Q -->|"部署中或額滿"| WT["排隊<br/>部署優先"]
  WT --> Q
  Q -->|"輪到了"| E["e2e --changed<br/>只跑相關 spec"]
  E --> C["commit 前<br/>oxlint → ESLint<br/>＋全專案 tsc"]
  CP --> C
  C --> MG["總機合併<br/>跑整套 E2E"]
  GM -.-> MG
  MG --> PU["git push<br/>origin HEAD:main"]
  PU --> DP["觸發部署<br/>（上一張圖）"]
  NS["每晚 03:00～06:00<br/>正式站全站掃描"] -.->|"有問題寄信"| M`,
          },
          body: [
            "寫程式一律在 git worktree：正式站資料夾裡被 git 追蹤的檔案，用編輯工具改會被擋下；只有 push 的程式碼會上線。為什麼這麼嚴：好幾個 session 都在同一個資料夾改的時候，發生過 commit 夾帶別人的檔案、部署明明沒有新 commit 卻 build 失敗",
            "AI 分工：一個「總機」session 接需求、拆工作，派給工人 session（Claude Code），驗收後合併、推上線；逐處改字、改測試斷言這類機械小改動交給 GitHub Copilot CLI，只開讀寫檔的工具、限定在 worktree 裡；Gemini 當第二意見——合併前分段審 diff、看改前改後的截圖，只讀不改。誰做到哪、測試排到第幾，在後台 /admin/workers 用手機就看得到",
            "驗證不碰正式站：scripts/test-server.js 自動挑 3200～3299 的空 port、build 到自己的資料夾、data 與 logs 用暫存資料夾，預設 2 小時後自己關。port 3000 是正式站、3100 留給 CI。以前大家各自手動 build＋起站，port 跟 build 資料夾撞在一起，還有測試站被丟到背景後開了一個多小時沒人關",
            "排隊：build 同時只跑 1 台；E2E 名額照 CPU 算（20 執行緒的桌機＝3 台），輪到時再量一次負載，CPU 太忙就再等一輪；有部署在跑就不開始新的。卡住的 E2E（底下的 Playwright 早就不在了卻一直佔名額）會被自動放行",
            "只跑改到的：工人跑 e2e --changed（照對照表挑相關的 spec＋smoke），掃整份 sitemap 的三支測試平常只抽樣；整套約 1,000 項留給總機合併後跑。每個工人都跑整套的話，全部會卡在排隊",
            "防呆：commit 前 lint-staged（oxlint → ESLint）＋全專案型別檢查；危險操作（手動砍 node、碰 CI 的 port、建立維修旗標）由 Claude Code 的 hook 擋下；session 結束時，有沒 push 的 commit、或在正式站資料夾留下沒 commit 的檔案，也會被擋",
            "每晚 03:00～06:00 對正式站每一頁完整掃一次（CSP、無障礙、320px 寬不能左右滑），白天抽樣漏掉的晚上補，有問題寄信",
          ],
          links: [
            { href: "/blog/multiple-ai-sessions-one-folder" as Route, label: "好幾個 AI session 擠同一個資料夾的後果 →" },
            { href: "/blog/e2e-faster-sampling-nightly-full" as Route, label: "E2E 只跑改到的、每晚全掃 →" },
          ],
        },
        {
          heading: "維運",
          headingEn: "Operations",
          diagram: {
            title: "監控與告警",
            caption:
              "watchdog 是一輪依序檢查的腳本：先看本機、本機正常才看外網，接著是其他檢查、每日備份和每 90 天的還原演練（都是「到期了才真的跑」）。所有告警都經過同一個寄信函式，同一件事在冷卻時間內只寄一封。標 ① 的前門與標 ③ 的 GitHub 雲端監控，是 watchdog 之外的另外兩層。對應的程式：scripts/watchdog.ps1（每 5 分鐘一輪）、backup.ps1、restore-drill.ps1、.github/workflows/uptime.yml。",
            chart: `flowchart TD
  FD["① 前門<br/>子行程掛了<br/>原地重開"]
  T["② 工作排程器<br/>每 5 分鐘跑 watchdog"] --> H{{"localhost 健檢<br/>首頁＋JS"}}
  FD -.->|"前門整個掛了"| H
  H -->|"失敗"| RS["重啟網站"]
  RS --> M1["寄信：已恢復<br/>或救不回來"]
  H -->|"正常"| E{{"經 Cloudflare<br/>打首頁＋/api/"}}
  E -->|"連兩輪失敗"| M2["寄信：疑似<br/>Tunnel 斷線"]
  E --> O["其他檢查<br/>runner · 前門版本<br/>沒上線的 push<br/>伺服器錯誤<br/>硬體 · 雷達"]
  O -->|"超過門檻"| M3["各自的告警信"]
  O --> BK{{"超過 24 小時<br/>沒備份？"}}
  BK -->|"是"| B1["另一顆硬碟 30 份<br/>＋AES-256 加密<br/>推到 GitHub"]
  BK --> DR{{"超過 90 天<br/>沒演練？"}}
  DR -->|"是"| B2["從 GitHub 下載<br/>解密、逐檔比對<br/>SHA256"]
  M1 --> CD["寄信函式<br/>冷卻時間內<br/>同一件事只寄一封"]
  M2 --> CD
  M3 --> CD
  B2 -->|"結果"| CD
  GH["③ GitHub 雲端<br/>每 10 分鐘從外面打<br/>連 3 次失敗"] --> IS["開 issue＋寄信<br/>恢復自動關"]`,
          },
          body: [
            "watchdog 每 5 分鐘：先打 localhost 的首頁和它引用的 JS 檔（跟部署健檢同一份檢查）；不正常就重啟網站，救回來寄一封「曾無回應，已恢復」，救不回來寄「網站掛了」",
            "本機正常才從外網經 Cloudflare 打一次，連續兩輪都失敗才寄信——曾經 Tunnel 只是慢了一分鐘，一輪失敗就寄了「掛了」＋「恢復」兩封。還要多打一次一定不快取的 /api/：首頁跟 JS 都是 Cloudflare 快取回的，Tunnel 斷了也照樣 200，只看首頁會一直以為是好的",
            "一起巡的還有：CI runner 是不是真的活著（曾經工作排程器顯示就緒、process 其實已經死了，push 都不會部署）、push 上去的 commit 有沒有超過 20 分鐘還沒上線（runner 在 CPU 滿載時漏接工作，部署腳本根本沒跑，失敗信也不會寄）、前門跑的程式是不是上線的版本、伺服器端錯誤、主機硬體、自家雷達",
            "寄信有冷卻：同一件事在冷卻時間內只寄一封（網站類預設 1 小時，雷達離線 24 小時），恢復時寄一封；狀態用檔案記，所以每 5 分鐘跑一次也不會洗信箱。重開機後另外寄一封「停了多久、怎麼停的」",
            "每日備份不在 git 裡的設定、憑證與資料庫：另一顆實體硬碟保留 30 份；另外整包用 AES-256 加密推到 GitHub 私有 repo，整台桌機壞掉或失竊時靠這份。備份沒還原過等於沒有，所以每 90 天自動照「整台壞掉」的情境演練：從 GitHub 重新下載（不用本機那份）、解密、跟本機最新備份逐檔比 SHA256，成功失敗都寄信",
            "桌機以外的監控：GitHub 的雲端機器每 10 分鐘從外面打首頁，間隔 20 秒試 3 次都失敗才算掛，自動開 issue 通知，恢復時自動關掉；維修頁是故意的 503，不算掛",
            "主機本身的硬體紀錄：前門每 60 秒取樣 CPU、RAM、GPU、硬碟，超過門檻而且持續一段時間才寄信（例如 RAM 92% 以上持續 10 分鐘）",
            "維修模式：一行指令讓網站顯示維修頁，watchdog 跟外部監控都不會誤判成當機；開超過 12 小時會寄信提醒",
          ],
          links: [
            { href: "/blog/tunnel-down-four-days" as Route, label: "網站斷了 4 天沒人發現 →" },
            { href: "/blog/host-hardware-log" as Route, label: "主機硬體紀錄怎麼做 →" },
          ],
        },
        {
          heading: "訪客統計",
          headingEn: "Analytics",
          diagram: {
            title: "訪客統計的資料流",
            caption:
              "三個來源各記各的：瀏覽器送回來的只算真人、前門記的每個請求都算、Cloudflare 的是邊緣的總量。全部只存次數，最後由同一支程式算成公開的 /stats、日報，以及週報月報信。對應的程式：scripts/server.js（前門）、API route、src/lib/stats/。",
            chart: `flowchart TD
  BR["瀏覽器執行了 JS<br/>造訪 · Web Vitals"] -->|"只送分類與數值"| AP["/api/visitor-stats<br/>/api/web-vitals"]
  RQ["每一個請求<br/>含不跑 JS 的爬蟲"] --> FD["前門 server.js<br/>流量 · 404 · 回應時間"]
  CF["Cloudflare<br/>Analytics API"] -->|"每小時"| CD["每日流量"]
  AP --> D[("data/*.json<br/>只存次數<br/>不存 IP、不用 cookie")]
  FD --> D
  CD --> D
  D --> RP["lib/stats/reports.ts"]
  RP --> P1["/stats<br/>訪客分析"]
  RP --> P2["/reports<br/>日報"]
  RP --> P3["週報、月報信"]`,
          },
          body: [
            "兩本帳分開記：「造訪」只算真的執行了 JS 的瀏覽器（版面裡的小元件主動回報）；「未過濾流量」由前門對每個請求計數，才數得到 AI 爬蟲、搜尋引擎、掃描器。為什麼要分：最早只看 User-Agent 有沒有寫 bot，擋不住偽裝成瀏覽器的掃描器，訪客國家裡混進了一筆假的",
            "只存分類後的次數：頁面只留路徑（看起來不像本站路由的一律算「其他」）、來源只留網域、裝置與瀏覽器從 User-Agent 粗分成幾類，User-Agent 本身不存；新舊訪客由瀏覽器自己記，伺服器只收到「是／否」。不存 IP、不用 cookie，也就不需要 cookie 同意視窗",
            "真實訪客的 Web Vitals、404、回應時間、Cloudflare 每日流量各寫一份 JSON；公開的 /stats、/reports 日報，以及每週一、每月 1 號寄出的週報月報，都從同一份資料、同一支程式算出來，數字不會對不上",
            "自己的工具不算：外部監控、預熱這些自己的工具帶著自己的 User-Agent，不算進流量統計；本機工具（預熱、320px 檢查）成功的請求也不寫進 server log，但條件多一個「本機直連、沒經過 Cloudflare」——只看 User-Agent 的話，誰都能偽造來藏自己的請求",
          ],
        },
        {
          heading: "會看狀態的網站圖示",
          headingEn: "Status-aware favicon",
          body: [
            "分頁上的圖示是一個終端機視窗，視窗的顏色就是網站現在的狀態",
            "靛藍：正常運作｜琥珀：維修中｜紅：頁面出錯｜綠：在自己電腦上開發中（一眼分得出是本機還是正式站）",
            "右上角的點是新功能指示燈：平常是白的，新功能剛上線時亮成櫻花粉（部署時看到新功能的 commit 自動亮起，12 小時後熄掉）",
            "同一份 SVG 產生所有尺寸：分頁、手機主畫面、favicon.ico，小尺寸另外畫一版簡化的，16px 也看得清楚",
          ],
        },
        {
          heading: "效能與品質",
          headingEn: "Quality",
          body: [
            "拿掉動畫函式庫（改用 CSS、原生 <dialog>、React View Transitions）並改成 Server Components：2026-11 改版時手機首頁 JavaScript 從 225 KB 降到 170 KB。之後功能一直加，2026-12-08 在 390px 寬實測手機首頁載入 24 個 JS 檔、傳輸 252 KB",
            "作品頁的 Mermaid 圖在部署前用 Playwright 預先畫成 SVG（亮色、暗色各一份），2026-11 做的時候作品頁 JavaScript 從 2.8 MB 降到 565 KB。這一頁有 6 張圖，同樣全部預先畫好，瀏覽器不用下載 mermaid；手機上太寬的圖縮到八成就停，改成在圖框裡左右滑，字才不會小到看不見",
            "Content-Security-Policy 正式開啟，被擋的資源自動回報。開的當天就抓到 Cloudflare 自己在邊緣插進頁面的統計 script——本機、curl、自動測試都看不到它",
            "320px 寬的每一頁都不能左右滑：每次部署成功後，在背景對正式站每一頁跑一輪，有溢出就寄信",
            "Tailwind v4 踩過的坑：主題變數用方括號寫（bg-[--accent]）會編譯成無效的 CSS，按鈕在淺色模式整個透明。現在一律用小括號，文件裡示範的錯誤寫法也排除在樣式來源之外",
            "Vitest 單元測試 1,948 項＋Playwright E2E 1,004 項（axe 無障礙、sitemap 每頁 200、CSP 違規、320px 溢出）；雙語版的英文頁看得到的地方只要出現漢字，測試就會擋下",
          ],
          links: [
            { href: "/blog/csp-cloudflare-injected" as Route, label: "CSP 抓到 Cloudflare 插進來的 script →" },
            { href: "/blog/overflow-check-after-every-deploy" as Route, label: "每次部署後的 320px 檢查 →" },
            { href: "/blog/tailwind-v4-bracket-var" as Route, label: "Tailwind v4 方括號變數讓按鈕透明 →" },
          ],
        },
      ],
      architectureDiagram: `flowchart TD
  V["訪客的瀏覽器"] --> CF["Cloudflare 邊緣<br/>DNS · HTTPS · WAF<br/>靜態頁快取"]
  GH["GitHub 雲端<br/>每 10 分鐘<br/>從外面檢查"] -.-> CF
  CF -->|"沒快取、/api/、即時頁"| T["Cloudflare Tunnel<br/>從桌機往外連"]
  subgraph PC["家裡的桌機（Windows 11）"]
    T --> FD["前門 server.js<br/>port 3000<br/>log · 統計 · 維修模式"]
    FD -->|"轉送請求"| NX["Next.js 16<br/>上線中的槽"]
    FD -.->|"部署時才開"| OLD["另一槽<br/>新版或上一版"]
    NX --> DATA[("data/<br/>JSON · SQLite")]
    NX --> AI["Ollama<br/>本地 AI"]
    FD --> RD["自家雷達<br/>（區網）"]
    WD["watchdog<br/>每 5 分鐘"] -.->|"健檢、重啟"| FD
    RUN["GitHub Actions<br/>self-hosted runner"] -->|"deploy.ps1"| OLD
  end
  NX -->|"伺服器抓＋快取"| API["外部 API<br/>TDX · 天氣<br/>匯率 · 空品"]`,
    },
  },
  {
    // 2026-11-20／21 實際除錯與上線的紀錄（後台完成紀錄、kbs-integrations 技能的雷達章節）。
    // ⚠️ 接收器在使用者家：不寫位置、雷達代碼、涵蓋範圍、離機場多近（「收得到地面滑行的飛機」也不寫，那等於說住在機場旁）
    slug: "fr24-receiver",
    thumb: "/image/projects/icons/fr24-receiver.jpg",
    icon: "📡",
    title: "Home ADS-B Receiver",
    titleJa: "自宅レーダー",
    titleZh: "自架 FR24 雷達站",
    description:
      "A self-hosted ADS-B receiver (Raspberry Pi + SDR dongle) that decodes the 1090 MHz broadcasts aircraft send out and feeds Flightradar24. Its live status shows on this site, and a 24/7 YouTube live stream draws the aircraft on a map around Kaohsiung — with no receiver marker, no range rings.",
    descriptionZh:
      "樹莓派＋SDR 電視棒，自己接收飛機在 1090 MHz 廣播的 ADS-B 訊號，解碼後分享給 Flightradar24。即時狀態（現在幾架、今天幾架、航空公司）接到本站；另外做成 YouTube 24 小時直播，在高雄周邊地圖上畫出飛機即時位置，但不標接收器、不畫距離圈。",
    tags: ["Raspberry Pi", "ADS-B", "SDR", "Node.js", "PowerShell"],
    highlight: "Decoded messages: 0 → 6,663 in 41 minutes after tuning the gain",
    highlightZh: "調整增益後，解碼從一則都沒有 → 41 分鐘 6,663 則",
    status: "完成",
    period: { zh: "2026/11 起", en: "Since November 2026" }, // 2026-11-20／21 除錯上線
    relatedPosts: ["diy-adsb-receiver-raspberry-pi-rtl-sdr", "raspberry-pi-radar-keeps-disappearing", "radar-live-stream-delayed-positions", "radar-live-phone-viewers", "radar-ai-daily-report-numbers-by-code"],
    // 2026-11-25 圖：/radar 的每小時分布、近 30 天、航空公司（真實資料；頁面本來就公開，沒有位置）
    image: "/image/projects/cover/fr24-receiver.webp",
    isPersonal: true,
    live: { href: "/radar", label: "看即時狀態 · Live Status" },
    detail: {
      // 2026-12-09 擴寫成完整案例（照 kbs0830-web 的格式：多張圖、每張對應真的程式）。
      // 每張圖對應：scripts/lib/radar.js（輪詢與彙總）、radar-live.js（直播座標）、radar-flights.js（每一架次 CSV）、radar-health.js（SSH 健康檢查）、
      // scripts/watchdog.ps1 的雷達段、src/features/radar/components/RadarLiveScreen.tsx。數字出處：data/radar.json（totals、每日在線率）、部落格 diy-adsb-receiver-*。
      // ⚠️ 圖與文字都不畫接收器、不寫位置／行政區／離機場多遠／涵蓋範圍或最遠距離／雷達代碼（kbs-integrations 技能的隱私清單）
      caseStudy: {
        problem: "飛機會持續用 1090 MHz 廣播自己的位置、高度跟航班代碼（ADS-B）。想在家自己接收這些訊號、分享給 Flightradar24，並把即時狀態接到網站上——但接收器在自己家，網站不能透露它的位置。",
        decisions: [
          {
            what: "Pi24 映像＋DVB-T 電視棒",
            why: "樹莓派加一支電視棒當 SDR 接收器，Flightradar24 的 fr24feed 內建 dump1090 解碼，成本低、資料直接分享出去。",
          },
          {
            what: "網站只在區網讀兩份 JSON、只存彙總",
            why: "狀態資料裡的 Flightradar24 分享金鑰跟內網 IP 不存也不出去；網站每 2 秒讀一次，只留現在／今天／最多同時幾架、航空公司、機型跟在線率。",
          },
          {
            what: "統計頁只放數字；地圖只在直播畫面，而且不以接收器為中心",
            why: "把收到的飛機位置畫出來，圓心就是接收器。所以 /radar 只放數字；直播畫面的地圖固定在高雄周邊、不畫距離圈、不標接收器、不算涵蓋範圍，位置粗化到約 100 公尺。全站唯一回座標的 API 對外延遲 5 分鐘，直播畫面帶金鑰才拿得到即時位置。",
          },
          {
            what: "每一架次的完整紀錄只給站長，研究版用欄位白名單",
            why: "2026-12-03 起每小時匯出每一架次的 CSV（首次／最後時間、高度範圍、機型、對上的時刻表班號）。但起降地、最低高度、飛機識別碼、逐點航跡都可能推回接收器的位置，所以完整版只在站長後台；學校帳號登入才能下載的研究版只留白名單欄位、時間只到分鐘；有座標的航跡點檔只給站長、只留 30 天。",
          },
          {
            what: "異常也納入監控",
            why: "離線超過 15 分鐘，或白天 2 小時一架都沒收到，就寄信通知；接收器回報 shutdown 也算離線。樹莓派本身的溫度、供電、記憶卡每 15 分鐘用 SSH 讀一次，放在站長後台；每週、每月報表也有一段雷達統計。",
          },
        ],
        tradeoffs: [
          "統計頁沒有航跡地圖，地圖只在直播畫面；直播能做到即時，是用「接收器在哪不說、不畫距離圈、公開的座標 API 延遲 5 分鐘」換來的",
          "樹莓派 3 用一般的 micro-USB 電源時會供電不足，系統記錄到低電壓警告後整台斷線，要換成官方電源",
          "接收器放在家裡、走 Wi-Fi，偶爾會斷線，在線率不會是 100%。單次讀取失敗、30 秒內恢復的仍算在線，代價是真的斷線時畫面晚 30 秒才改成離線；換到的是直播畫面不會一直閃「接收器暫時離線」",
        ],
        results: [
          "剛架好時每分鐘約 100 萬個疑似訊號一則都解不出來；查出是增益開到最大、雜訊蓋過訊號，設成 40 後 41 分鐘解出 6,663 則訊息、21 架飛機",
          "位置解碼 1,021 次、0 次失敗",
          "2026-11-21～12-09 共 19 天，累計收到 2,919 架次（每天不重複的飛機加總，同一架隔天再來算第二次），最多同時 7 架；12-02～12-08 每天的在線率 99.5～99.9%",
          "即時狀態、每小時分布、近 30 天、航空公司跟機型統計都接到網站的 /radar，也有公開 API 與 MCP 工具",
          "做成 YouTube 24 小時直播畫面：每 2 秒讀一次接收器、canvas 畫地圖與飛機；沒有飛機時輪播小港時刻表、METAR 天氣電報與近三天統計",
        ],
      },
      intro:
        "家裡自己架的航空雷達。飛機會一直用 1090 MHz 廣播自己的位置、高度和航班代碼（ADS-B），樹莓派接一支 SDR 電視棒就收得到，解碼後即時分享給 Flightradar24。飛行紀錄頁記的是我自己搭過的航班，這台收的是從頭上飛過的。下面 4 張圖依序是整體架構、一次讀取的資料分給誰（每一份留下哪些欄位）、出事時怎麼被發現，以及直播畫面怎麼畫——圖裡不畫接收器的位置，也沒有任何距離或涵蓋範圍。",
      architectureCaption:
        "實線是資料的方向，虛線是定時的檢查。網站伺服器只在區網讀接收器，讀到的東西分成三份：只有數字的統計、只留 20 分鐘的直播位置、只給站長的每一架次紀錄。三份留下的欄位不一樣，下一張圖有細節。",
      sections: [
        {
          heading: "架設",
          headingEn: "Setup",
          body: [
            "樹莓派（Flightradar24 的 Pi24 系統）＋ DVB-T 電視棒當 SDR 接收器",
            "fr24feed 負責解碼（dump1090）並把資料送到 Flightradar24",
            "區網內開放兩份 JSON：接收器狀態、目前收到的飛機清單——本站就是從這裡讀資料",
          ],
        },
        {
          heading: "除錯：從一則都收不到開始",
          headingEn: "Troubleshooting",
          body: [
            "剛架好時：連得上 Flightradar24、接收器也在跑，但每分鐘約 100 萬個疑似訊號一則都解不出來，雜訊 -31 dBFS",
            "原因是增益沒設、預設開到最大，雜訊把飛機訊號蓋掉；設成 --gain 40 後雜訊降到 -37 dBFS",
            "重開後 41 分鐘解出 6,663 則訊息、21 架飛機，位置解碼 1,021 次、0 次失敗",
            "改設定重啟時，軟體卡在「關到一半」半小時：Flightradar24 那邊照樣顯示已連線，網頁上的重啟按鈕也沒反應，只能拔電重開——後來把這種狀況加進自動監控",
          ],
        },
        {
          heading: "接到網站",
          headingEn: "On this site",
          diagram: {
            title: "一次讀取，資料分給誰",
            caption:
              "由上往下讀：接收器的兩份 JSON 進來，先只挑需要的欄位，分享金鑰與內網 IP 在這一步就丟掉。之後分成三條路，每條留下的欄位不同：公開統計只有數字；直播位置粗化、換掉識別碼，公開版延遲 5 分鐘；每一架次的紀錄只給站長，研究版再用白名單挑欄位。對應的程式：scripts/lib/radar.js、radar-live.js、radar-flights.js。",
            chart: `flowchart TD
  M["monitor.json<br/>接收器狀態"] --> PICK["只挑需要的欄位"]
  AC["aircraft.json<br/>收到的飛機"] --> PICK
  PICK -.->|"丟掉"| DROP["分享金鑰<br/>內網 IP"]
  PICK --> AGG["彙總<br/>applySample"]
  AGG --> PUB["幾架·航空公司<br/>機型·在線率"]
  PUB --> P1["/radar 統計頁<br/>公開 API·MCP"]
  PICK --> LIVE["直播位置<br/>粗化約 100 公尺<br/>識別碼換 HMAC"]
  LIVE --> K{{"帶直播金鑰？"}}
  K -->|"沒有"| D5["只給 5 分鐘<br/>以前的位置"]
  K -->|"有"| D0["即時<br/>只給直播畫面"]
  PICK --> REC["每一架次紀錄<br/>每小時匯出"]
  REC --> FULL["完整 CSV<br/>站長後台"]
  REC --> WL["研究版 CSV<br/>欄位白名單"]`,
          },
          body: [
            "網站的前門（scripts/server.js）每 2 秒在區網讀一次接收器的兩份 JSON；彙總寫進 radar.json，只留數字：現在／今天／最多同時幾架、每小時最多同時、航空公司、機型、在線率。/radar、公開 API 與 MCP 工具讀的都是這一份",
            "隱私：狀態資料裡的 Flightradar24 分享金鑰跟內網 IP，讀進來就丟掉，不存也不出去；統計頁不放位置、不算涵蓋範圍。「現在收到的航班」只列班號、機型、高度（四捨五入到 1,000 英尺），沒有飛機識別碼",
            "全站唯一回座標的 API 是直播畫面用的那支：座標粗化到約 100 公尺、飛機識別碼換成每次啟動重新產生金鑰的 HMAC 短碼、只留 20 分鐘；沒帶直播金鑰的請求只拿得到 5 分鐘以前的位置（2026-12-03 起），不能拿來即時追蹤",
            "每一架次紀錄（2026-12-03）：首次／最後時間、高度範圍、最高地速、機型、跟小港時刻表對上的班號，每小時整點匯出 CSV。完整版有飛機識別碼、起降地、最低高度，只在站長後台；學校帳號登入才能下載的研究版只留白名單欄位，時間只到分鐘",
            "航班號查詢（2026-12-09）：/radar 可以輸入班號，看這台雷達在記錄的 N 天中有幾天收到、最近一次是哪天。另外記一份只有「日期 → 商用航班呼號」的索引，保留 120 天、從每小時 CSV 回填 12-03 起的資料；不記時間、位置、高度，註冊號當呼號的私人機不收",
            "直播畫面：把同一份資料畫成 YouTube 24 小時直播（OBS 抓網頁），沒有飛機時輪播小港起降時刻表、機場天氣電報（另有 METAR 翻譯機小工具）與近三天統計；做法寫在部落格〈把家裡的飛機雷達做成直播畫面〉",
            "監控：離線超過 15 分鐘，或白天 2 小時一架都沒收到，就寄信通知；每週的維運週報也有一段雷達統計",
          ],
        },
        {
          heading: "硬體與穩定性",
          headingEn: "Hardware & reliability",
          diagram: {
            title: "雷達出事怎麼被發現",
            caption:
              "上半是「算不算在線」：單次讀取失敗、30 秒內恢復的不算離線，直播畫面才不會一直閃；接收器回報 shutdown（卡在關到一半）一律當離線。下半是 watchdog 每 5 分鐘看一次：離線太久或白天太安靜就寄信，同一件事在冷卻時間內只寄一封，恢復時另寄一封。右下是樹莓派本身的健康檢查，只進站長後台。對應的程式：scripts/lib/radar.js、scripts/watchdog.ps1、scripts/lib/radar-health.js。",
            chart: `flowchart TD
  POLL["前門每 2 秒<br/>讀一次接收器"] --> ST{{"讀得到、有連上<br/>不是 shutdown？"}}
  ST -->|"是"| OK["在線<br/>記下這一次"]
  ST -->|"否"| G{{"上次正常<br/>在 30 秒內？"}}
  G -->|"是"| OK2["仍算在線<br/>畫面不閃"]
  G -->|"否"| OFF["離線"]
  WD["watchdog<br/>每 5 分鐘"] --> C1{{"離線超過<br/>15 分鐘？"}}
  OFF -.-> C1
  C1 -->|"是"| M1["寄信：可能原因<br/>冷卻 24 小時"]
  WD --> C2{{"白天連續 2 小時<br/>一架都沒有？"}}
  C2 -->|"是"| M2["寄信：天線或<br/>增益可能跑掉"]
  M1 --> BACK["恢復時寄信<br/>寫斷了多久"]
  SSH["SSH 每 15 分鐘<br/>溫度·供電·記憶卡"] --> ADM["站長後台"]`,
          },
          body: [
            "硬體：Raspberry Pi 3 Model B、走 Wi-Fi、SanDisk 16 GB 記憶卡；DVB-T 電視棒接天線。Pi 3 的供電很挑：一般 micro-USB 電源會電壓不足，系統記錄到低電壓警告後整台斷線，換成官方電源後就沒有再出現。",
            "增益：fr24feed 內建的 dump1090 預設把增益開到最大，雜訊反而蓋掉飛機訊號；改成 --gain 40 之後，解碼從一則都沒有變成 41 分鐘 6,663 則。",
            "溫度：Pi 3 沒有散熱片時開機就 68–72°C（80°C 才會降頻），所以後台會追蹤 24 小時內的最高溫。",
            "「關到一半」：系統時間在開機後被網路校時往前跳，fr24feed 會自己重啟，然後卡在 shutdown 狀態；Flightradar24 那邊照樣顯示已連線，網頁的重啟按鈕也沒用。網站現在把「接收器回報 shutdown」當成離線處理，畫面與告警都會反映。",
            "斷線除錯：把記錄（journal）改存記憶卡、關掉 Wi-Fi 省電模式，下次斷線重開後還看得到上一次開機最後發生什麼；原本記錄只放記憶體，重開就沒了。",
            "後台每 15 分鐘用 SSH 進樹莓派讀一次：溫度、供電與降頻旗標（現在欠壓、開機後曾經欠壓分開記）、記憶卡錯誤數、檔案系統狀態、fr24feed 有沒有在跑，只顯示在站長後台。",
          ],
        },
        {
          heading: "直播畫面的做法",
          headingEn: "The live stream screen",
          diagram: {
            title: "直播畫面：一個畫格怎麼畫",
            caption:
              "OBS 開的是一般網頁，畫面每 2 秒向伺服器拿一次取樣，兩筆之間自己內插、資料晚到時用速度與航向推算，所以畫格是連續的。虛線是畫面自己的保險：部署後發現版本變了、或連續 40 秒拿不到資料，就自己重新載入（OBS 的瀏覽器來源不會自己重新整理）。對應的程式：src/app/(zh)/radar/live、src/components/live/RadarLiveScreen.tsx、scripts/lib/radar-live.js。",
            chart: `flowchart TD
  OBS["OBS 瀏覽器來源<br/>開直播畫面"] --> API["座標 API<br/>帶金鑰＝即時"]
  API --> BUF["最近 8 分鐘<br/>的取樣"]
  BUF --> HAS{{"有飛機嗎？"}}
  HAS -->|"沒有或離線"| IDLE["地圖壓暗<br/>輪播時刻表<br/>METAR·近三天統計"]
  HAS -->|"有"| POS{{"這一刻有<br/>新資料嗎？"}}
  POS -->|"有"| LERP["兩筆之間內插"]
  POS -->|"沒有"| DR["用速度航向推算<br/>最多 75 秒"]
  LERP --> DRAW["canvas：貼上<br/>畫好的底圖<br/>再畫飛機"]
  DR --> DRAW
  API -.->|"版本變了"| RL["自己重新載入"]
  API -.->|"40 秒沒資料"| RL`,
          },
          body: [
            "資料：伺服器每 2 秒讀一次接收器的飛機清單，每架飛機記下位置、速度、航向，只留最近 20 分鐘；對外給的是「某個時間點的位置」，飛機識別碼換成每次啟動重新產生金鑰的 HMAC 縮短碼，座標粗化到約 100 公尺。",
            "畫面：整個畫面是一個 canvas。海岸線、縣市界、機場跑道、導航台這些不會動的東西只畫一次，之後每個畫格直接貼上去；飛機在兩筆取樣之間線性內插，資料沒來時用速度與航向推算。2560×1440、每秒 60 格都跟得上。",
            "底圖：海岸線用 Natural Earth 10m 資料裁出高雄周邊並簡化到約 700 個點（11 KB），縣市界取自 g0v 的 taiwan-atlas，機場與導航台是 OurAirports 的公有領域資料；不依賴外部地圖服務，直播才穩。",
            "沒有飛機時：地圖模糊壓暗，輪播小港起降時刻表、機場 METAR 天氣電報（附白話翻譯）、近三天統計；有飛機立刻切回。接收器的「離線」是看實際有沒有飛機來判斷，不只看回報的狀態，避免狀態卡住時畫面也卡在離線。",
            "OBS：直播用 OBS 的瀏覽器來源抓網頁。它不會自己重新整理，所以每次部署後畫面偵測到版本變了會自己重新載入；連續 40 秒抓不到資料也會自己重新載入。左邊的音量條走 OBS 內建的 WebSocket 讀混音器音量，因為 OBS 內嵌的瀏覽器不允許網頁讀麥克風。",
            "隱私規則：地圖固定在高雄周邊，不以接收器為中心；不畫距離圈、不標接收器、不算涵蓋範圍；掃描線的圓心放在高雄市區，只是氣氛。接收器的位置與雷達代碼，網站一律不寫。",
          ],
        },
      ],
      architectureDiagram: `flowchart TD
  A["飛機<br/>ADS-B 1090 MHz"] --> R["SDR 電視棒"]
  R --> P["樹莓派<br/>fr24feed"]
  P --> F["Flightradar24"]
  P -->|"區網 JSON"| S["網站前門<br/>每 2 秒讀一次"]
  S --> J1[("統計<br/>只有數字")]
  S --> J2[("直播位置<br/>只留 20 分鐘")]
  S --> J3[("每一架次紀錄<br/>站長限定")]
  J1 --> V["/radar 統計頁<br/>公開 API·MCP"]
  J2 --> L["直播畫面<br/>canvas"]
  L --> Y["OBS → YouTube 24H"]
  J3 --> AD["站長後台<br/>研究版 CSV"]
  P -.->|"SSH 每 15 分鐘"| H["健康檢查<br/>溫度·供電"]
  J1 -.->|"離線就寄信"| W["watchdog"]`,
    },
  },

  {
    slug: "election-map",
    icon: "🗳️",
    title: "Taiwan Election Map",
    titleJa: "台湾選挙マップ",
    titleZh: "台灣選舉地圖",
    description:
      "An interactive map of Taiwan's elections — mayors and magistrates, presidents, legislators, councilors, village chiefs and national referendums — down to 368 townships. Built with Python from the Central Election Commission's open data; every dataset is cross-checked against an independent total before it is drawn.",
    descriptionZh:
      "縣市長、總統、立委、議員、村里長與全國性公投的互動地圖，細到 368 個鄉鎮市區。資料來自中央選舉委員會的開放資料，用 Python 整理；每個資料集畫圖前都先和另一個層級或官方數字對過。只呈現資料，不評論。",
    tags: ["Python", "Data Viz", "SVG", "Open Data"],
    highlight: "622 county-level tallies cross-checked against township sums — every one matched",
    highlightZh: "歷屆縣市長 622 筆得票，縣市層級與鄉鎮加總完全相符",
    status: "完成",
    relatedPosts: ["election-map-open-data-pitfalls", "election-map-config-driven", "election-map-static-to-react", "election-map-population-structure", "election-map-modular-2028"],
    // 2026-11-29：封面是選舉地圖桌機截圖（2026 縣市長、台北市的歷屆時間軸），scripts/frame-project-covers.py 產生
    image: "/image/projects/cover/election-map.webp",
    imageAlt: "台灣選舉地圖的畫面：2026 縣市長的政黨版圖，右側是台北市的得票與歷屆時間軸",
    isPersonal: true,
    live: { href: "/tools/election-map", label: "開啟地圖 · Open the map" },
    detail: {
      // 2026-12-09 擴寫成完整案例（照 kbs0830-web 的格式：多張圖、每張對應真的程式）。
      // 數字出處：部落格 election-map-*（5 篇，都是實測）、public/election/meta.json、election-analysis 的 src/validate.py／update.py／export_json.py、
      // scripts/sync-election.js、scripts/build-election-pop.py、src/lib/election/、e2e/election-map.spec.ts、perf 交接紀錄（2026-12-08 正式站 LCP）。改之前先確認還是真的
      caseStudy: {
        problem:
          "選舉結果的網頁一次只看一場、一個縣市。想知道一個縣市歷屆換了幾次黨、連續執政多久，或同一個鄉鎮在不同選舉怎麼投，得自己整理。我想做成一張可以點的地圖，而且資料一定要對。做完之後問題變成第二個：2028 年總統、立委一公布，怎麼最快、最不會出錯地更新？",
        role: "個人興趣專案：資料抓取、清理、驗證、地圖與介面（含手機版）都自己做。",
        decisions: [
          {
            what: "讀網頁背後的靜態 JSON，不爬 HTML",
            why: "中選會選舉資料庫的畫面是單頁應用程式，背後是路徑規則固定的 JSON：縣市層級一個檔、鄉鎮層級每縣市一個檔。比解析表格穩定，也容易驗證。2026 還沒進資料庫，改讀計票網站的 368 個鄉鎮頁與 7,781 個村里頁。",
          },
          {
            what: "每個資料集先和另一個數字對過，再畫圖",
            why: "縣市長歷屆 622 筆得票，縣市層級要等於鄉鎮加總；2024 總統三組得票、2008 與 2024 的政黨票比例、2022 議員 910 席、當時 22 案公投的縣市加總都對過官方數字。對不起來就停下來查，才抓到 2008 年政黨票被重複計算、2004 年雲林與台東鄉鎮資料缺漏。",
          },
          {
            what: "驗證寫成每一屆都跑的腳本，不寫死年份",
            why: "原本的檢查是各個清理腳本最後的 print，而且只對兩個寫死的日期。validate.py 對每個資料集、每一屆跑同一套：縣市有效票等於鄉鎮加總、前三名得票率不超過 100%、地圖找得到每個鄉鎮、最新一屆有 22 個縣市。第一次跑就抓到中選會多了一個公投案，以及議員資料裡新北市底下混進 11 個舊高雄市的區。",
          },
          {
            what: "資料集、政黨色、輪次集中成一份設定檔，Python 與網站讀同一份",
            why: "網站裡原本有三十幾處依資料集代號分支（圖例、提示、列表、明細面板），Python 也有三處各自寫死。改成 config/datasets.json 之後，新增同類型的資料集只改設定檔；匯出時把網站那份的 SHA-1 寫進 meta.json，網站測試比對自己那份，沒同步或被手改就失敗。",
          },
          {
            what: "地圖自己畫成 SVG，邊界自己簡化",
            why: "g0v 的鄉鎮界原始檔 20 MB，用 Douglas-Peucker 簡化後只剩 469 KB（壓縮後約 100 KB）；離島放在左側小圖，點縣市會放大到鄉鎮。不依賴外部地圖服務，也不用裝地圖套件。",
          },
          {
            what: "資料切到才載入，第一張圖在 build 時就畫好",
            why: "資料是 11 個 JSON，首屏只要縣市界（42 KB）和縣市長（約 280 KB，未壓縮），其他資料集、鄉鎮界、人口都等切過去才下載。2026-12-04 在低階手機（Galaxy A21s）量到 LCP 2,744 ms，原因是要等 JSON 到了才畫得出第一張圖；改成 build 時用同一份資料、同一套算法先算好預設的地圖與結論句，HTML 一到就看得到，頁面仍是完全靜態。",
          },
          {
            what: "把「口徑」寫在頁面上",
            why: "換黨是看當選人登記的政黨欄、無黨籍不算一個政黨、縣市合併前的縣市長與議員不比較、2026 是計票網站的快照——數字相同，口徑不同，結論會不一樣。",
          },
        ],
        tradeoffs: [
          "2026 是開票後的快照，不是中選會最終公告；雲林縣長只差 173 票、花蓮縣長只差 357 票，之後可能有重新計票",
          "鄉鎮界是 2010 年版且已簡化，之後的行政區微調沒反映；離島的位置與大小是示意",
          "地圖原本是獨立的靜態前端 App，2026-11-30 改寫成站內 React 元件（深色模式、鍵盤操作、手機抽屜），代價是首頁以外多了一包約 60 KB 的元件程式碼，只在這一頁載入",
          "設定檔只管得到「同類型」的資料集：全新的類型（既不是政黨、也不是同意／不同意）還是要寫畫法；抓取與清理因為來源各不相同，仍是每個資料集一支腳本。2028 還沒有真實資料，「新增一屆不用改程式」目前只用假資料測過",
        ],
        results: [
          "6 種選舉、縣市與 368 個鄉鎮市區都能點；每個縣市與鄉鎮有歷屆時間軸（連續執政幾屆、換黨幾次）",
          "涵蓋縣市長 8 輪、總統 8 屆、立委 9 屆、議員 8 輪、村里長 5 輪、全國性公投 23 案，從 1995 到 2026",
          "找到並修掉 7 個資料與介面的坑：舊縣市代碼造成政黨票重複計算（11.7M 票變 9.78M）、2004 年缺資料、地圖物件把兩個地方併在一起、新北蓋住台北、點縣市後被對焦外框畫成的大圓蓋住；驗證腳本第一次跑又抓到漏了一案公投、新北市混進舊高雄市的區",
          "設定檔重構前先存下輸出，重構後 9 個網站 JSON 與 6 個舊靜態站檔案逐項比對完全相同；比對時還抓到「只有無黨籍的單位」領先值算錯",
          "單元測試 72 項（狀態推導、連續執政、人口統計、鍵盤導覽）、E2E 17 項（含新北蓋住台北、大圓蓋住地圖兩個回歸測試，以及手機 320px 第一屏）",
          "正式站桌機 LCP 中位數 1.5～1.8 秒（2026-12-08，Chrome、CPU 降速 4 倍、冷啟動，兩種螢幕尺寸各 3 次）",
        ],
      },
      intro:
        "把縣市長、總統、立委、議員、村里長和全國性公投做成同一張可以點的台灣地圖：先看縣市的政黨版圖或投票率，再點進鄉鎮市區，每個地方還有歷屆時間軸。資料全部來自中央選舉委員會的開放資料。下面 4 張圖依序是整體架構、資料怎麼更新與驗證、同一份設定檔怎麼讓 Python 和網站兩邊對齊，以及點一下地圖之後發生什麼。",
      architectureCaption:
        "上面是四個資料來源。選舉資料經過非公開的 Python 專案抓取、清理、驗證，通過才匯出；人口資料由本站的另一支腳本直接整理。虛線是設定檔：同一份 datasets.json 兩邊都讀。網站上的地圖不連任何外部服務，資料都是自己的靜態檔。",
      sections: [
        {
          heading: "資料與驗證",
          headingEn: "Data & checks",
          diagram: {
            title: "資料更新：一個指令，最後一定驗證",
            caption:
              "由上往下讀：先問中選會有沒有新的屆次，有才依組別重跑。驗證的三個檢查任何一個沒過，就不會匯出、網站也不會換資料；同步腳本只接受合法的 JSON，每個資料集至少要有一屆，壞了整批不動。對應的程式：election-analysis 的 src/update.py、src/validate.py，本站的 scripts/sync-election.js。",
            chart: `flowchart TD
  C["update.py --check"] --> N{{"中選會有新的<br/>屆次或案件？"}}
  N -->|"沒有"| E["不用更新"]
  N -->|"有"| G["依組別重跑<br/>總統·立委·公投"]
  G --> P["抓取 → 清理<br/>→ 匯出 JSON"]
  P --> V{{"validate.py<br/>每一屆都驗"}}
  V --> V1["縣市有效票<br/>＝鄉鎮加總"]
  V --> V2["地圖找得到<br/>每個鄉鎮"]
  V --> V3["最新一屆<br/>22 個縣市"]
  V1 --> R{{"0 個錯誤？"}}
  V2 --> R
  V3 --> R
  R -->|"否"| FIX["查原因、修清理<br/>不硬畫"]
  FIX --> P
  R -->|"是"| SY["sync-election.js<br/>合法才換"]
  SY --> CT["網站契約測試<br/>輪次·縣市數"]`,
          },
          body: [
            "來源：中選會選舉資料庫（1994–2022，開放資料集授權為政府資料開放授權條款第 1 版）與 115 年選舉計票資訊查詢網站（2026）。頁面最下面放了指定格式的顯名聲明，並寫明非官方、結果以中選會公告為準",
            "涵蓋：縣市長（1997/98–2026）、總統（1996–2024）、立委（區域 1995–2024、不分區政黨票 2008–2024）、議員（1998–2026）、村里長（2010 五都、2014–2026）、公投（2004–2026 共 23 案）",
            "驗證：縣市層級與鄉鎮加總互相對、關鍵數字對官方；差異大的（2004 年雲林、台東）不硬畫，頁面標明只有縣市層級",
            "一鍵更新：update.py --check 拿中選會的清單比對投票日，列出還沒有的屆次；更新依資料類型分組，縣市長那組四年才動一次，要另外加 --local 才跑。第一次跑 --check 就列出 2026-11-28 多了一案公投，重跑公投那組，23 案全部通過驗證",
            "議員資料的坑：同一個縣市代碼在不同年代代表不同縣市（02_000 在 2006 年以前是舊高雄市、2010 年起是新北市），反查名稱時取了排序第一個，舊高雄市的議員被標成新北市。縣市加總與鄉鎮加總都對得上、席次總數也沒變，是「地圖找得到每個鄉鎮」這條檢查抓到的",
            "2026 有 11 個村里尚未決定（9 個同票待抽籤、2 個投開票所還沒送完），不計入統計並註明",
          ],
          links: [
            { href: "/blog/election-map-open-data-pitfalls" as Route, label: "中選會開放資料，我踩到的五個坑 →" },
            { href: "/blog/election-map-modular-2028" as Route, label: "為 2028 做準備：驗證腳本第一天就抓到兩個問題 →" },
          ],
        },
        {
          heading: "一份設定，兩邊讀",
          headingEn: "One config, two readers",
          diagram: {
            title: "一份設定檔，Python 與網站兩邊讀",
            caption:
              "Python 那份是完整的設定；匯出時去掉 Python 才用的欄位（更新組別、輪次表），網站那份由同步腳本複製進來，並把它的 SHA-1 寫進 meta.json。兩個六角形是網站端的測試：設定裡的名字清單跟程式實作不一樣、或 hash 對不上，測試就失敗。對應的程式：election-analysis 的 config/datasets.json、src/export_json.py，本站的 src/lib/election/。",
            chart: `flowchart TD
  CFG["config/datasets.json<br/>Python 那份"] --> PY["update·validate<br/>build_site"]
  CFG --> EX["export_json.py<br/>去掉 Python 專用欄位"]
  EX --> WCFG["網站的<br/>datasets.json"]
  EX -->|"SHA-1"| META["meta.json"]
  WCFG --> PA["parties<br/>政黨色·簡稱"]
  WCFG --> DS["datasets<br/>類型·指標·畫面文字"]
  WCFG --> VO["vocab<br/>允許的名字"]
  PA --> SITE["網站<br/>地圖·面板·列表"]
  DS --> SITE
  VO --> T1{{"名字清單<br/>跟程式一樣？"}}
  SITE --> T1
  META --> T2{{"hash 跟網站<br/>那份一樣？"}}
  WCFG --> T2
  T1 -->|"否"| FAIL["測試失敗"]
  T2 -->|"否"| FAIL`,
          },
          body: [
            "改之前：網站裡有三十幾處依資料集代號分支的判斷（圖例說明、提示文字、列表表頭、明細面板要顯示哪些區塊），Python 也有三處各自寫死政黨顏色、更新組別、縣市長輪次",
            "現在 config/datasets.json 是唯一來源：政黨色與簡稱、每個資料集的類型、輪次規則、指標、畫面文字與面板欄位，以及更新組別與輪次。網站不去讀 Python 專案，由同步腳本把同一份複製進來",
            "設定檔表達不了「一筆記錄的第 6 欄是席次」這種形狀，所以取值方式、明細區塊仍是程式，設定用名字引用；名字清單（vocab）跟程式實作的不一致，測試就失敗",
            "怎麼確定沒改壞：重構前先存下輸出，重構後 9 個網站 JSON 與 6 個舊靜態站檔案逐項比對完全相同；網站端另外對每個資料集的每個指標畫一次地圖，確認每個提示文字沒有 undefined、NaN 或沒被換掉的大括號",
            "也用「假的 2028」測過：在真實的總統資料後面接一屆假資料，確認「上一屆」是資料裡的前一輪而不是寫死的年份、每個縣市都有顏色；頁面上的年份範圍與註記也改從 meta.json、notes.json 讀，官方資料到了刪掉一條註記就好",
          ],
          links: [{ href: "/blog/election-map-config-driven" as Route, label: "把「有哪些選舉、怎麼畫」搬進一份設定檔 →" }],
        },
        {
          heading: "地圖與介面",
          headingEn: "Map & UI",
          diagram: {
            title: "點一下地圖之後",
            caption:
              "使用者的選擇原樣保存、也寫進網址；畫面用的是每次渲染時推導出來的狀態，所以切到沒有那一年的資料集會退回最新一屆，切回來原本選的年份還在。資料集第一次用到才下載，載過留在記憶體，失敗的不留、再點一次會重試。對應的程式：src/lib/election/view.ts、loader.ts，src/components/election/。",
            chart: `flowchart TD
  U["點縣市、切資料集<br/>或改年份"] --> RAW["原始選擇<br/>寫進網址"]
  RAW --> DER["每次渲染時推導<br/>不合法就退回最新"]
  DER --> NEED{{"這個資料集<br/>載過了嗎？"}}
  NEED -->|"還沒"| L["fetch JSON<br/>載過留在記憶體"]
  L -->|"失敗"| RETRY["顯示錯誤<br/>再點一次重試"]
  L -->|"成功"| BM
  NEED -->|"載過"| BM["buildMap<br/>顏色·提示·圖例"]
  BM --> SVG["SVG path<br/>領先越多越深"]
  BM --> HL["一句結論<br/>各黨拿下幾個縣市"]
  BM --> PNL["明細面板<br/>歷屆時間軸"]`,
          },
          body: [
            "全部是原生 SVG：縣市界與每個縣市的鄉鎮界各自簡化成 path；多邊形的「洞」要一起存並用 fill-rule: evenodd，不然被選中的新北市疊到最上層時會把裡面的台北市蓋住",
            "顏色：政黨版圖（顏色越深，領先越多）、投票率、公投的同意率、老年人口占比；可以標出和上一屆不同黨的地方。填色用 color-mix 混網站的底色，深色模式不用另一套顏色",
            "歷屆時間軸：每個縣市與鄉鎮顯示連續執政幾屆、換黨幾次、每一屆的當選人與領先幅度",
            "無障礙：地圖元素可用鍵盤操作、有朗讀用的名稱；被點到的元素不用瀏覽器預設的對焦外框（它在 SVG 上會被畫成一個蓋住整張地圖的大圓），改成只在鍵盤操作時才顯示自己的描邊",
            "狀態用推導、不在 effect 裡補：切資料集時不合法的年份、指標在渲染時就換掉，不會多渲染一次、也不會閃一下錯的畫面。選取狀態寫進網址，分享出去打開就是同一張圖",
          ],
          links: [{ href: "/tools/election-map", label: "台灣選舉地圖 · 說明與資料出處" }, { href: "/tools/open-data", label: "台灣開放資料：地圖與統計總覽" }, { href: "/tools/water-hardness", label: "自來水硬度地圖" }, { href: "/tools/kaohsiung-accidents", label: "高雄交通事故熱點地圖" }],
        },
        {
          heading: "手機版",
          headingEn: "Mobile",
          body: [
            "第一屏就要看到地圖：標題縮小、控制列壓成四行（選舉類型、顯示內容、年份可橫向滑動、選項）",
            "明細放在底部抽屜：收合時只露出名稱與一句話（約 90 像素），點標題列展開到八成高度",
            "台北、基隆、新竹市、嘉義市和離島在手機上手指點不準，放在地圖上方的「小區塊」快速選擇列",
          ],
        },
      ],
      architectureDiagram: `flowchart TD
  CEC["中選會選舉資料庫<br/>靜態 JSON"] --> F["抓取＋清理<br/>Python"]
  CNT["2026 計票網站<br/>HTML 頁面"] --> F
  GEO["g0v 鄉鎮界<br/>20 MB"] -->|"簡化"| F
  F --> V{{"validate.py<br/>每一屆都驗"}}
  V -->|"有錯"| X["停下來查<br/>不匯出"]
  V -->|"通過"| D["匯出 JSON"]
  D --> S["sync-election.js<br/>檢查後複製"]
  RIS["戶政司<br/>村里年齡人口"] --> PP["build-election-pop.py<br/>加總到鄉鎮"]
  S --> PUB[("public/election<br/>靜態 JSON")]
  PP --> PUB
  CFG["datasets.json<br/>資料集·政黨色"] -.-> F
  CFG -.->|"同一份"| WEB
  PUB --> WEB["Next.js 頁面<br/>build 時畫第一張圖"]
  WEB --> B["瀏覽器<br/>切到才載入"]`,
      context: "整理資料的 Python 程式與驗證用的數字放在非公開的 GitHub 倉庫；網站上的地圖是它產生的靜態資料加本站的 React 元件。",
    },
  },
  // ── 課程專題 ─────────────────────────────────
  {
    slug: "yen-rate-analyzer",
    thumb: "/image/projects/icons/yen-rate-analyzer.jpg",
    icon: "💴",
    title: "JPY Rate Analyzer",
    titleJa: "円相場分析システム",
    titleZh: "日圓匯率分析系統",
    description:
      "Real-time JPY monitoring platform. Parallel crawlers scrape 6 banks; Yahoo Finance fills historical data. LKG fallback ensures HA. Purchase decision engine outputs 'buy now / wait' advice.",
    descriptionZh:
      "即時日圓匯率監控平台。配置驅動並行爬蟲抓取 6 家銀行資料，Yahoo Finance 補全歷史走勢，LKG 回退確保高可用。購買力決策引擎直接輸出「現在就買／再等等」建議。",
    tags: ["Python", "Flask", "SQLite", "BeautifulSoup4", "Pandas", "Matplotlib", "Yahoo Finance API"],
    github: "", // 2026-11-29：school 是私有 repo，訪客點了是 404，連結拿掉（使用者選 A）
    highlight: "LKG fallback + purchase decision engine (actionable insight)",
    highlightZh: "LKG 容錯回退 ＋ 可執行購買建議（非僅資料展示）",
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
        "基於 Python 的即時日圓匯率監控與分析平台，採用配置驅動架構整合多家銀行匯率資訊，透過並行爬蟲抓取最新匯率、SQLite 落盤保存，Flask 提供介面與 REST API，並附商品換算與歷史趨勢圖。「大數據倉儲」課程期末專題。",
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
  },
  {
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
  },
  // ── 2026-11-09 使用者：「全部都放，能放的都放，記得去識別化」──
  // 以下內容全部對過原始碼／報告（C:\Users\user\Desktop\02_課程專題・學習記錄\school、road-refactor）。
  // 去識別化：不放學號、本名、班級組別、組員姓名；路口排雷的 GitHub repo README 有組員本名，所以不連過去。
  {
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
  },
  {
    slug: "aqi-classification",
    thumb: "/image/projects/icons/aqi-classification.jpg",
    icon: "🌫️",
    title: "Air Quality Classification",
    titleJa: "空気質分類",
    titleZh: "空氣品質等級分類",
    description:
      "Orange workflow comparing 5 classifiers (kNN, SVM, decision tree, random forest, neural network) on Taiwan's live AQI data, plus k-means clustering. AQI itself is kept out of the features to avoid data leakage.",
    descriptionZh:
      "用 Orange 比較 5 種分類模型（kNN、SVM、決策樹、隨機森林、神經網路）預測全台測站的空氣品質等級，另外用 k-means 看資料自己會分成幾群。刻意不把 AQI 本身當特徵，避免資料洩漏。",
    tags: ["Orange", "機器學習", "資料視覺化"],
    github: "", // 2026-11-29：school 是私有 repo，訪客點了是 404，連結拿掉（使用者選 A）
    highlight: "Decision tree & random forest: 17/17 correct on the held-out test set",
    highlightZh: "決策樹、隨機森林在測試集 17 筆全對",
    status: "課程專題",
    image: "/image/projects/cover/aqi-classification.webp",
    liveWidget: "air-quality",
    detail: {
      caseStudy: {
        "problem": "用環境部空氣品質開放資料裡的六項污染物數值（PM2.5、PM10、O3、CO、SO2、NO2），預測全台 85 個測站的空氣品質等級，並比較不同分類模型的表現。",
        "decisions": [
          {
            "what": "分層抽樣切 80／20，固定亂數種子",
            "why": "每個等級在訓練集跟測試集的比例一致，結果可以重現。"
          },
          {
            "what": "AQI 數值本身不當特徵",
            "why": "等級就是從 AQI 換算來的，放進去所有模型都會是 100%，比較就沒有意義。"
          },
          {
            "what": "五種模型用同一份獨立測試集評估",
            "why": "kNN、SVM、決策樹、隨機森林、神經網路一起比 AUC、準確率、F1、MCC 跟混淆矩陣。"
          },
          {
            "what": "另外用 k-means 看資料自然分幾群",
            "why": "k 從 2 試到 8，用輪廓分數選群數，跟官方的六級做對照。"
          }
        ],
        "tradeoffs": [
          "測試集只有 17 筆、而且是單一時間點的快照，準確率 100% 不代表在別的時間點一樣準",
          "決策樹佔優勢是因為 AQI 等級本來就是污染物數值切門檻換算的，換成雜訊多的資料就不一定"
        ],
        "results": [
          "決策樹、隨機森林在測試集 17 筆全對；kNN、SVM、神經網路各錯 1 筆，都是相鄰等級的誤判",
          "k-means 在 k=3 時輪廓分數最高（0.581）：官方分六級，資料自然只分得出「良好／中度／不健康以上」三群"
        ]
      },
      intro:
        "資料來自環境部空氣品質指標（AQI）開放資料，全台 85 個測站的即時快照，用 PM2.5、PM10、O3、CO、SO2、NO2 六項污染物預測空氣品質等級。整個流程在 Orange 裡用拉方塊的方式建好，左邊是非監督式分群、右邊是五種分類器比較。",
      sections: [
        {
          heading: "做法",
          headingEn: "Method",
          body: [
            "分層抽樣切 80% 訓練（68 筆）／20% 測試（17 筆），固定亂數種子讓結果可重現",
            "AQI 數值設成 meta、不當特徵：等級就是從 AQI 換算來的，放進去所有模型都會 100%，比較就沒有意義",
            "五種模型用獨立測試集評估，看 AUC、準確率、F1、MCC 跟混淆矩陣",
          ],
        },
        {
          heading: "結果",
          headingEn: "Results",
          part: "result",
          body: [
            "決策樹、隨機森林：準確率 1.000，17 筆全對",
            "kNN、SVM、神經網路：準確率 0.941，各錯 1 筆，都是把「不健康」判成相鄰的「對敏感族群不健康」",
            "決策樹佔優勢的原因：AQI 等級本來就是污染物數值切門檻換算的，跟決策樹的切法一致；換成雜訊多的資料就不一定（No Free Lunch）",
            "k-means 從 k=2 試到 8，輪廓分數最高是 k=3（0.581）：官方分六級，但資料自然只分得出「良好／中度／不健康以上」三群",
          ],
        },
      ],
      context: "「大數據資料分析實作」課程期末報告。測試集只有 17 筆，準確率 100% 不代表模型在別的時間點一樣準。",
    },
  },
  {
    slug: "sql-analysis",
    thumb: "/image/projects/icons/sql-analysis.jpg",
    icon: "🗃️",
    title: "SQL Business Queries",
    titleJa: "SQL 分析",
    titleZh: "資料庫 SQL 分析",
    description:
      "30+ SQL queries on a sample company database (sales, overtime, leave, profit). Found that the reference answer for one exam question was missing a JOIN, inflating sales 18–27×, and proved it with a Python script.",
    descriptionZh:
      "在課程範例公司資料庫上寫了 30 多支分析查詢（業績、加班、請假、毛利）。其中一題發現參考答案少了一個 JOIN 條件，業績被灌大 18～27 倍，另外寫 Python 腳本證明。",
    tags: ["SQL", "Python"],
    github: "", // 2026-11-29：school 是私有 repo，訪客點了是 404，連結拿掉（使用者選 A）
    highlight: "Caught a missing JOIN in the reference answer — sales inflated 18–27×",
    highlightZh: "抓到參考答案少一個 JOIN，業績被灌大 18～27 倍",
    status: "課程專題",
    image: "/image/projects/cover/sql-analysis.webp",
    detail: {
      caseStudy: {
        "problem": "在一個有 17 張表（員工、部門、客戶、產品、訂單、進貨、加班、請假等）的範例公司資料庫上，用 SQL 回答業績、人事、成本相關的商業問題。",
        "decisions": [
          {
            "what": "複雜查詢拆成 CTE（WITH）",
            "why": "把「先算年度業績、再挑兩年都過門檻的人」拆成幾段，每段可以單獨檢查結果。"
          },
          {
            "what": "答案對不上時寫程式驗證，而不是直接相信參考答案",
            "why": "解析資料庫匯出檔重新計算，用數字證明是哪裡算錯。"
          }
        ],
        "results": [
          "寫了 30 多支分析查詢：年度／季度業績、成長率、加班費、全勤名單、產品毛利、庫存積壓成本",
          "發現參考答案少了一個 JOIN 條件（每筆訂單明細跟全部 20 個產品做了笛卡兒積），業績被灌大 18–27 倍；用 Python 重算，缺 JOIN 的算法跟參考答案完全吻合",
          "另一題「薪資分級」也用腳本證明參考答案的排序跟題目要求不同"
        ]
      },
      intro:
        "「資料庫」課程的練習與分析：資料庫有員工、部門、客戶、產品、訂單、進貨、加班、請假等 17 張表，題目是用 SQL 回答商業問題，例如哪些業務連續兩年業績過門檻、各部門加班費、台北客戶的獲利。",
      sections: [
        {
          heading: "查詢範圍",
          headingEn: "Queries",
          body: [
            "業績：年度／季度／月度銷售、成長率、前 15 大客戶、各城市業績最高的業務",
            "人事：各部門加班時數與加班費、請假統計、全勤名單、薪資分級",
            "成本：產品毛利、庫存積壓成本、供應商進貨排名",
            "語法：多表 JOIN、子查詢、CTE（WITH）、CASE WHEN 條件加總、HAVING 篩選",
          ],
        },
        {
          heading: "抓到參考答案的錯",
          headingEn: "Finding",
          part: "result",
          body: [
            "題目：找出 2017、2018 年業績都超過門檻的業務員。參考答案的門檻是 40 億，但照正確寫法算，最高的人一年也才 4 億多",
            "原因：FROM 四張表，但 WHERE 少了 orderdetail.ProdId = product.ProdID，每筆訂單明細跟全部 20 個產品做了笛卡爾積",
            "寫 Python 腳本直接解析資料庫匯出檔重算，缺 JOIN 的算法跟參考答案的數字完全吻合（誤差 0.00%），證明就是這個原因",
            "另一題「薪資分級」：題目要求依部門、姓名排序，參考答案其實是照員工編號排序，也用腳本驗證過",
          ],
        },
      ],
      context: "「資料庫」課程。資料是課程提供的範例公司資料庫，截圖裡的人名是範例資料，不是真人。",
    },
  },
  {
    slug: "churn-preprocessing",
    thumb: "/image/projects/icons/churn-preprocessing.jpg",
    icon: "🛒",
    title: "Customer Churn Data Cleaning",
    titleJa: "データ前処理",
    titleZh: "電商顧客流失資料預處理",
    description:
      "Cleaning a 50,000-row e-commerce churn dataset in pandas: tiered missing-value handling with missing flags, logic checks + IQR winsorizing, and ordinal / one-hot / frequency encoding. Every number in the report comes from the script's own output.",
    descriptionZh:
      "用 pandas 清理 5 萬筆電商顧客流失資料：缺失值依比例分級處理並加缺失標記欄、邏輯檢查＋ IQR 縮尾處理偏離值、依類別特性選有序映射／One-hot／頻率編碼。報告裡每個數字都是程式實際輸出。",
    tags: ["Python", "Pandas", "資料視覺化"],
    github: "", // 2026-11-29：school 是私有 repo，訪客點了是 404，連結拿掉（使用者選 A）
    highlight: "50,000 × 25 → 49,832 × 44, only 168 rows dropped",
    highlightZh: "5 萬筆只刪 168 列，其餘全部補值或縮尾保留",
    status: "課程專題",
    image: "/image/projects/cover/churn-preprocessing.webp",
    detail: {
      caseStudy: {
        "problem": "Kaggle 的電商顧客流失資料集有 50,000 筆、25 個欄位，流失率約 29%。作業要求完成缺失值、偏離值、類別編碼三項前處理，每一項都要先偵測、再處理，最後輸出乾淨的資料集跟報告。",
        "role": "「大數據商業分析與決策」小組作業。",
        "decisions": [
          {
            "what": "缺失值依比例分級處理，不直接 dropna",
            "why": "直接刪會損失 64% 的樣本；低於 1% 刪列、1–5% 補中位數、5% 以上補中位數並加一欄缺失標記（例如 App 使用時數缺失，可能代表根本沒裝 App）。"
          },
          {
            "what": "補中位數而不是平均數",
            "why": "先用 skew() 確認過，行為資料多半右偏。"
          },
          {
            "what": "偏離值先用商業常識、再用統計",
            "why": "年齡 5 歲、200 歲、購買次數負數這類邏輯錯誤只把那一格設成缺失；1.5×IQR 的極端值拉回上下界（縮尾）而不是刪掉——高消費顧客是真實存在的重要客群。"
          },
          {
            "what": "依類別特性選編碼方式",
            "why": "註冊季度有順序 → 有序映射；性別、國家類別少 → One-hot（drop_first）；城市有 40 種 → 頻率編碼，避免多出 40 個欄位。"
          }
        ],
        "tradeoffs": [
          "統計量（中位數、IQR）是在全部資料上算的；之後要建模應該只用訓練集計算，避免資料洩漏（報告裡有寫明）"
        ],
        "results": [
          "50,000 筆只刪 168 列，其餘全部補值或縮尾保留",
          "報告裡每一個數字都是程式實際輸出的結果"
        ]
      },
      intro:
        "Kaggle 的電商顧客流失資料集，50,000 筆、25 個欄位，流失率約 29%。作業要求做三件事：缺失值、偏離值、類別編碼，每一項都要先偵測再處理，最後輸出清理好的資料集跟報告表。",
      sections: [
        {
          heading: "缺失值",
          headingEn: "Missing values",
          body: [
            "14 個欄位有缺失（0.34%～12%）。直接 dropna 會損失 64% 的樣本，所以改成分級處理",
            "低於 1% 刪列；1～5% 補中位數；5% 以上補中位數＋建一欄缺失標記（例如 App 使用時數缺失，可能代表根本沒裝 App）",
            "用中位數不用平均數：先用 skew() 看過，行為資料多半右偏",
          ],
        },
        {
          heading: "偏離值",
          headingEn: "Outliers",
          body: [
            "先用商業常識抓邏輯錯誤：年齡 5 歲、200 歲、購買次數負數、比率超過 100%，共 327 格，只把那一格設成缺失、不刪整列",
            "再用 1.5×IQR 抓統計極端值，拉回上下界（縮尾）而不是刪掉——高客單價顧客是真實存在的重要客群",
            "等級型欄位（如付款方式數 1～5）跟 IQR=0 的欄位不縮尾；整數欄位的界線先取整，避免出現「11.5 次」",
          ],
        },
        {
          heading: "類別編碼",
          headingEn: "Encoding",
          body: [
            "註冊季度有先後順序 → 有序映射 1～4",
            "性別、國家類別少 → One-hot（drop_first 避免虛擬變數陷阱）",
            "城市有 40 種 → 頻率編碼，避免 One-hot 產生 40 個欄位",
            "報告裡也寫了限制：統計量是在全資料上算的，之後要建模應該只用訓練集算，避免資料洩漏",
          ],
        },
      ],
      context: "「大數據商業分析與決策」小組作業。截圖是程式輸出的箱型圖（處理前／後各取 6 個欄位）。",
    },
  },
  {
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
  },
  {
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
  },
  // ── 高工（高雄市立中正高工 資訊科）──────────────────────────
  // 2026-11-25 使用者：「外接硬碟應該還有高中學習的東西，幫我找找」。資料取自外接硬碟裡的四技甄選學習歷程（專題報告書、實習報告），
  // 報告裡的學號、組員與老師姓名一律不放
  {
    slug: "trash-collector",
    icon: "🗑️",
    // 2026-11-25 使用者：「不要放太明顯的地方」——不進作品集卡片，只從高工學習記錄連過來
    unlisted: true,
    title: "Auto Trash Collector",
    titleJa: "自動ゴミ回収機",
    titleZh: "自動垃圾撿拾機",
    description:
      "Vocational high school group project (team lead): an Arduino car that drives toward litter and gathers it under its body, using a 4-channel relay to switch the motors and an ultrasonic sensor to turn away from obstacles.",
    descriptionZh:
      "高工專題實作（組長）：Arduino 小車用四路繼電器控制馬達、超音波感測器避障，朝垃圾開過去把垃圾集中到車體下方，想用在大型活動散場後整理場地。",
    tags: ["Arduino", "C", "繼電器", "超音波感測器"],
    github: "",
    highlight: "Team lead · obstacle avoidance + litter gathering, demoed on video",
    highlightZh: "組長 · 自動避障＋集中垃圾，實機錄影展示",
    status: "課程專題",
    period: { zh: "111 學年度第 2 學期", en: "Spring semester 2023" }, // context：111 學年度第 2 學期專題實作
    // 圖：專題報告書裡的實機照片（報告裡其他圖是零件的商品圖跟新聞照片，不是自己的，不用）
    image: "/image/projects/trash-collector.jpg",
    detail: {
      caseStudy: {
        "problem": "看到新聞裡大型戶外活動（像演唱會）開始前、結束後垃圾滿地，不只影響其他人的活動，也污染環境。專題目標是做一台體積小、能在人群裡移動，把地上垃圾集中起來的自動小車，縮短活動後整理場地的時間。",
        "role": "組長，三人小組（111 學年度第 2 學期專題實作）。",
        "decisions": [
          {
            "what": "Arduino 透過四路繼電器控制馬達",
            "why": "訊號線控制繼電器裡的電磁鐵，讓馬達電路接通或斷開；Arduino 只需要輸出開關訊號。"
          },
          {
            "what": "轉彎靠兩顆輪子一停一轉",
            "why": "不需要另外的轉向機構，兩顆馬達分別開關就能轉向。"
          },
          {
            "what": "前方裝超音波感測器",
            "why": "量到前方障礙物太近就自動轉彎，不會直接撞上。"
          },
          {
            "what": "垃圾收進車體下方的空間",
            "why": "車子朝垃圾開過去，把垃圾集中到底下，不需要手臂之類的複雜機構。"
          }
        ],
        "tradeoffs": [
          "預算不夠，材料沒辦法一次買齊",
          "做到一半輪子中間的零件壞掉，先跟別人借輪子撐過，最後換回原本的零件完成",
          "繼電器只有開／關兩種狀態，馬達只能全速或停止，沒辦法調速"
        ],
        "results": [
          "完成實機並錄影展示：遇到障礙物自動轉彎、朝垃圾行駛並把垃圾集中到車體下方",
          "車體小，可以在人群中移動",
          "之後的「自動跟隨機器人」（全國佳作）延續了同樣的「感測 → Arduino → 馬達」架構，改用 Jetson Nano 做影像辨識"
        ]
      },
      intro:
        "高雄市立中正高工資訊科二年級下學期的專題實作。三人小組，我是組長：做一台會自己在場地裡移動、把地上垃圾集中起來的小車，靈感來自演唱會這類大型活動散場後垃圾滿地的新聞。",
      sections: [
        {
          heading: "硬體",
          headingEn: "Hardware",
          body: [
            "機械車：整台機器的主體，垃圾收在車體下方",
            "Arduino：控制行進方向，並把電流送到繼電器",
            "四路繼電器模組：讓 Arduino 的訊號線控制馬達電路的開關",
            "馬達兩顆：分別控制兩邊輪子的前進跟轉彎",
            "超音波感測器：量前方障礙物的距離",
            "電池盒：供電給 Arduino，讓車子不用接線",
          ],
        },
        {
          heading: "運作方式",
          headingEn: "How it works",
          body: [
            "電池盒供電給 Arduino，Arduino 再透過繼電器控制兩顆馬達",
            "超音波感測器量到障礙物時通知 Arduino，Arduino 讓一顆輪子停、一顆繼續轉，車子就轉彎避開",
            "平常朝垃圾的方向行駛，把垃圾集中到車體下方的空間",
          ],
          links: [{ href: "/projects/auto-following-robot" as Route, label: "高三專題：自動跟隨機器人 →" }],
        },
      ],
      context: "高雄市立中正高工資訊科，111 學年度第 2 學期專題實作，三人小組。資料整理自專題實作報告書。",
    },
  },
  {
    slug: "vocational-records",
    thumb: "/image/projects/icons/vocational-records.jpg",
    icon: "🔧",
    title: "Vocational High School Records",
    titleJa: "高工学習記録",
    titleZh: "高工學習記錄",
    description:
      "Lab reports from the information technology program at Kaohsiung Municipal Chung-Cheng Industrial High School: App Inventor, VB.NET, Arduino, CPLD with Verilog, CMOS circuits, ESP32 IoT and a soldered interface card for the Level B hardware certification.",
    descriptionZh:
      "高雄市立中正高工資訊科的實習報告：App Inventor、VB.NET、Arduino、CPLD（Verilog）、CMOS 電路、ESP32 物聯網，以及電腦硬體裝修乙級的介面卡電路板。",
    tags: ["VB.NET", "Arduino", "Verilog", "CPLD", "ESP32", "App Inventor"],
    github: "",
    highlight: "From visual blocks to Verilog and IoT in three years",
    highlightZh: "三年從積木程式到 Verilog、物聯網",
    status: "學習記錄",
    period: { zh: "2021–2024 · 高工三年", en: "2021–2024 · vocational high school" }, // about.ts 時間軸：2021 入學、2024 畢業
    image: "/image/projects/cover/vocational-records.webp",
    imageAlt: "高工學習記錄的封面：各科實習做出來的東西",
    detail: {
      intro:
        "高雄市立中正高工資訊科三年的實習報告，整理自四技甄選時繳交的學習歷程。從一年級的積木式程式（App Inventor）、文字式程式（VB.NET、Arduino 的 C），到二年級的數位邏輯、電子學跟物聯網；專題另外獨立成作品（自動垃圾撿拾機、自動跟隨機器人），課外是 FRC 機器人隊。",
      sections: [
        {
          heading: "程式設計",
          headingEn: "Programming",
          body: [
            "資訊科技（App Inventor）：用拖拉積木的方式做手機 App，作品是占卜跟計算機",
            "高階程式語言實習（VB.NET）：疫情期間改成線上上課、沒辦法實體考試，做了一個線上測驗程式——老師用文字檔更新考題，學生用程式讀取考題作答",
          ],
        },
        {
          heading: "硬體與控制",
          headingEn: "Hardware & control",
          body: [
            "機器人實習（Arduino）：溫度控制器，溫度超過 26 度啟動風扇，溫度越高轉速越高，用 PWM 控制馬達",
            "電子學實習：CMOS（CD4007）配光敏電阻做光控 LED 電路",
            "電腦網路實習：電腦硬體裝修乙級的介面卡電路板，焊接電路後用 VB 寫程式控制板子上的 LED",
          ],
        },
        {
          heading: "數位邏輯",
          headingEn: "Digital logic",
          body: [
            "可程式邏輯設計實習：在 CPLD 上用 Verilog 從半加器、全加器做到 4 位元加法器，再加上 BCD 加法器跟七段顯示器，用指撥開關輸入",
          ],
        },
        {
          heading: "物聯網",
          headingEn: "IoT",
          body: [
            "單晶片微處理機實習（ESP32）：房間溫溼度異常時，透過 Wi-Fi 用 LINE Notify 推播到手機，數值同時上傳 ThingSpeak 畫成圖表",
          ],
        },
        {
          heading: "專題與課外",
          headingEn: "Projects & activities",
          body: [
            "二年級專題：自動垃圾撿拾機（組長）",
            "三年級專題：自動跟隨機器人「小跟班」——校內專題實作競賽第一名、全國動力機械群佳作",
            "FRC 機器人隊（Team 7527）：2022 新北鴻海區域賽聯盟冠軍、自動控制獎，參加休士頓世界賽",
            "證照：電腦硬體裝修丙級",
          ],
          links: [
            { href: "/projects/trash-collector" as Route, label: "自動垃圾撿拾機 →" },
            { href: "/projects/auto-following-robot" as Route, label: "自動跟隨機器人 →" },
          ],
        },
      ],
      context: "整理自四技甄選的學習歷程檔案（實習報告、專題報告書、獎狀）。報告裡的學號、同學與老師姓名不公開。",
    },
  },
];

export const projects = allProjects.filter((p) => !p.hidden);

/** 隱藏作品的舊網址轉址表（給 next.config.ts 的 redirects()；TODO R1） */
export const hiddenProjectRedirects = allProjects
  .filter((p) => p.hidden && p.hiddenRedirect)
  .map((p) => ({ source: `/projects/${p.slug}`, destination: p.hiddenRedirect as string, permanent: true }));
/** 首頁作品集、終端機、Ctrl+K 用：不含 unlisted */
export const listedProjects = projects.filter((p) => !p.unlisted);
export const personalProjects = listedProjects.filter((p) => p.isPersonal);
export const courseProjects = listedProjects.filter((p) => !p.isPersonal);

// 技能 ↔ 作品互連（2026-11-09）：About 的技能名稱對到作品 tag（技能常帶版本號，例如「Next.js 16」→「Next.js」）。
const projectTags = new Set(projects.flatMap((p) => p.tags));
const tagCounts = new Map<string, number>();
for (const t of projects.flatMap((p) => p.tags)) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);

/** 技能名稱 → 作品 tag；沒有作品用到就回 undefined */
export function tagForSkill(name: string): string | undefined {
  const candidates = [name, name.replace(/\s+v?\d+(\s.*)?$/, ""), name.replace(/\s+(API|Web)$/, "")];
  return candidates.find((c) => projectTags.has(c));
}

/** 這個 tag 有幾個作品用到 */
export function projectCountForTag(tag: string): number {
  return tagCounts.get(tag) ?? 0;
}
