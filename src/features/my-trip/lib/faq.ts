import type { FaqItem } from "@/shared/registry/faq-sources";
import { DGPA } from "@/shared/registry/faq-sources";
import { JMA_SAKURA_MANKAI } from "@/features/sakura/lib/sakura";
import { MAX_CITIES, MAX_DAYS } from "@/features/my-trip/lib/plan";

// 我的旅程（/tools/my-trip，2026-12-09）的常見問答：只寫這頁自己的做法；各工具的規定在各自的問答
export const MY_TRIP_FAQ: FaqItem[] = [
  {
    q: "我填的行程會存到網站上嗎？",
    a: `不會存到伺服器。行程只存在你這台瀏覽器的 localStorage，下次打開同一台會自動帶出；按「清除我的行程」就刪掉。分享連結只帶出發日、回程日和城市代碼，沒有其他個人資料。最長 ${MAX_DAYS} 天、最多 ${MAX_CITIES} 個城市。`,
  },
  {
    q: "天氣是預報還是往年平均？",
    a: "行程在今天起 4 天內的那幾天用 Open-Meteo 預報；更遠的用每月平均（日本氣象廳 1991～2020 平年值，福岡、大阪、東京是 Open-Meteo 近 10 年平均），穿著建議照平均最高、最低溫給，跨兩個月時照比較冷的那個月準備。",
  },
  {
    q: "櫻花的日期準嗎？",
    a: "用的是日本氣象廳公布的開花、滿開平年日（1991～2020 年平均），不是今年的預測；實際每年會前後差一週以上，接近出發時請看日本氣象協會或 Weathernews 的開花預測（櫻花頁有連結）。",
    source: JMA_SAKURA_MANKAI,
  },
  {
    q: "為什麼台灣連假只看得到 2027 年？",
    a: "台灣連假照行政院人事行政總處公布的辦公日曆，目前只收錄 2027 年（2026-05-21 公布）；其他年份沒資料時只算日本的假日。日本假日照祝日法計算，2022～2099 年都有。",
    source: DGPA,
  },
];
