import type { FaqItem } from "@/shared/registry/faq-sources";
import { OURAIRPORTS } from "@/shared/registry/faq-sources";

export const AIRPORT_DISTANCE_FAQ: FaqItem[] = [
  {
    q: "台灣 10 點起飛，日本幾點到？",
    a: "以高雄飛福岡為例：台灣 10:00 起飛、粗估飛 2 小時多，日本比台灣快 1 小時，大約 13:00 出頭抵達（日本時間）。頁面最上面的「幾點到」選好出發與目的地機場、輸入起飛時間，就直接算出降落當地時間，跨午夜會標「隔天」。飛行時間是估算，實際以航空公司時刻表為準。",
    qEn: "If I leave Taiwan at 10:00, what time do I land in Japan?",
    aEn: "For example, Kaohsiung to Fukuoka: leave at 10:00 Taiwan time, the flight is roughly two and a half hours by estimate, and Japan is 1 hour ahead of Taiwan, so you land a little after 13:00 Japan time. Use the \"What time do I land?\" box at the top of the page: pick the airports, enter the departure time, and it shows the local arrival time, with a next-day flag when you cross midnight. Flight time is an estimate; the airline's timetable is what counts.",
  },
  {
    q: "台灣跟日本差幾小時？要調時差嗎？",
    a: "日本比台灣快 1 小時，兩地都沒有夏令時間：台灣中午 12:00，日本是下午 1:00。機票上的起降時間都是當地時間，不用自己再加減；只有想自己推算幾點到時才需要這 1 小時。",
    qEn: "What is the time difference between Taiwan and Japan?",
    aEn: "Japan is 1 hour ahead of Taiwan, and neither has daylight saving time: 12:00 noon in Taiwan is 1:00 pm in Japan. Times on a ticket are already local, so you only need the 1 hour when working out the arrival time yourself.",
  },
  {
    q: "兩個機場之間的距離怎麼查？",
    a: "輸入兩個機場代碼（IATA），工具算出大圓距離（球面近似）。機場座標來自 OurAirports 的開放資料，只收有定期航班的大、中型機場。",
    source: OURAIRPORTS,
  },
  {
    q: "飛行時間是怎麼估的？",
    a: "用 800 km/h 的巡航速度加 30 分鐘起降時間粗估。實際會因風向、航路差不少，往東飛通常比較快。",
  },
  {
    q: "怎麼算降落地幾點到、隔不隔天？",
    a: "輸入起飛當地時間，工具加上飛行時間，再換成降落地的時區。時區用瀏覽器內建的 IANA 資料，美國、歐洲、澳洲的夏令時間會依日期自動換算；台灣、日本、韓國沒有夏令時間。",
  },
];
