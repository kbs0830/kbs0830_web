// 作品「sql-analysis」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Project } from "../projects.ts";

export default {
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
} satisfies Project;
