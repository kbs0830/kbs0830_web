// 作品「foodlens-advisor」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
// ── 個人專案 ─────────────────────────────────
import type { Project } from "../projects.ts";

export default {
  slug: "foodlens-advisor",
  thumb: "/image/projects/icons/foodlens-advisor.jpg",
  icon: "🍱",
  title: "FoodLens Advisor",
  titleJa: "フードレンズ",
  titleZh: "食物辨識助手",
  description:
    "Browser-side YOLOv8 (ONNX Runtime) detects food in-device; only text labels are sent to Gemini for dietary analysis. The image never leaves the browser.",
  descriptionZh:
    "瀏覽器端 YOLOv8（ONNX Runtime）辨識食物，影像不離裝置；僅傳送文字標籤至 Gemini 進行營養分析。圖片在瀏覽器裡辨識，只把食物名稱傳給 Gemini。",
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
  // 瀏覽器端試玩（2026-11-28 上線）已在 2026-12-13 移除：專案停止維護，線上模型約 48 MB，使用者決定「移除」，作品只留說明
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
    context: "這也是「人工智慧與深度學習應用」課程的期末專題。專案已停止維護，網站上不再提供線上試玩，只保留說明。",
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
} satisfies Project;
