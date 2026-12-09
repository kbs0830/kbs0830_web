// 作品「trash-collector」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
// ── 高工（高雄市立中正高工 資訊科）──────────────────────────
// 2026-11-25 使用者：「外接硬碟應該還有高中學習的東西，幫我找找」。資料取自外接硬碟裡的四技甄選學習歷程（專題報告書、實習報告），
// 報告裡的學號、組員與老師姓名一律不放
import type { Route } from "next";
import type { Project } from "../projects.ts";

export default {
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
} satisfies Project;
