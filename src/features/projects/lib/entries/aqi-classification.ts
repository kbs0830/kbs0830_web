// 作品「aqi-classification」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Project } from "../projects.ts";

export default {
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
} satisfies Project;
