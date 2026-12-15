import type { FaqItem } from "@/shared/registry/faq-sources";
import { OPEN_METEO } from "@/shared/registry/faq-sources";

export const JAPAN_WEATHER_FAQ: FaqItem[] = [
  {
    q: "日本哪些城市可以查現在幾度、要穿什麼？",
    a: "福岡、大阪、東京、札幌、沖繩、京都、名古屋、廣島、仙台、熊本、鹿兒島、函館、金澤、岡山、米子、宮崎、佐賀、高松、愛媛松山、新潟 20 個城市。選一個城市，會顯示現在的氣溫、體感溫度、跟高雄差幾度，以及接下來幾天的最高最低溫與穿著建議；每個城市另有 12 個月的每月穿搭頁。",
    qJa: "日本のどの都市で、今の気温と服装の目安を調べられますか？",
    aJa: "福岡・大阪・東京・札幌・沖縄・京都・名古屋・広島・仙台・熊本・鹿児島・函館・金沢・岡山・米子・宮崎・佐賀・高松・松山・新潟の20都市です。都市を選ぶと、今の気温・体感温度、これから数日の最高・最低気温と服装の目安を確認できます。各都市には、12か月分の月別の服装ページもあります。",
    qEn: "Which Japanese cities can I check the temperature and what to wear for?",
    aEn: "Twenty: Fukuoka, Osaka, Tokyo, Sapporo, Okinawa, Kyoto, Nagoya, Hiroshima, Sendai, Kumamoto, Kagoshima, Hakodate, Kanazawa, Okayama, Yonago, Miyazaki, Saga, Takamatsu, Matsuyama and Niigata. Pick a city to see the current and feels-like temperature, how it compares with Kaohsiung, and the next few days' highs and lows with what to wear. Each city also has 12 monthly outfit pages.",
  },
  {
    q: "現在去日本，各城市差幾度？",
    a: "頁面有「20 城今天溫度一覽」：每個城市現在的氣溫、今天的最高與最低溫，以及比高雄高或低幾度，一眼看出北海道跟沖繩差多少。",
    qJa: "今、日本へ行くなら、都市ごとにどれくらい気温が違いますか？",
    aJa: "ページの「20都市の今日の気温」の表で、各都市の今の気温と今日の最高・最低気温を確認できます。北海道と沖縄の気温差もひと目で分かります。",
    qEn: "How different is the temperature between Japanese cities right now?",
    aEn: "The page has a \"Today in 20 cities\" table: each city's current temperature, today's high and low, and how many degrees warmer or colder it is than Kaohsiung, so you can see at a glance how far apart Hokkaido and Okinawa are.",
  },
  {
    q: "天氣資料從哪來、多久更新？",
    a: "來自 Open-Meteo（免費的開源氣象 API）：現在的溫度 30 分鐘更新一次，每日預報 3 小時一次。不是日本氣象廳的官方預報，出發前請再看一次最新預報。",
    qJa: "天気のデータはどこから取得し、どのくらいの頻度で更新されますか？",
    aJa: "無料のオープンソース気象API「Open-Meteo」のデータです。現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。気象庁の発表ではないので、出発前に最新の予報もご確認ください。",
    qEn: "Where does the weather data come from, and how often is it updated?",
    aEn: "From Open-Meteo, a free open-source weather API. The current temperature is refreshed every 30 minutes and the daily forecast every 3 hours. It is not an official Japan Meteorological Agency forecast, so check the latest forecast before you go.",
    source: OPEN_METEO,
  },
  {
    q: "每個月要穿什麼、幾月去最好，在哪裡看？",
    a: "選好城市後，下面有 12 個月份按鈕，每個月一頁：平均最高最低溫、下雨天數、穿什麼、這個月的特色。城市自己的頁面也有「幾月去最好」。",
    qJa: "月ごとの服装や、何月に行くのがいいかはどこで見られますか？",
    aJa: "都市を選ぶと、その下に12か月分のボタンがあり、月ごとに平均最高・最低気温、雨の日数、服装の目安、その月の見どころを見られます。各都市のページには「何月に行く？」もあります。",
    qEn: "Where can I see what to wear month by month, and the best time to visit?",
    aEn: "After you pick a city, 12 month buttons appear below it, one page per month with average highs and lows, rainy days, what to wear and the month's highlights. Each city's own page also has a best-time-to-visit section.",
  },
];
