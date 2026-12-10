// 作品「auto-following-robot」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Project } from "../projects.ts";

export default {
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
  sourceNote: "程式碼未公開（課程／團隊專題）",
  sourceNoteEn: "Source not public (course/team project)",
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
} satisfies Project;
