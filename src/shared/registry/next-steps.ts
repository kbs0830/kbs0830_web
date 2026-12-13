import type { Route } from "next";
import { hasEnglish, hasJapanese, type Locale } from "@/shared/i18n/config";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { toolJa } from "@/shared/registry/tool-ja";

// 「接著用」（2026-12-07）：工具頁頁尾最多 2 個小 chip，告訴人「看完這個，下一步通常是什麼」。
// 背景：真人一週 255 sessions，一半從 Google 直接落在某個工具頁，49% 不到 10 秒就走（拿到答案就走）。
// 使用者（2026-12-07）：「讓頁面不要那麼亂，推薦就留 1-2 個，沒什麼相關的就拿掉」→ 手寫「強相關」的下一步，每頁最多 2 個，
// 找不到強相關的就 0 個（不退回同組硬湊）。每一筆的一句話寫的是「為什麼接著看這個」（情境），放在 chip 的 title 跟 aria-description。
// 英文：沒有英文版的工具不出現、英文那句不能有漢字。日文：目標要在 TOOL_JA 且有 ja 那句。
// 新增工具：想想「看完它的人下一步最自然做什麼」，有就加一筆；單元測試擋「連到不存在的頁面」「連到自己」「超過 2 個」。
// 城市天氣頁、航線頁不在 TOOL_PAGES，這裡不接（另有負責的人）。只有英文版的工具頁（EN_ONLY_TOOL_PAGES）可以當來源與目標。

type Step = { href: Route; zh: string; en: string; ja?: string };
const s = (href: string, zh: string, en: string, ja?: string): Step => ({ href: href as Route, zh, en, ja });

export const NEXT_STEPS: Record<string, Step[]> = {
  "/tools/jpy": [s("/tools/japan-tax", "到了日本買東西，算含稅價跟能退多少稅", "Shopping in Japan? Work out the tax-inclusive price and your refund", "買い物の税込価格と免税でいくら戻るか計算")],
  "/tools/jr-pass": [s("/tools/japan-intercity", "算完划不划算，再看每一段要坐多久、多少錢", "Pass or no pass — now check travel time and fare for each leg", "区間ごとの所要時間と運賃を確認"), s("/tools/my-trip", "把日期跟城市排成一頁行程", "Put your dates and cities on one trip page", "日程と都市を一枚の旅程に")],
  "/tools/fukuoka-transit-pass": [s("/tools/airport-to-city", "剛落地：從福岡機場到市區要多久、多少錢", "Just landed? See how long it takes from the airport into the city"), s("/tools/japan-intercity", "要離開福岡去別的城市，看坐車多久、多少錢", "Leaving Fukuoka? Check travel time and fare between cities")],
  "/tools/tw-jp-parcel": [s("/tools/japan-tax", "收件人在日本買東西，算含稅價跟能退多少稅", "Shopping in Japan? Work out tax-inclusive prices and refunds"), s("/tools/taiwan-customs", "反過來從日本帶回台灣，看免稅額", "Going the other way? Check Taiwan's duty-free limits")],
  // /tools/fukuoka-garbage：2026-12-12 使用者實玩「『接著用』還推交通票券和留學預算，跟垃圾無關」→ 沒有強相關的，0 個
  "/tools/khh-punctuality": [s("/tools/taiwan-fukuoka", "看今天台灣飛福岡的班機現在實際狀況", "See today's Taiwan to Fukuoka flights as they are now")],
  "/tools/my-trip": [s("/tools/jr-pass", "城市之間移動多，算 JR Pass 划不划算", "Moving between cities a lot? See if a JR Pass pays off", "都市間の移動が多いならJRパスが得か計算"), s("/tools/jpy", "出發前看哪裡換日幣最便宜", "Before you go: where to get yen for less", "出発前に円の両替が安いところ")],
  "/tools/japan-tax": [
    s("/tools/jpy", "退稅的錢要換日幣，先比哪家銀行比較划算", "Need yen for it? Compare which bank gives the best rate", "円が必要なら、どの銀行がお得か比較"),
    s("/tools/taiwan-customs", "買完要帶回台灣，看菸酒、藥妝有沒有超過免稅額", "Taking it home? Check Taiwan's duty-free limits", "台湾に持ち込む前に免税範囲を確認"),
  ],
  "/tools/power-bank": [
    s("/tools/taiwan-customs", "行李裡的電池顧好了，回台灣前再看菸酒、藥妝有沒有超過免稅額", "Batteries sorted; next, Taiwan duty-free limits for the trip home", "電池の確認が済んだら、台湾入国の免税範囲もチェック"),
    s("/tools/japan-entry", "去日本的話，順便看入境前要準備什麼", "Going to Japan? See what to prepare before you land"),
  ],
  "/tools/luggage-rules": [
    s("/tools/power-bank", "行動電源只能手提：算一下幾 Wh、能帶幾顆", "Power banks go in the cabin: check the Wh and how many"),
    s("/tools/taiwan-customs", "回台灣前，看菸酒、藥妝有沒有超過免稅額", "Heading home? Check Taiwan's duty-free limits"),
  ],
  "/tools/taiwan-customs": [s("/tools/japan-tax", "在日本結帳前，先算含稅價跟能退多少稅", "Before you pay in Japan, work out tax and refunds", "日本での買い物の税込価格と免税額を計算")],
  "/tools/japan-intercity": [
    s("/tools/airport-to-city", "剛落地要先進市區：機場到市中心要多久、多少錢", "Just landed? See how long it takes from the airport into the city"),
    s("/tools/japan-weather", "要去的城市現在幾度、穿什麼", "How cold is the city you are heading to, and what to wear"),
  ],
  "/tools/rent-cost": [
    s("/tools/area", "看房源寫 6 畳，換成坪跟平方公尺是多大", "A listing says 6 tatami; see how big that is in tsubo and square meters"),
    s("/tools/jpy", "初期費用要付日幣，先比哪家銀行比較便宜", "The move-in cost is paid in yen; compare banks first", "初期費用は円払い。まず銀行のレートを比較"),
  ],
  "/tools/japan-living-cost": [
    s("/tools/rent-cost", "房租談好之後，算入住前要先付多少", "Once the rent is settled, work out the move-in cost"),
    s("/tools/jpy", "每月生活費要換日幣，先比哪家銀行比較便宜", "You will need yen every month; compare banks first"),
  ],
  "/tools/area": [s("/tools/rent-cost", "房間大小確定後，算入住前要付多少錢", "Once you know the room size, work out the move-in cost")],
  "/tools/japan-entry": [
    s("/tools/japan-tax", "入境前順便看免稅額度與退稅怎麼算", "Next, how duty-free allowances and tax refunds work"),
    s("/tools/plug-check", "行李打包前，確認電器能不能在日本用", "Before you pack, check your appliances work in Japan", "荷造り前に家電が日本で使えるか確認"),
  ],
  "/tools/japan-earthquake": [s("/tools/japan-weather", "地震看完，再看目的地這幾天的天氣與穿搭", "Next, the weather at your destination this week")],
  "/tools/plug-check": [s("/tools/japan-entry", "電器確認好了，接著看入境前要準備什麼", "Appliances sorted; next, what to prepare before entering Japan")],
  "/tools/jp-holidays": [
    s("/tools/leave-planner", "排 2027 年的假：請幾天假可以連休幾天", "Planning 2027 leave? See how many days off each leave day buys"),
    s("/tools/japan-new-year", "年底連假去的話，看 12/29～1/3 哪些店沒開", "Going over New Year? See what is closed from 29 Dec to 3 Jan"),
  ],
  "/tools/leave-planner": [s("/tools/jp-holidays", "想看日本每個月哪裡人潮多、完整的祝日與連假", "Want Japan's full holiday list and the quietest months?")],
  "/tools/japan-new-year": [s("/tools/jp-holidays", "再對一次日本國定假日與連假，避開人潮", "Check Japanese public holidays and long weekends too", "祝日・連休もあわせて確認")],
  "/tools/japan-weather": [s("/tools/japan-entry", "天氣看完了，接著看入境前要準備什麼", "Weather checked; next, what to prepare before entering Japan")],
  "/tools/sakura": [s("/tools/japan-weather", "賞櫻那幾天要穿什麼，看目的地的天氣", "What to wear for blossom season: check the destination's weather", "お花見の時期の服装は、行き先の天気で確認")],
  "/tools/koyo": [s("/tools/japan-weather", "選好日期後，看目的地現在幾度、要穿什麼", "Dates set? Check the destination's weather and what to wear", "日程が決まったら、行き先の天気と服装を確認")],
  "/tools/ski-weather": [s("/tools/sapporo-snow-festival", "2 月去北海道，雪祭日期跟春節連假怎麼對", "Going to Hokkaido in February? See how the Snow Festival lines up with Lunar New Year")],
  "/tools/sapporo-snow-festival": [s("/tools/ski-weather", "想順便滑雪，看雪場現在幾度、下不下雪", "Want to ski too? See temperature and snow at the resorts")],
  // 只剩英文版的一日遊頁（中文版 2026-12-10 併進 /tools/japan-intercity）：這筆只有英文頁用得到
  "/tools/fukuoka-day-trips": [s("/tools/japan-weather", "出遊前看福岡幾度、要穿什麼", "Before heading out, check Fukuoka's weather and what to wear")],
  "/tools/taiwan-fukuoka": [
    s("/tools/airport-to-city", "落地福岡後，從機場到市區要多久、多少錢", "After landing, how long and how much from the airport into the city"),
    s("/tools/airport-distance", "看這條航線多遠、飛多久、當地幾點到", "See how far it is, how long it flies and the local arrival time"),
  ],
  "/airports/khh": [
    s("/tools/taiwan-fukuoka", "要去福岡的話，直接看各機場的直飛班機", "Heading to Fukuoka? See nonstop flights from every Taiwan airport"),
    s("/tools/metar", "延誤了？看機場天氣電報是不是天氣的關係", "Delayed? Read the airport weather report to see if weather is the reason"),
  ],
  "/tools/flight-number": [
    s("/airports/khh", "想看今天小港機場整體的起降與延誤", "See all of today's Kaohsiung departures, arrivals and delays"),
    s("/tools/airport-distance", "看這條航線多遠、飛多久、當地幾點到", "See how far the route is and the local arrival time"),
  ],
  "/tools/airport-distance": [s("/tools/airport-to-city", "確定飛哪裡後，查從機場進市區的路", "Once you know where you land, plan the trip into the city")],
  // 機場進市區：下一步是市區交通券；福岡一日遊在 japan-intercity 的 #fukuoka 分頁（英文版同一頁講城市間移動）
  "/tools/airport-to-city": [
    s("/tools/fukuoka-transit-pass", "進了市區要搭地鐵、巴士：算一日券、福岡市內交通券划不划算", "In the city next? See whether a Fukuoka transit pass pays off"),
    s("/tools/japan-intercity", "在福岡有空檔，太宰府、柳川怎麼去；也能查城市間要坐多久", "Got a free day? Check travel time and fare to Dazaifu, Yanagawa or other cities"),
  ],
  "/tools/typhoon-flights": [s("/tools/taiwan-fukuoka", "颱風看完，再看今天台灣飛福岡的班機現在實際狀況", "Next, how today's Taiwan to Fukuoka flights are running right now")],
  "/tools/metar": [s("/airports/khh", "想看今天小港機場的班機與延誤", "See today's Kaohsiung airport flights and delays")],
  "/tools/flight-poster": [s("/tools/airport-distance", "想知道哪條航線最遠、飛多久", "Curious how far and how long a route is")],
  "/tools/air-travel-stats": [s("/tools/taiwan-fukuoka", "想看今天台灣飛福岡有哪些班機", "See today's Taiwan to Fukuoka flights")],
  "/tools/tra": [s("/tools/thsr", "要快一點，看高鐵慢車在哪一站停等快車", "Need speed? See where a slow THSR train waits for a faster one", "急ぐなら台湾新幹線の料金と早割をチェック")],
  "/tools/thsr": [s("/tools/tra", "不趕時間，看台鐵車次沿途在哪裡交會", "Not in a hurry? See where a Taiwan Railway train crosses others", "花蓮・台東方面は台鉄で：悠遊カードで乗れる列車を確認")],
  "/tools/mrt": [s("/tools/kaohsiung-transit-live", "到了高雄，看哪裡有 YouBike、捷運有車嗎", "In Kaohsiung? See YouBike availability and metro status")],
  "/tools/kaohsiung-transit-live": [s("/tools/mrt", "想查捷運站號、月台與轉乘位置", "Look up metro station codes, platforms and transfers")],
  "/tools/freeway": [s("/tools/intercity-bus", "不想開車，看國道客運有哪些班次票價", "Not driving? See highway bus schedules and fares")],
  "/tools/intercity-bus": [s("/tools/freeway", "看國道現在哪裡塞，估一下路上要多久", "See where the freeway is jammed to estimate travel time")],
  "/tools/ai-crawlers": [s("/tools/csp", "擋完爬蟲，再檢查 CSP 與 Tunnel 設定", "Crawlers handled; now check your CSP and tunnel config")],
  "/tools/csp": [s("/tools/ai-crawlers", "也確認 robots.txt 有沒有擋到 AI 爬蟲", "Also check whether robots.txt blocks AI crawlers")],
};

export type NextStep = { href: Route; title: string; why: string };

/** 每頁最多幾個（使用者 2026-12-07：推薦留 1-2 個就好） */
export const MAX_STEPS = 2;

/** 這個中文網址在這個語言有沒有頁面可連 */
function available(href: string, locale: Locale): boolean {
  if (locale === "en") return hasEnglish(href) && !!TOOL_EN[href];
  if (locale === "ja") return hasJapanese(href) && !!toolJa(href);
  return true;
}

const zhName = (href: string) => ALL_TOOL_PAGES.find((t) => t.href === href)?.zh ?? href;

/** 工具頁網址 → 接著用（最多 2 個）；不是工具頁、或沒有強相關的就回空陣列 */
export function nextSteps(href: string, locale: Locale = "zh-Hant"): NextStep[] {
  return (NEXT_STEPS[href] ?? []).flatMap((step) => {
    if (step.href === href || !available(step.href, locale)) return [];
    const why = locale === "en" ? step.en : locale === "ja" ? step.ja : step.zh;
    if (!why) return [];
    const title = locale === "en" ? TOOL_EN[step.href].name : locale === "ja" ? toolJa(step.href)!.name : zhName(step.href);
    return [{ href: step.href, title, why }];
  }).slice(0, MAX_STEPS);
}
