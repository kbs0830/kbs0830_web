// 作品「vocational-records」（2026-12-09 從 projects.ts 拆出來，一個作品一個檔；順序、篩選在 ../projects.ts）
import type { Route } from "next";
import type { Project } from "../projects.ts";

export default {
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
} satisfies Project;
