import type { FaqItem } from "@/shared/registry/faq-sources";
import { OPEN_METEO } from "@/shared/registry/faq-sources";
import { fukuokaTripFaq } from "@/features/japan-weather/lib/city-guide";

export const FUKUOKA_WEATHER_FAQ: FaqItem[] = [
  {
    q: "福岡現在幾度？跟高雄差幾度？",
    a: "工具並排顯示福岡跟高雄現在的氣溫，算出溫差，並依未來幾天的預報建議要帶什麼衣服。",
    qJa: "福岡は今何度？今日の服装は？",
    aJa: "福岡の現在の気温・体感温度と、出かけるときの服装の目安を表示します。これから数日の予報にもとづく服装の目安も確認できます。",
    qEn: "What is the temperature in Fukuoka right now, and how does it compare with Kaohsiung?",
    aEn: "The tool shows the current temperatures in Fukuoka and Kaohsiung side by side, works out the difference, and suggests what to pack based on the next few days' forecast.",
  },
  {
    q: "天氣資料多久更新？",
    a: "現在的溫度 30 分鐘更新一次，每日預報 3 小時更新一次。",
    qJa: "天気のデータはどのくらいの頻度で更新されますか？",
    aJa: "現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。",
    qEn: "How often is the weather data updated?",
    aEn: "The current temperature is refreshed every 30 minutes and the daily forecast every 3 hours.",
  },
  {
    q: "天氣資料從哪來？",
    a: "來自 Open-Meteo，免費的開源氣象 API。",
    qJa: "天気のデータはどこから取得していますか？",
    aJa: "無料のオープンソース気象API「Open-Meteo」のデータです。",
    qEn: "Where does the weather data come from?",
    aEn: "From Open-Meteo, a free open-source weather API.",
    source: OPEN_METEO,
  },
  // 福岡多兩題「幾月去」「幾天」（features/japan-weather/lib/city-guide.ts）
  ...fukuokaTripFaq(),
];
