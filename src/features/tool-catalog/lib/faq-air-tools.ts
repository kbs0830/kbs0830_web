import type { FaqItem } from "@/shared/registry/faq-sources";

export const AIR_TOOLS_FAQ: FaqItem[] = [
  {
    q: "機場與航班這一頁有哪些工具？",
    a: "六個：今天台灣飛福岡的直飛班機、高雄小港機場接下來一小時的航班與延誤、兩個機場的距離與飛行時間（含當地幾點到）、日本機場到市區的交通時間票價、METAR 天氣電報與 Squawk 轉頻碼翻成白話、把搭過的航線畫成海報。",
    qEn: "Which tools are on the Airports & Flights page?",
    aEn: "Six: today's nonstop flights between Taiwan and Fukuoka, Kaohsiung airport flights for the next hour with delays, distance and flight time between two airports with the local arrival time, transport times and fares from Japanese airports into the city, a METAR and squawk decoder, and a flight-route poster maker.",
  },
  {
    q: "從高雄、桃園、台中直飛日本有哪些城市？",
    a: "在「也可以看」有高雄、桃園、松山、台中、台南五個機場的直飛日本總表：每個機場直飛哪些日本城市、哪些航空公司、飛多久、距離多遠。",
    qEn: "Which Japanese cities can I fly to nonstop from Kaohsiung, Taoyuan or Taichung?",
    aEn: "Under \"Related\" there is a nonstop list for each of five Taiwan airports (Kaohsiung, Taoyuan, Songshan, Taichung and Tainan): the Japanese cities served, airlines, flight time and distance.",
  },
  {
    q: "這些工具的班機資料是即時的嗎？",
    a: "看工具：今天的直飛班機與小港機場航班每幾分鐘更新一次，來自機場公開的航班表；機場距離、飛行時間是用座標算的概略值，到市區的時間票價是官方資料整理、頁面標更新日。實際搭機以航空公司與機場公告為準。",
    qEn: "Is the flight data live?",
    aEn: "It depends on the tool: today's nonstop flights and Kaohsiung airport flights refresh every few minutes from the airports' public flight boards. Distance and flight time are rough values worked out from coordinates, and the city transport times and fares are compiled from official sources with an update date. For an actual trip, follow your airline and airport notices.",
  },
];
