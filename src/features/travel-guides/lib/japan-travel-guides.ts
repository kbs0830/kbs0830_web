// 日本入境懶人包／福岡一日遊交通的內容（2026-12-02）。中英文各一份，頁面跟 FAQ 共用。
// 規則：只寫在官方頁面讀到的事實；每項附官方網址；沒讀到的（票價、部分時間、QR 操作細節）不寫數字，只放官方查詢連結。
// 更新時改 GUIDE_UPDATED 並重新對照每個 src。

export const GUIDE_UPDATED = "2026-12-02";

export interface Src {
  label: string;
  labelEn: string;
  url: string;
}

export const SRC = {
  vjwGov: { label: "デジタル庁：Visit Japan Web", labelEn: "Digital Agency: Visit Japan Web", url: "https://www.digital.go.jp/policies/visit_japan_web" },
  vjwSite: { label: "Visit Japan Web 官方服務頁", labelEn: "Visit Japan Web (official service)", url: "https://services.digital.go.jp/visit-japan-web/" },
  customs: { label: "日本海關：旅客攜帶品（English）", labelEn: "Japan Customs: Passengers", url: "https://www.customs.go.jp/english/summary/passenger.htm" },
  customsLaw: { label: "日本海關：其他法令限制的物品", labelEn: "Japan Customs: Other laws and regulations", url: "https://www.customs.go.jp/english/c-answer_e/imtsukan/1801_e.htm" },
  nishitetsu: { label: "西鐵：觀光（太宰府、柳川）", labelEn: "Nishitetsu: Sightseeing (Dazaifu, Yanagawa)", url: "https://www.nishitetsu.jp/en/sightseeing/" },
  nishitetsuTicket: { label: "西鐵：車票與一日券", labelEn: "Nishitetsu: Tickets and passes", url: "https://www.nishitetsu.jp/en/ticket/" },
  dazaifu: { label: "太宰府市：交通（「旅人」觀光列車與巴士）", labelEn: "Dazaifu City: access (Tabito train and bus)", url: "https://www.city.dazaifu.lg.jp/adv/ba.php?id=93" },
  yokanavi: { label: "福岡市觀光：市內交通指南", labelEn: "Fukuoka City tourism: transport guide", url: "https://yokanavi.com/trafficguide" },
  kitakyu: { label: "福岡市觀光：福岡到北九州", labelEn: "Fukuoka City tourism: Fukuoka to Kitakyushu", url: "https://yokanavi.com/fukuoka-kitakyushu-trip/" },
  jrKyushu: { label: "JR 九州（時刻與票價查詢）", labelEn: "JR Kyushu (timetable and fares)", url: "https://www.jrkyushu.co.jp/english/" },
  nishitetsuBus: { label: "西鐵巴士・昭和巴士（見福岡市觀光交通指南）", labelEn: "Showa Bus (see Fukuoka City transport guide)", url: "https://yokanavi.com/trafficguide" },
} satisfies Record<string, Src>;

export interface Step {
  id: string;
  zh: string;
  en: string;
  zhDetail: string;
  enDetail: string;
  src: Src[];
}

/** 出發前～入境的檢查清單（可勾選）。只寫官方頁面確認到的事 */
export const ENTRY_STEPS: Step[] = [
  {
    id: "vjw",
    zh: "到 Visit Japan Web 官方站註冊",
    en: "Register on the official Visit Japan Web site",
    zhDetail: "這是デジタル庁的網路服務，可以先登錄入國審查、海關申報與免稅購物所需的資料。網址只認 services.digital.go.jp（政府網域），別從廣告或轉貼連結進去。",
    enDetail: "A Digital Agency web service where you can register the information needed for immigration, customs declaration and tax-free shopping in advance. Only use the services.digital.go.jp address (a government domain), not links from ads or reposts.",
    src: [SRC.vjwGov, SRC.vjwSite],
  },
  {
    id: "immigration",
    zh: "登錄入國審查資料",
    en: "Register your immigration (landing) information",
    zhDetail: "官方說明這項服務涵蓋「入國審查」的登錄。要填哪些欄位、護照怎麼輸入，以官方站畫面為準（我沒有驗證到逐欄說明，所以不在這裡列）。",
    enDetail: "The official description says the service covers immigration registration. Which fields to fill in, and how to enter your passport, follow the official site (I could not verify field-by-field instructions, so they are not listed here).",
    src: [SRC.vjwGov],
  },
  {
    id: "customs",
    zh: "登錄海關申報（攜帶品）",
    en: "Complete the customs declaration",
    zhDetail: "日本海關頁面建議行李內容可用 Visit Japan Web 電子申報。申報前先對照下面的免稅額度與現金門檻。",
    enDetail: "Japan Customs suggests declaring your baggage electronically via Visit Japan Web. Check the duty-free allowances and the cash threshold below first.",
    src: [SRC.customs],
  },
  {
    id: "allowance",
    zh: "確認免稅額度沒有超過",
    en: "Check you are within the duty-free allowance",
    zhDetail: "",
    enDetail: "",
    src: [SRC.customs],
  },
  {
    id: "cash",
    zh: "現金超過 100 萬日圓要申報",
    en: "Declare cash over ¥1,000,000",
    zhDetail: "",
    enDetail: "",
    src: [SRC.customs],
  },
  {
    id: "banned",
    zh: "檢查有沒有不能帶的東西",
    en: "Check for items you cannot bring",
    zhDetail: "",
    enDetail: "",
    src: [SRC.customs, SRC.customsLaw],
  },
  {
    id: "shots",
    zh: "出發前把畫面截圖存在手機",
    en: "Screenshot your registration screens before you leave",
    zhDetail: "這是一般建議，不是官方規定：機場網路不一定順。官方站的各項畫面以實際操作為準。",
    enDetail: "A general tip, not an official rule: airport Wi-Fi is not always reliable. What the official site shows is what counts.",
    src: [SRC.vjwSite],
  },
];

/** 免稅額度（每位成人；日本海關英文頁）*/
export const ALLOWANCES: { zh: string; en: string; value: string; valueEn: string }[] = [
  { zh: "酒類", en: "Alcoholic beverages", value: "3 瓶（每瓶約 760cc）", valueEn: "3 bottles (about 760cc each)" },
  { zh: "菸捲", en: "Cigarettes", value: "200 支", valueEn: "200 cigarettes" },
  { zh: "雪茄", en: "Cigars", value: "50 支", valueEn: "50 cigars" },
  { zh: "加熱式菸草", en: "Heat-not-burn tobacco", value: "10 盒等（細節見海關頁面）", valueEn: "10 packages etc. (see the Customs page for details)" },
  { zh: "其他菸草", en: "Other tobacco", value: "250 公克（多種菸品合計）", valueEn: "250 g (combined total)" },
  { zh: "香水", en: "Perfume", value: "2 盎司（約 56ml）", valueEn: "2 ounces (about 56 ml)" },
  { zh: "其他物品", en: "Everything else", value: "海外市價合計不超過 20 萬日圓（單件低於 1 萬日圓的不計入）", valueEn: "Total overseas market value under ¥200,000 (items under ¥10,000 each are not counted)" },
];

export const BANNED_ZH = [
  "禁止攜入：海洛因、古柯鹼、MDMA、鴉片、大麻、興奮劑等毒品；手槍等槍枝、子彈與槍枝零件；炸藥；偽造的貨幣、有價證券與信用卡；色情、兒童色情物品；侵害智慧財產權的物品（仿冒品）。",
  "限制攜入：動植物要先接受動物或植物檢疫；藥品與化妝品有數量限制（海關頁寫醫藥品 2 個月用量、化妝品 24 次用量）；獵槍、空氣槍、刀劍未經許可不能帶。",
  "其他法令：食品、植物、狂犬病防治法列管的動物，以及偶蹄類、家禽等動物的肉品、香腸、火腿，都在海關列的「需要其他法令許可」清單裡。",
];
export const BANNED_EN = [
  "Prohibited: narcotics such as heroin, cocaine, MDMA, opium, cannabis and stimulants; handguns and other firearms, ammunition and gun parts; explosives; counterfeit currency, securities and credit cards; pornography and child pornography; goods that infringe intellectual property (counterfeits).",
  "Restricted: animals and plants must pass animal or plant quarantine; medicines and cosmetics have quantity limits (the Customs page states a 2-month supply of medicine and 24 uses of cosmetics); hunting guns, air guns and swords need permission.",
  "Other laws: food, plants, animals listed under the rabies law, and meat, sausage and ham from cloven-hoofed animals and poultry appear in Customs' list of articles that need approval under other laws.",
];

export interface DayTrip {
  id: string;
  name: string;
  nameEn: string;
  from: string;
  fromEn: string;
  /** 官方頁面讀到的交通方式與時間；沒讀到的不寫 */
  how: string;
  howEn: string;
  /** 官方沒給或我沒讀到的部分，老實說 */
  unknown: string;
  unknownEn: string;
  stay: string;
  stayEn: string;
  src: Src[];
}

export const DAY_TRIPS: DayTrip[] = [
  {
    id: "dazaifu",
    name: "太宰府",
    nameEn: "Dazaifu",
    from: "從天神（西鐵福岡站）",
    fromEn: "From Tenjin (Nishitetsu Fukuoka)",
    how: "西鐵特急從西鐵福岡（天神）到西鐵二日市約 13 分鐘，在二日市換乘太宰府線到太宰府。太宰府市也介紹「旅人」觀光列車（從西鐵福岡站出發）與「旅人」巴士（從 JR 博多站、福岡機場不用換車）。",
    howEn: "The Nishitetsu limited express takes about 13 minutes from Nishitetsu Fukuoka (Tenjin) to Nishitetsu Futsukaichi, where you change to the Dazaifu Line. Dazaifu City also lists the “Tabito” sightseeing train (from Nishitetsu Fukuoka) and the “Tabito” bus (no transfer from JR Hakata Station or Fukuoka Airport).",
    unknown: "太宰府線那一段的分鐘數與票價，官方頁面沒列，請用西鐵的時刻與票價查詢。",
    unknownEn: "The Dazaifu Line leg's minutes and fare are not given on the official pages; use Nishitetsu's timetable and fare lookup.",
    stay: "半天",
    stayEn: "Half a day",
    src: [SRC.nishitetsu, SRC.nishitetsuTicket, SRC.dazaifu],
  },
  {
    id: "yanagawa",
    name: "柳川",
    nameEn: "Yanagawa",
    from: "從天神（西鐵福岡站）",
    fromEn: "From Tenjin (Nishitetsu Fukuoka)",
    how: "西鐵天神大牟田線，特急約 45 分鐘到西鐵柳川站。西鐵官網有含遊船、用餐的柳川套票（Yanagawa Tokumori Kippu、Yuttari Yanagawa Kippu）與太宰府・柳川觀光票。",
    howEn: "On the Nishitetsu Tenjin Omuta Line, the limited express takes about 45 minutes to Nishitetsu Yanagawa. Nishitetsu lists Yanagawa tickets that bundle boat rides and meals (Yanagawa Tokumori Kippu, Yuttari Yanagawa Kippu) and a Dazaifu/Yanagawa sightseeing ticket.",
    unknown: "單程票價與套票價格，我沒在官方頁面讀到數字，請看西鐵車票頁。",
    unknownEn: "I did not find fare or ticket prices on the official pages; see Nishitetsu's ticket page.",
    stay: "半天到一天",
    stayEn: "Half a day to a day",
    src: [SRC.nishitetsu, SRC.nishitetsuTicket],
  },
  {
    id: "mojiko",
    name: "門司港",
    nameEn: "Mojiko",
    from: "從博多",
    fromEn: "From Hakata",
    how: "門司港在北九州市。福岡市觀光官網寫：從福岡市到北九州市，新幹線約 15 分鐘（開車約 1 小時）。",
    howEn: "Mojiko is in Kitakyushu City. Fukuoka City's tourism site says Fukuoka to Kitakyushu takes about 15 minutes by Shinkansen (about 1 hour by car).",
    unknown: "從新幹線下車的站到門司港的轉乘、全程時間與票價，我沒在官方頁面讀到，請用 JR 九州的查詢。",
    unknownEn: "The transfer from the Shinkansen stop to Mojiko, the total journey time and fares were not on the official pages I read; use JR Kyushu's lookup.",
    stay: "半天到一天",
    stayEn: "Half a day to a day",
    src: [SRC.kitakyu, SRC.jrKyushu],
  },
  {
    id: "itoshima",
    name: "糸島",
    nameEn: "Itoshima",
    from: "從天神、博多巴士總站",
    fromEn: "From Tenjin / Hakata Bus Terminal",
    how: "福岡市觀光官網的交通指南寫，昭和巴士的直達巴士「West Coast Liner」往北崎・糸島方向：從天神約 50～60 分鐘，從博多巴士總站約 60～70 分鐘。",
    howEn: "Fukuoka City's transport guide lists Showa Bus's direct “West Coast Liner” toward the Kitazaki/Itoshima coast: about 50–60 minutes from Tenjin and 60–70 minutes from Hakata Bus Terminal.",
    unknown: "電車路線（JR）的時間與票價、巴士票價，我沒在官方頁面讀到，請查昭和巴士與 JR 九州。糸島市觀光官網我讀不到，不在這裡引用。",
    unknownEn: "Train (JR) times and fares and the bus fare were not on the official pages I read; check Showa Bus and JR Kyushu. I could not open the Itoshima city tourism site, so it is not cited here.",
    stay: "半天到一天",
    stayEn: "Half a day to a day",
    src: [SRC.yokanavi, SRC.jrKyushu],
  },
];

export const AIRPORT_NOTE = { zh: "福岡空港站到博多站約 5 分鐘、到天神約 11 分鐘（福岡市觀光官網）。", en: "Fukuoka Airport Station to Hakata Station is about 5 minutes, to Tenjin about 11 minutes (Fukuoka City tourism site)." };
