import type { FaqItem, FaqSource } from "@/shared/registry/faq-sources";
import { coverage } from "@/features/flight-number/lib/schedule";

// 班號查詢的常見問答（2026-12-10）。數字（班號數、機場數）從資料算出來，不手寫，每週班表更新後自動跟上。
const c = coverage();
const TDX: FaqSource = { label: "交通部運輸資料流通服務平臺（TDX）", labelEn: "MOTC Transport Data eXchange (TDX)", url: "https://tdx.transportdata.tw/" };

export const FLIGHT_NUMBER_FAQ: FaqItem[] = [
  {
    q: "怎麼查一個班號是哪一班？CI110、IT 720、B7 8689 都可以嗎？",
    a: "可以。班號是兩碼航空公司代碼加數字，大小寫、空白、連字號、全形半形都行（CI110、ci 110、ＣＩ１１０ 一樣），前面的 0 會自動去掉（GK018＝GK18）。雷達呼號（CAL110、EVA2195）也會換成對旅客的班號。查到會列出航空公司、起降機場、表定起降時間（台灣時間與當地時間）、週幾飛，以及今天的即時狀態。",
    qEn: "How do I look up a flight number? Do CI110, IT 720 and B7 8689 all work?",
    aEn: "Yes. A flight number is a two-character airline code plus digits. Upper or lower case, spaces, hyphens and full-width characters all work (CI110, ci 110 and CI-110 are the same), and leading zeros are dropped (GK018 is GK18). Radio callsigns such as CAL110 or EVA2195 are converted to the passenger flight number. A match shows the airline, the two airports, scheduled times in Taiwan time and local time, which days of the week it flies, and today's live status.",
  },
  {
    q: "這個工具查得到哪些班號？資料從哪來？",
    a: `兩份資料：一是交通部 TDX 的台灣⇄日本直飛班表（目前 ${c.routes} 條單向航線、${c.operating} 個營運班號，加上共掛班號共 ${c.searchable} 個可查，更新於 ${c.generated}，每週更新）；二是小港與福岡兩座機場的即時看板（每 3 分鐘更新），以及小港看板 11 月下旬起的紀錄。台日以外的航線，只有高雄機場看板上出現過的班號查得到，而且只知道高雄這一端。`,
    qEn: "Which flight numbers can it find, and where does the data come from?",
    aEn: `Two sources. First, the Ministry of Transportation's TDX timetable of Taiwan-Japan nonstop flights (${c.routes} one-way routes and ${c.operating} operated flight numbers right now, or ${c.searchable} searchable numbers including codeshares; updated ${c.generated} and refreshed weekly). Second, the live boards of Kaohsiung and Fukuoka airports (refreshed every 3 minutes) and the Kaohsiung board history since late November. For routes other than Taiwan-Japan, only numbers that have appeared on the Kaohsiung board can be found, and only the Kaohsiung end is known.`,
    source: TDX,
  },
  {
    q: "為什麼查不到我的班號？",
    a: "常見原因有三個：一、不是台灣⇄日本的直飛（例如香港、韓國、東南亞航線，只有高雄看板上出現過的才查得到）；二、班表只涵蓋未來約 4 週，更遠的季節班次還沒公布；三、班號寫錯了航空公司代碼。查不到時會列出同一家航空公司裡數字相近的班號，回程班號通常只差 1。",
    qEn: "Why can't it find my flight number?",
    aEn: "Three common reasons: it is not a Taiwan-Japan nonstop (for Hong Kong, Korea or Southeast Asia, only numbers that have appeared on the Kaohsiung board can be found); the timetable only covers the next four weeks or so, so later seasonal flights are not published yet; or the airline code is mistyped. When nothing matches, the tool lists nearby numbers from the same airline; the return flight's number usually differs by one.",
  },
  {
    q: "共掛班號是什麼？為什麼 BR106 和 NH5802 是同一班？",
    a: "同一架飛機可以用好幾家航空公司的班號賣票，實際營運的那家叫營運班號（例如長榮 BR106），其他家賣票用的叫共掛班號（行銷班號，例如全日空 NH5802）。兩個班號查到的是同一班，頁面會標出實際營運的是哪一個。",
    qEn: "What is a codeshare number? Why are BR106 and NH5802 the same flight?",
    aEn: "One aircraft can be sold under the flight numbers of several airlines. The airline that actually flies it uses the operating number (for example EVA BR106); the others sell it under codeshare (marketing) numbers (for example ANA NH5802). Both numbers return the same flight, and the page shows which one is the operating number.",
  },
  {
    q: "表定時間是台灣時間還是當地時間？日本比台灣快幾小時？",
    a: "表定的起飛、抵達都是當地時間：台灣機場用台灣時間、日本機場用日本當地時間。日本（UTC+9）比台灣（UTC+8）快 1 小時，兩邊都沒有夏令時間，所以頁面在日本那一端另外寫出換成台灣時間的數字。飛行時間是把兩端換成同一個時區後相減算出來的表定時間，不是實測。",
    qEn: "Are the times Taiwan time or local time? How far ahead is Japan?",
    aEn: "Scheduled departure and arrival times are local: Taiwan time at Taiwanese airports and Japan local time at Japanese airports. Japan (UTC+9) is one hour ahead of Taiwan (UTC+8) and neither observes daylight saving, so the page also shows the Japan-side time converted to Taiwan time. Flight time is the scheduled time computed by putting both ends in the same time zone; it is not measured.",
  },
  {
    q: "選一個日期，能看到那天的班表嗎？是即時的嗎？",
    a: "可以，頁面下半的「選日期看當天班表」：選日期、出發與抵達機場，就列出那天表定飛的班號，依起飛時間排。它是依「星期幾」從表定推出來的，不是即時狀態：臨時取消、加班、時間調整都看不到，當天的即時狀態請查班號或看機場看板。日期超出班表涵蓋的期間（約未來 4 週）會直接說明班表只到哪天。",
    qEn: "Can I pick a date and see that day's timetable? Is it live?",
    aEn: "Yes: use \"Pick a date, see that day's timetable\" lower on the page. Choose a date and the departure and arrival airports to list the flights scheduled that day, sorted by departure time. It is derived from the timetable by day of the week and is not live status: cancellations, extra flights and changes are not shown (look up the flight number or the airport board for the day's live status). A date beyond the timetable (about four weeks ahead) shows where the timetable ends.",
  },
];
