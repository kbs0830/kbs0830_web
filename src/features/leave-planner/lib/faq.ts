import type { FaqItem } from "@/shared/registry/faq-sources";
import { TW_SOURCE_DGPA } from "@/features/leave-planner/lib/tw-calendar";

// 請假攻略 FAQ（2026-12-10）。日期對照人事行政總處 116 年（2027）辦公日曆；數字有 planner.test.ts 的測試守著，改資料時一起改。
export const LEAVE_PLANNER_FAQ: FaqItem[] = [
  {
    q: "2027 年請幾天假可以連休最久？",
    a: "春節最划算：2/4（四）小年夜到 2/10（三）官方就放 7 天，不用請假；請 2 天（2/11、2/12）連休到 2/14 共 11 天，請 3 天往前接 2/1～2/3 再多一個週末，1/30～2/10 共 12 天，請 5 天 1/30～2/14 共 16 天。清明（4/3～4/6 連休 4 天）請 3 天可以到 4/11 共 9 天；端午（6/9 星期三）、中秋（9/15 星期三）各請 2 天（前面的星期一、二）連休 5 天。",
    qEn: "How long a break can I get in 2027 by taking leave?",
    aEn: "Lunar New Year is the best deal: Taiwan's government calendar gives 7 days off from Thu Feb 4 to Wed Feb 10 with no leave. Take 2 days (Feb 11-12) for 11 days through Feb 14, 3 days (Feb 1-3) to add the previous weekend for 12 days from Jan 30 to Feb 10, or 5 days for 16 days from Jan 30 to Feb 14. Tomb Sweeping (Apr 3-6, 4 days) becomes 9 days through Apr 11 with 3 leave days. Dragon Boat (Wed Jun 9) and Mid-Autumn (Wed Sep 15) each turn into 5 days off with 2 leave days (the Monday and Tuesday before).",
    source: TW_SOURCE_DGPA,
  },
  {
    q: "2027 年有補班嗎？",
    a: "沒有。人事行政總處公告的 116 年（2027）辦公日曆沒有任何「週六要上班」的補班日，2026 年也沒有。節日剛好落在週末的，都是補假到前一個或後一個上班日（例：勞動節 5/1 星期六 → 4/30 星期五補假）。",
    qEn: "Are there make-up workdays in 2027?",
    aEn: "No. The government office calendar for 2027 published by Taiwan's Directorate-General of Personnel Administration has no Saturdays that count as workdays, and neither does 2026. When a holiday falls on a weekend it is made up on the nearest weekday (for example Labor Day on Saturday May 1 is made up on Friday Apr 30).",
    source: TW_SOURCE_DGPA,
  },
  {
    q: "這份日曆民間公司也照放嗎？",
    a: "這是政府機關的辦公日曆；人事行政總處頁面寫明民間企業的放假依勞動基準法及其他法令，由勞資雙方協商。很多公司會參考，但補假、特別休假的安排可能不同，排行程前請先確認公司規定。",
    qEn: "Does my private-sector employer follow this calendar?",
    aEn: "This is the calendar for government agencies. The DGPA page says private companies follow the Labor Standards Act and other laws, with employer and employees agreeing the days. Many companies use it as a guide, but make-up days and annual leave can differ, so check your company's rules before booking.",
    source: TW_SOURCE_DGPA,
  },
  {
    q: "2028 年的連假什麼時候才知道？",
    a: "依「政府機關配合紀念日與節日補假及調整放假處理要點」，人事行政總處每年 6 月 30 日前公告次年的辦公日曆，特殊情形可延到 8 月 31 日前。所以 2028 年的日期預計 2027-06-30 前公布；公布前這頁只算到 2027-12-31，跨進 2028 年的那幾天只看週末。",
    qEn: "When will the 2028 holidays be known?",
    aEn: "Under the government's handling rules for holidays and make-up days, the DGPA publishes next year's office calendar by 30 June each year, or by 31 August in special cases. So the 2028 dates are expected by 30 June 2027. Until then this page only covers up to 31 December 2027, and days that run into 2028 count weekends only.",
    source: TW_SOURCE_DGPA,
  },
  {
    q: "「推薦、普通、避開」是怎麼判斷的？",
    a: "只看日本那一側：連休跟黃金週（4/29～5/5）、お盆（8/13～16）、年末年始（12/29～1/3）、シルバーウィーク重疊 2 天以上標「避開」；只擦到 1 天，或跟一般三連休重疊 2 天以上標「普通」；其餘「推薦」。日本祝日依祝日法計算並對照內閣府公布日期。台灣自己的連假，機票和住宿本來就比較貴，這個評等沒有加進去；賞櫻、紅葉、學校假期也沒算。",
    qEn: "How are Go, So-so and Avoid decided?",
    aEn: "Only the Japanese side counts. A stretch that overlaps Golden Week (Apr 29 to May 5), Obon (Aug 13-16), the New Year break (Dec 29 to Jan 3) or Silver Week by 2 or more days is marked Avoid. Touching one of them for a single day, or overlapping a regular long weekend by 2 or more days, is So-so. Everything else is Go. Japanese holidays follow the holiday law and match the Cabinet Office's published dates. Taiwan's own long weekends push fares and hotels up too, which this rating does not include, and cherry blossoms, autumn leaves and school holidays are not counted either.",
  },
  {
    q: "2027 年日本黃金週跟台灣連假有重疊嗎？",
    a: "2027 年日本黃金週是 5/1（六）～5/5（三）連休 5 天（4/29 昭和の日是單獨的星期四），台灣勞動節連假 4/30（五）～5/2（日），兩者重疊 5/1～5/2；這段列為「避開」。10/9～10/11 台灣國慶連假跟日本スポーツの日連休完全重疊，列為「普通」。春節 2/4～2/10、清明 4/3～4/6、端午、中秋日本都沒有連休，列為「推薦」。",
    qEn: "Does Japan's Golden Week overlap with Taiwan's holidays in 2027?",
    aEn: "In 2027 Golden Week is Sat May 1 to Wed May 5 (5 days; Showa Day on Thursday Apr 29 stands alone), and Taiwan's Labor Day break is Fri Apr 30 to Sun May 2, so they overlap on May 1-2, and that stretch is marked Avoid. The National Day weekend (Oct 9-11) overlaps Japan's Sports Day weekend completely and is marked So-so. Lunar New Year (Feb 4-10), Tomb Sweeping (Apr 3-6), Dragon Boat and Mid-Autumn have no Japanese long weekend at the same time, so they are marked Go.",
  },
];
