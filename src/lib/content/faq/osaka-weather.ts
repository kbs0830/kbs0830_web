import type { FaqItem } from "@/lib/content/faq/sources";
import { OPEN_METEO } from "@/lib/content/faq/sources";

export const OSAKA_WEATHER_FAQ: FaqItem[] = [
  {
    q: "大阪現在幾度？比高雄冷多少？",
    a: "工具即時顯示大阪現在的氣溫、體感溫度，並算出跟高雄的溫差，也列出接下來幾天的最高／最低溫。",
    qJa: "大阪はいま何度ですか？高雄（台湾）より何度低いですか？",
    aJa: "大阪の現在の気温と体感温度をリアルタイムで表示し、高雄との気温差を計算します。これから数日の最高・最低気温も一覧にします。",
    qEn: "What is the temperature in Osaka right now, and how much colder is it than Kaohsiung?",
    aEn: "The tool shows Osaka's current temperature and feels-like temperature, works out the difference from Kaohsiung, and lists the highs and lows for the next few days.",
  },
  {
    q: "去大阪要穿什麼？",
    a: "依接下來幾天預報的最高、最低溫，工具分區間給白天跟早晚的穿著建議；這是一般建議，每個人怕冷怕熱不同。",
    qJa: "大阪へ行くときは何を着ればいいですか？",
    aJa: "これから数日の最高・最低気温をもとに、日中と朝晩に分けて服装の目安を出します。あくまで一般的な目安で、寒がり・暑がりには個人差があります。台湾の人の体感（やや寒がり）で書いているので、日本にお住まいの方には少し厚着の提案に感じられるかもしれません。",
    qEn: "What should I wear for a trip to Osaka?",
    aEn: "Based on the highs and lows of the next few days, the tool gives separate suggestions for daytime and for morning and evening. It is general advice, and people feel hot and cold differently; it is written from a Taiwanese traveler's point of view (on the chilly side), so it may sound a little warm-clothing-heavy to people who live in Japan.",
  },
  {
    q: "大阪的天氣資料多久更新？從哪來？",
    a: "來自 Open-Meteo：現在的溫度 30 分鐘更新一次，每日預報 3 小時更新一次。",
    qJa: "大阪の天気のデータはどこから取得していて、どのくらいの頻度で更新されますか？",
    aJa: "Open-Meteo のデータです。現在の気温は30分ごと、日ごとの予報は3時間ごとに更新されます。",
    qEn: "Where does the Osaka weather data come from, and how often is it updated?",
    aEn: "From Open-Meteo: the current temperature is refreshed every 30 minutes and the daily forecast every 3 hours.",
    source: OPEN_METEO,
  },
];
