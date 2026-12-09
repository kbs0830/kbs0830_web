// 作品「churn-preprocessing」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Project } from "../projects.ts";

export default {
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
} satisfies Project;
