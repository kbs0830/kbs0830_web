// 作品「frc-robot」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Project } from "../projects.ts";

export default {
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
  sourceNote: "程式碼未公開（課程／團隊專題）",
  sourceNoteEn: "Source not public (course/team project)",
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
} satisfies Project;
