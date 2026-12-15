import type { Route } from "next";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";
import { TW_CITIES } from "@/shared/registry/taiwan-cities";

// 小工具名單（2026-12-07 從 site-map.ts 搬出來，工具頁登記檔整併）：一個工具一筆，選單、/tools、Ctrl+K、sitemap、llms.txt 都從這裡衍生。
// 這支會進 client（QuickJump 的 PAGE_ITEMS、選單）：**只放畫面上要用的欄位**，/tools 一句話、常見問答、sitemap 子頁這些 server 才用的放 tool-details.ts。
// 新增工具＝這裡加一筆＋tool-details.ts 加一筆（步驟見 .claude/skills/kbs-site 的「新增工具頁」）。

// 頁面清單的一筆：href、中英文名、Ctrl+K 的說明（也拿來比對關鍵字）
export interface SitePage {
  href: Route;
  zh: string;
  en: string;
  desc: string;
}

// 小工具（2026-11-24 決策表 J 系列）：頁尾只放一個「小工具」入口，完整清單在 /tools 總覽、右上角選單跟 Ctrl+K 快速跳轉。
//
// 分類只有這一套（2026-12-03 全站 UI/UX 健檢包 B，使用者選報告建議的 6 組）：右上角選單、/tools（含 /en/tools）、
// 工具頁尾的「同組小工具」、首頁「旅行工具」、日文版一覽全部吃 TOOL_GROUPS。以前選單用 TOOL_KINDS 4 類、/tools 用 OVERVIEW_GROUPS 7 組，
// 同一個台鐵工具一邊叫「旅行」一邊叫「台灣交通」，健檢報告第 1 點「工具找不到」的主因。
// 組照「旅程階段」分（2026-12-13，使用者選「依旅程階段分組」；麻糬的分類建議 content/drafts/_research/mochi-tools-taxonomy-2026-12-13.md）：
// 出發前（挑日子 → 錢與行李）→ 飛機與機場 → 在日本 → 台灣 → 架站，順序固定、選單跟 /tools 一樣；組內照瀏覽數排（features/tool-catalog/lib/tools-overview.ts）。
// 以前（12/03～12/12）是「錢與購物／天氣與行程／季節與活動（只在 /tools 另拆）」，同一趟行前準備散在三組、在日本生活的工具混在行前那兩組裡。
// note：/tools 組名下面一行「這組給誰、什麼時候用」
// （2026-12-10 小工具整理：三個主題頁 air-tools／japan-guide／open-data 拆掉，舊網址 308 到 /tools 的 #g-air／#g-jp-trip／#g-data，所以組的 id 就是對外的錨點，不要隨便改。
//  12/13 改分組時 id 照舊沿用：jp-trip＝出發前・挑日子（舊「日本旅行指南」轉過來仍是行前那組）、jp-money＝出發前・錢與行李；只有「在日本」是新的 jp-life）
export type ToolGroupId = "jp-trip" | "jp-money" | "air" | "jp-life" | "transport" | "data" | "dev";
export interface ToolGroup {
  id: ToolGroupId;
  zh: string;
  en: string;
  ja: string;
  note: string;
  noteEn: string;
}
export const TOOL_GROUPS: ToolGroup[] = [
  { id: "jp-trip", zh: "出發前・挑日子", en: "Before you go: when", ja: "旅の時期・天気", note: "排行程、請假、日本連假人潮、天氣穿搭、花季雪季與年末年始店休", noteEn: "Plan the dates: holidays, weather and what to wear, blossom and snow seasons" },
  { id: "jp-money", zh: "出發前・錢與行李", en: "Before you go: money & packing", ja: "お金・持ち物", note: "換日幣、退稅、入境、行李與行動電源、電器插頭、回台免稅、寄包裹", noteEn: "Yen, tax refunds, entry rules, luggage, plugs and what you can bring home" },
  { id: "air", zh: "飛機與機場", en: "Flights & airports", ja: "飛行機・空港", note: "今天的班機、班號、颱風停飛、機場距離、到市區、機場天氣代碼", noteEn: "Today's flights, flight numbers, airport distances, airport to city, airport weather codes" },
  { id: "jp-life", zh: "在日本・福岡生活", en: "In Japan & Fukuoka", ja: "日本での移動・暮らし", note: "城市間交通與 JR Pass、福岡票券與垃圾、地震、日文、租屋買房與留學預算", noteEn: "Getting between cities, the JR Pass, earthquakes, Japanese, and the cost of living there" },
  { id: "transport", zh: "台灣・交通", en: "Taiwan: getting around", ja: "台湾の交通", note: "高鐵、台鐵、捷運、國道客運：班次、交會、站號、票價", noteEn: "High-speed rail, railway, metro and highway buses" },
  { id: "data", zh: "台灣・資料地圖", en: "Taiwan: data maps", ja: "台湾のデータ地図", note: "政府開放資料做成的地圖與統計", noteEn: "Maps and charts built from government open data" },
  { id: "dev", zh: "架站・寫程式", en: "Web & dev", ja: "サイト運営・開発", note: "自己架站、寫程式時順手的檢查、換算、估算", noteEn: "Checks, converters and estimates for running a site and writing code" },
];
export const toolGroup = (id: ToolGroupId): ToolGroup => TOOL_GROUPS.find((g) => g.id === id)!;

// 一個工具一筆，/tools、選單、排序統計、sitemap、Ctrl+K 都吃它。新增工具：挑一組，tool-details.ts 補上線日與一句話（tsc 會擋漏掉的）。
// 同一組裡的順序＝沒有瀏覽資料時的順序，也是工具頁尾「同組小工具」挑的順序。
// 上線日（added）放 tool-details.ts：只有伺服器用得到（/tools 的「新」、統計），放這裡會跟著名單進 Ctrl+K 的 client chunk。
// desc 也拿來搜尋，把大家可能打的字寫進去（例如「畳」「坪」「令和」）。不一定在 /tools/ 底下（小港機場航班動態是 /airports/khh）。
// 2026-11-30 合併三組（UA 判斷併進爬蟲檢查、N5 卡片併進日文漢字、航班時差併進機場距離，舊網址轉址見 next.config.ts）；
// 2026-12-02 日本 9 城天氣合成 /tools/japan-weather（城市頁網址照舊，見 WEATHER_CITY_PAGES）。
export type ToolPage = SitePage & { group: ToolGroupId };
// as const 只為了拿到每個 href 的字面型別（ToolHref）：tool-details.ts 的 TOOL_DETAILS 是 Record<ToolHref, …>，少一筆 tsc 就會紅（不必等單元測試）。
// 對外的 TOOL_PAGES 其他欄位放寬成 string（36 個字面字串的聯集會讓呼叫端 TS2590）
const TOOL_LIST = [
  { group: "jp-trip", href: "/tools/my-trip", zh: "我的日本旅程", en: "My Trip", desc: "填出發日、回程日和城市，一頁看那幾天的天氣穿著、日本與台灣連假人潮、櫻花紅葉、日幣匯率、最近地震、入境與行動電源提醒（行程規劃 旅行 清單 自由行）" },
  { group: "jp-trip", href: "/tools/japan-weather", zh: "日本天氣與穿搭", en: "Japan Weather", desc: "福岡、大阪、東京、札幌、沖繩、京都、名古屋、廣島、仙台、熊本、鹿兒島、函館、金澤、岡山、米子、宮崎、佐賀、高松、愛媛松山、新潟 20 個城市現在幾度、體感幾度、跟高雄差多少，這幾天最高最低溫與穿搭，每月穿什麼、幾月去最好（切換城市、20 城今天溫度一覽）" },
  { group: "jp-trip", href: "/tools/jp-holidays", zh: "日本祝日・連假", en: "JP Holidays", desc: "日本國定假日、振替休日、黃金週、銀色週、年末年始連假幾天（2022–2099 年，依祝日法算），規劃旅行避開人潮與店休" },
  { group: "jp-trip", href: "/tools/leave-planner", zh: "請假攻略 × 日本連假人潮", en: "Leave Planner", desc: "請幾天假可以連休幾天：2027 台灣連假（春節、228、清明、端午、中秋、國慶、元旦）加請假的最佳組合，標出日本黃金週、お盆、年末年始等連假人潮期，給推薦、普通、避開；2027 請假攻略、補班、連假怎麼請" },
  { group: "jp-trip", href: "/tools/japan-compare", zh: "春節、228 去日本哪個城市", en: "Japan City Compare", desc: "春節、228 連假去日本哪個城市？選日期和 2～3 個城市（福岡、札幌、大阪、東京、沖繩…）並排比較當月氣溫、下雨天數、穿什麼、台灣各機場直飛班次、日本連假人潮、日幣匯率，產生比較卡分享；去日本哪裡好、日本城市比較" },
  { group: "jp-trip", href: "/tools/japan-visited", zh: "日本 47 都道府縣踏破地圖", en: "Japan Visited Map", desc: "你去過日本幾個縣？點地圖標住過、玩過、路過，算踏破率、經縣值與制霸稱號（九州制霸、全國制霸），台灣人視角看你走過的地方熱不熱門，產生分享圖與分享連結（日本制霸 都道府縣 踏破 経県値）" },
  { group: "jp-trip", href: "/tools/japan-new-year", zh: "日本年末年始", en: "New Year", desc: "12/29–1/3 日本跨年店家有開嗎：官廳、銀行、郵局、電車、百貨超商、神社初詣，逐日卡片，法令與官方公告標出處、標資料查證日" },
  { group: "jp-trip", href: "/tools/sakura", zh: "日本櫻花開花時間", en: "Sakura", desc: "2027 日本櫻花什麼時候開？福岡、大阪、東京、京都、札幌、沖繩、熊本、鹿兒島、函館、金澤 13 個城市的開花日與滿開日（氣象廳平年值），建議賞櫻日期、官方預測連結" },
  { group: "jp-trip", href: "/tools/koyo", zh: "日本紅葉・楓葉時間表", en: "Koyo", desc: "日本紅葉什麼時候？選城市（東京、京都、大阪、福岡、札幌等氣象廳觀測站）和你預計去的日期，算出那天楓葉、銀杏是快紅了、剛好、還是快掉光；紅葉日、黃葉日、落葉日平年日（氣象廳 1991～2020），賞楓、楓葉時期、銀杏、見頃、紅葉前線" },
  { group: "jp-trip", href: "/tools/ski-weather", zh: "滑雪場天氣", en: "Ski Weather", desc: "二世谷、白馬、藏王、輕井澤山上現在幾度、未來 3 天降雪幾公分，滑雪怎麼穿、雪季幾月、藏王樹冰、從台灣怎麼去" },
  { group: "jp-trip", href: "/tools/sapporo-snow-festival", zh: "札幌雪祭 × 春節 2027", en: "Snow Festival", desc: "2027 札幌雪祭 2/4～2/11（官網）與台灣春節連假 2/4～2/10 重疊幾天、日本當週放不放假；北海道 12～2 月氣溫、穿什麼、日出日落、從台灣怎麼飛（標查證日）" },

  { group: "jp-money", href: "/tools/jpy", zh: "日幣換匯比價", en: "JPY", desc: "台銀、玉山日幣牌價，換一筆台幣各家差多少、現在算便宜還是貴；也能把今天的匯率做成日圓換台幣速算卡，存成手機桌布" },
  { group: "jp-money", href: "/tools/japan-tax", zh: "日本消費稅・退稅", en: "Tax", desc: "含稅未稅、8%／10% 換算，順便換成台幣；2026 年 11 月新制退稅試算：稅抜 5,000 日圓門檻、預計退多少、出境海關確認的 90 天期限（先付含稅、出境再退）" },
  { group: "jp-money", href: "/tools/japan-entry", zh: "日本入境懶人包", en: "Japan Entry", desc: "Visit Japan Web 出發前清單（可勾選）、海關申報、酒菸香水與現金的免稅額度、不能帶的東西，每項附日本官方來源與更新日" },
  { group: "jp-money", href: "/tools/luggage-rules", zh: "台日行李規定速查", en: "Luggage Rules", desc: "去日本、回台灣這東西能不能帶：液體 100ml 與 1 公升夾鏈袋、剪刀刀具要託運、打火機只能隨身 1 個、電子菸、噴霧、藥品；肉乾香腸、芒果荔枝不能帶進日本，鳳梨要檢疫證明，回台灣水果肉品也不行。手提還是託運、入境會不會被沒收，附民航局、國交省、動植物檢疫出處（行李 安檢 託運 沒收 伴手禮）" },
  { group: "jp-money", href: "/tools/power-bank", zh: "行動電源帶上飛機檢查", en: "Power Bank", desc: "行動電源帶上飛機：輸入 mAh 和電壓算出幾 Wh（20000mAh＝74Wh）；100 Wh 以下可以帶、100～160 Wh 先問航空公司、超過 160 Wh 不能帶；只能手提不能託運，每人限 2 顆，機上禁止使用與充電；華航、長榮、星宇、台灣虎航、樂桃、JAL、ANA 的官網規定（充電寶 機上 安檢 鋰電池）" },
  { group: "jp-money", href: "/tools/plug-check", zh: "出國電器相容檢查", en: "Plug Check", desc: "吹風機、筆電、電鍋能帶去日本用嗎？電壓、頻率（東西日本不同）、插頭型號，要不要變壓器或轉接頭" },
  { group: "jp-money", href: "/tools/taiwan-customs", zh: "回台灣入境免稅額檢查", en: "Taiwan Customs", desc: "從日本帶回台灣：酒 1.5 公升、香菸 1 條（200 支）、其他東西 3 萬 5 千元免稅；感冒藥、保健食品每種 12 盒、隱形眼鏡、茶葉、現金限量；肉乾、水果、電子煙不能帶。走綠線還是紅線、超過多少（海關 入境 菸酒 伴手禮）" },
  { group: "jp-money", href: "/tools/tw-jp-parcel", zh: "台灣寄日本包裹運費", en: "TW-JP Parcel", desc: "台灣寄日本包裹運費比較：輸入重量，看 EMS 國際快捷、國際航空包裹、水陸海運包裹、國際 e 小包各要多少錢、幾天到、限重多少，標出最便宜與最快；日本 1 萬日圓免稅、鋰電池禁寄提醒（中華郵政 寄東西去日本 郵局 運費 代寄 伴手禮）" },

  { group: "air", href: "/tools/taiwan-fukuoka", zh: "台灣⇄福岡直飛", en: "TW⇄FUK", desc: "今天台灣各機場跟福岡之間的直飛班機、時間、狀態" },
  { group: "air", href: "/tools/tw-jp-route-changes", zh: "台日直飛航線變化", en: "TW-JP Route Changes", desc: "台灣飛日本直飛航線這一季的變化：哪條航線哪一週開始新開、停飛、加班、減班（桃園、高雄、松山、台中、台南 × 日本各機場），週長條圖＋時間軸，可以篩機場；資料是交通部 TDX 航空表定，不是歷史紀錄（新航線 停飛 加班 減班 冬班表 夏班表 直飛 日本）" },
  { group: "air", href: "/tools/flight-number", zh: "班號查詢", en: "Flight No.", desc: "輸入班號（CI110、IT241、BR101、B7 8689）查這班是哪家航空公司、飛哪兩個機場、表定幾點起降（台灣時間與當地時間）、週幾飛、飛多久，以及小港、福岡機場今天的即時狀態與近 28 天準點紀錄；共掛班號也查得到" },
  { group: "air", href: "/tools/typhoon-flights", zh: "颱風來了，小港會不會停飛", en: "Typhoon × KHH Flights", desc: "颱風來了小港機場會停飛嗎：現在有沒有颱風（日本氣象廳、台灣氣象署）、氣象署有沒有對高雄發警報、小港看板已取消與延誤幾班、福岡與日本航線狀態，只講現況不預測（颱風 停飛 取消 延誤 高雄機場 福岡）" },
  { group: "air", href: "/tools/khh-punctuality", zh: "小港機場準點率", en: "KHH On-time", desc: "小港機場（高雄 KHH）各航空公司、各航點的準點率、平均延誤、取消率，日本線與福岡線最準的是哪家；用本站自己累積的起降看板記錄算，晚 15 分鐘內算準點；高雄機場準點率、小港航班誤點統計" },
  { group: "air", href: "/airports/khh", zh: "小港機場航班動態", en: "KHH Flights", desc: "高雄小港機場接下來一小時的出發、抵達航班，延誤、取消，今天起降時間與每小時班次、常飛航點、捷運交通（高雄國際機場 KHH 航班查詢）" },
  { group: "air", href: "/tools/airport-distance", zh: "機場距離・抵達時間", en: "Distance", desc: "兩個機場代碼算大圓距離、大概飛多久；起飛當地時間加飛行時間，算降落地幾點到、隔不隔天（時差）" },
  { group: "air", href: "/tools/airport-to-city", zh: "日本機場到市區", en: "Airport to City", desc: "福岡機場到博多幾分鐘？成田、羽田、關西、中部、新千歲、那霸到市區的地鐵、電車、單軌、巴士大概時間與票價（附官方來源、更新日）" },
  { group: "air", href: "/tools/metar", zh: "METAR・Squawk 解讀", en: "METAR", desc: "貼上機場天氣電報，逐欄翻成白話：風、能見度、雲底、氣溫、氣壓，還有 VFR／IFR 分類（本地解碼）；另有雷達上 4 位數轉頻碼：7500 劫機、7600 通訊失效、7700 緊急、1200 VFR 各代表什麼" },
  { group: "air", href: "/tools/flight-poster", zh: "飛行紀錄海報", en: "Poster", desc: "貼上搭過的航線，畫成一張航線地圖海報，下載 PNG／SVG（資料不上傳）" },

  { group: "jp-life", href: "/tools/japan-intercity", zh: "日本城市間交通時間", en: "Japan Intercity", desc: "東京到大阪、東京到京都新幹線要多久、多少錢；大阪到京都、神戶、奈良，博多到熊本、長崎、由布院，札幌到小樽、函館：坐什麼車、大約幾分鐘、班次多不多、官方票價；福岡一日遊：博多、天神到太宰府、柳川、門司港、糸島怎麼去（日本 新幹線 JR 特急 移動時間 時刻表）" },
  { group: "jp-life", href: "/tools/jr-pass", zh: "JR Pass 划算計算機", en: "JR Pass", desc: "選要搭的新幹線、特急區段，算每段單買、全國 JR Pass（7 日 5 萬日圓）、JR 九州／西日本／北海道地區周遊券哪個便宜、差多少；のぞみ・みずほ利用券、2023 漲價（日本 鐵路周遊券 划算嗎 回本）" },
  { group: "jp-life", href: "/tools/fukuoka-transit-pass", zh: "福岡交通票券划算嗎", en: "Fukuoka Transit Pass", desc: "福岡市內地下鐵一日券、觸碰支付每日 640 日圓封頂、西鐵巴士 1 日券、FUKUOKA TOURIST CITY PASS 哪個划算？輸入搭幾趟、要不要去太宰府直接比較（福岡 交通 周遊券 一日券 地鐵 公車 太宰府）" },
  { group: "jp-life", href: "/tools/fukuoka-garbage", zh: "福岡垃圾怎麼丟", en: "Fukuoka Garbage Rules", desc: "福岡市家庭垃圾分類：可燃、不可燃、空瓶寶特瓶、大型垃圾（粗大ごみ）幾點丟、多久收一次、用哪種指定袋、怎麼預約（福岡 垃圾 分類 倒垃圾 粗大ごみ 燃えるごみ 租屋 長住）" },
  { group: "jp-life", href: "/tools/japan-earthquake", zh: "日本地震即時・旅客版", en: "Japan Earthquake", desc: "日本剛剛地震了嗎？氣象廳最新有感地震的時間、震央、規模、最大震度與地圖；震度 4、5 弱在室內是什麼感覺、新幹線電車會不會停、緊急地震速報與海嘯警報怎麼做（日本地震 震度 速報 旅遊 安全）" },
  { group: "jp-life", href: "/tools/kanji-jp", zh: "日文漢字・羅馬字", en: "Kanji", desc: "繁體轉日文寫法（學→学、發→発）；N5 漢字每日卡片＋10 題小測驗（進度只存在瀏覽器）；日文姓名假名轉羅馬字：護照式、標準ヘボン式、訓令式（辦護照、訂機票填英文名）" },
  { group: "jp-life", href: "/tools/area", zh: "日本換算：坪畳・元號", en: "Area", desc: "日本租屋 6畳是幾坪？坪、畳、平方公尺、平方呎互相換算，畳可選京間、江戸間，還能算每坪租金；另有令和、平成、昭和、大正、明治跟西元、民國互相換算，順便看干支生肖（R8、H31 一次看懂）" },
  { group: "jp-life", href: "/tools/rent-cost", zh: "日本租屋初期費用", en: "Rent Cost", desc: "日本租屋初期費用試算：敷金、礼金、仲介手数料（含稅，照法定上限檢查）、保証会社、火災保険、鍵交換、前家賃加總，算出要先準備多少日圓（賃貸 初期費用）" },
  { group: "jp-life", href: "/tools/japan-home-cost", zh: "日本買房・持有成本", en: "Home Cost", desc: "日本買房持有成本試算：仲介費上限、不動產取得稅、登錄免許稅、印紙稅，每年固定資產稅、都市計畫稅、管理費、修繕積立金，10 年合計換新台幣（不動産取得税 固定資産税 修繕積立金 マンション）" },
  { group: "jp-life", href: "/tools/japan-living-cost", zh: "日本留學・打工度假每月預算", en: "Living Cost", desc: "在日本留學或打工度假每個月要準備多少：房租、伙食、交通加國民健康保險、國民年金（學生納付特例）、住民稅，福岡市與東京 23 區，剛到第 1 年與第 2 年起的差別，留學生每週 28 小時資格外活動（生活費 預算 留学 ワーホリ 国保）" },

  { group: "transport", href: "/tools/thsr", zh: "高鐵待避・交會・車次", en: "THSR", desc: "高鐵慢車在哪一站停等快車、被幾班超過？輸入車次看待避站、沿途幾點幾分會跟哪些車交會（現在模式：接下來 10 分鐘），車次編號單數南下、四位數是什麼班次（依高鐵表定時刻推算，標時刻表日期）" },
  { group: "transport", href: "/tools/tra", zh: "台鐵小工具", en: "Taiwan Railway", desc: "輸入車次看這班車沿途幾點幾分在哪裡跟哪些列車交會、被誰超車（每日時刻表＋官方里程推算）；輸入車次看是自強號、莒光號還是區間車與順逆行；車站注音電報略號（臺北ㄊㄞ、臺中ㄊㄓ）；辨識普悠瑪、太魯閣、EMU3000、推拉式自強號、區間快車" },
  { group: "transport", href: "/tools/mrt", zh: "捷運：站號・月台・平行轉乘", en: "Metro", desc: "查 BL12、R10 是哪一站（台北＋高雄站號規則）、每站島式或側式月台、台北古亭東門西門同月台怎麼換線，每項附出處" },
  { group: "transport", href: "/tools/new-year-holiday-2027", zh: "2027 元旦連假交通", en: "New Year Holiday", desc: "元旦連假 1/1–1/3：國道高乘載管制、收費優惠與匝道封閉，台鐵加開 139 列次、高鐵加開 74 班次，12/31 跨年到 1/3 收假逐日時間軸，標官方出處與查證日；連假後自動改導向春節" },
  { group: "transport", href: "/tools/freeway", zh: "國道即時路況", en: "Freeway Traffic", desc: "國道現在哪裡塞：全國壅塞段數、最慢路段排行（可排序）、國 1 與國 3 南下北上壅塞條，台北到新竹、台中、嘉義、高雄現在開車大約多久（交通部 TDX，每 5 分鐘更新）" },
  { group: "transport", href: "/tools/freeway-holiday", zh: "國道連假塞車時光機", en: "Freeway Holiday", desc: "春節、228 連假國道幾點最塞：國 1、國 3、國 5 每 30 分鐘的車速熱度格，選除夕、初一、初二…看 2022～2026 歷年同一天，最塞時段排行可排序（高公局交通資料庫實測，不是預報）" },
  { group: "transport", href: "/tools/kaohsiung-transit-live", zh: "高雄捷運到站・YouBike 即時", en: "KHH Live", desc: "高雄 YouBike 全市現在幾站有車、幾站空了，高科大各校區、主要捷運站、駁二附近的站況，可借排行與離我最近（定位只在瀏覽器算）；高雄捷運紅橘線與環狀輕軌到站概況（交通部 TDX，每 3～5 分鐘更新）" },
  { group: "transport", href: "/tools/intercity-bus", zh: "國道客運路線班次票價", en: "Intercity Bus", desc: "六都與桃園機場之間的國道客運有哪些路線：台北到台中、台北到高雄、台北到機場一天幾班、要多久、票價多少、首末班，統聯・國光・和欣等業者路線可排序（客運時刻表，政府開放資料）" },

  { group: "data", href: "/tools/election-map", zh: "台灣選舉地圖", en: "Election Map", desc: "縣市長、總統、立委、議員、村里長、公投的政黨版圖與投票率，點進每個縣市看鄉鎮市區（中選會開放資料）" },
  { group: "data", href: "/tools/japan-stays", zh: "日本住宿熱度地圖", en: "Japan Stays Map", desc: "台灣人去日本都住哪裡？日本 47 都道府縣台灣人住宿人泊、占外國旅客比例、跟去年與 2019 年比，排行與韓國、香港對照（觀光廳宿泊旅行統計）" },
  { group: "data", href: "/tools/water-hardness", zh: "台灣自來水硬度地圖", en: "Water Hardness", desc: "我家的水是軟水還是硬水？選縣市鄉鎮看台水公布的自來水總硬度、分類與法定上限（300 mg/L），341 個鄉鎮市區，沒有資料的地方不猜" },
  { group: "data", href: "/tools/kaohsiung-accidents", zh: "高雄交通事故地圖", en: "Kaohsiung Accidents", desc: "警政署 A1／A2 逐案資料：高雄 2018 起的事故熱點地圖與排行、一天與一週的時段、警方初判肇因、涉入車種（排除座標填錯的事故）" },
  { group: "data", href: "/tools/air-travel-stats", zh: "台日航空旅客統計", en: "Air Travel Stats", desc: "台灣人去日本有多瘋？訪日台灣旅客逐月（2003 起）跟台灣機場國際線旅客逐年（2016 起），疫情後各自回到哪裡（民航局＋日本政府観光局）" },

  { group: "dev", href: "/tools/ai-crawlers", zh: "爬蟲檢查", en: "Crawlers", desc: "網站的 robots.txt 擋了 GPTBot、ClaudeBot 哪些 AI 爬蟲；貼一串 User-Agent 判斷是瀏覽器、搜尋引擎還是爬蟲" },
  { group: "dev", href: "/tools/csp", zh: "自架網站檢查", en: "CSP", desc: "貼上 Content-Security-Policy 逐條解釋、標出 unsafe-inline 風險；另有 Cloudflare Tunnel config、排程工作 XML（72 小時上限）、PowerShell 亂碼（BOM）、Tailwind v4 變數寫法檢查" },
  { group: "dev", href: "/tools/timestamp", zh: "時間戳記・Base64・Cron", en: "Timestamp", desc: "Unix 時間戳記（秒、毫秒）跟日期互換，顯示 UTC、台北、東京時間；Base64、URL 編碼解碼與 JWT 解碼；Cron 表達式翻成白話、列出下 5 次執行時間" },
  { group: "dev", href: "/tools/vram", zh: "顯存計算機・架站電費", en: "VRAM & Power", desc: "顯卡跑得動幾 B 模型？選顯存、量化、context 估算本機 LLM 要多少 VRAM；另有架站電費：家裡電腦 24 小時開機一年多少電費、跟租 VPS 比划不划算" },
] as const satisfies readonly ToolPage[];
export type ToolHref = (typeof TOOL_LIST)[number]["href"];
export const TOOL_PAGES: readonly (ToolPage & { href: ToolHref })[] = TOOL_LIST;

// 清單合併（2026-12-10 小工具整理，站長：「幫我整理 tools，能合併就合併」）：同一個情境、但每個成員各自對應一個大搜尋字的工具，
// /tools 與右上角選單只留主卡，其他變成主卡底下的小連結。**網址、標題、canonical、sitemap、Ctrl+K 全部不動**（成員照樣在 TOOL_PAGES 裡），
// 跟 2026-12-02 日本天氣 13 城只留一項、城市頁網址照舊是同一個做法。成員在畫面上要直接看得到（主卡下面一行），不能藏在第二頁（12/03 拆主題頁的理由）。
// key＝子頁、value＝主卡。主卡本身不能再是別人的子頁（tool-registry.test 會擋）。
// 另有「淡季才收成子連結」的季節工具（tool-details.ts 的 season），那份只管 /tools 總覽，選單不動（選單是靜態的，不知道今天幾月）。
// 2026-12-13 全部升格（使用者：「全部都升格，但是 tools 的排列方法稍微改變一下」，同時改成依旅程階段分組）：
// power-bank／taiwan-customs／japan-entry（原掛 luggage-rules）、koyo（原掛 sakura）、jr-pass（原掛 japan-intercity）各自一張卡，
// 跟原本的主卡放在同一組裡相鄰（TOOL_LIST 的順序）。機制留著，之後真的要再收成小連結時在這裡加一行就好。
export const TOOL_CHILD_PAGES: Partial<Record<ToolHref, ToolHref>> = {};

/** 這個網址（中文路徑）的主卡；它自己就是主卡（或不是工具）回 undefined */
export function toolParent(href: string): ToolHref | undefined {
  return Object.hasOwn(TOOL_CHILD_PAGES, href) ? TOOL_CHILD_PAGES[href as ToolHref] : undefined;
}

/**
 * 這個工具在清單（/tools、右上角選單）裡是不是一張主卡。子頁只有在「主卡在這個畫面不顯示」時才升成主卡：
 * 例如（12/10～12/12）英文版 luggage-rules 沒有英文頁，它的子頁 taiwan-customs、japan-entry 有英文頁，英文清單就要把它們各自列出來。
 * parentShown 預設永遠 true（中文版：全部頁面都在）。
 */
export function isTopLevelTool(href: string, parentShown: (parent: ToolHref) => boolean = () => true): boolean {
  const parent = toolParent(href);
  return !parent || !parentShown(parent);
}

// 只有英文版的工具頁：中文網址已經併進別的頁（308），英文頁先留著（2026-12-10，報告建議 (b)「只轉中文」：福岡一日遊 → /tools/japan-intercity#fukuoka，
// 但 /tools/japan-intercity 還沒有英文版）。不在 TOOL_PAGES（那邊是「中文頁一個一筆」，sitemap、選單、Ctrl+K 都吃它，列進去會把已經轉址的中文網址列進 sitemap），
// 只在要查頁名的地方（ALL_TOOL_PAGES：JSON-LD、頁名、Markdown 版）、英文 /en/tools 清單（lineEn）、英文 sitemap（app/sitemap.ts）出現。
// 英文名稱與說明在 tool-en.ts，問答在 tool-faq.ts 的 PAGE_FAQ。
export const EN_ONLY_TOOL_PAGES: (SitePage & { group: ToolGroupId; lineEn: string })[] = [
  {
    group: "jp-life",
    href: "/tools/fukuoka-day-trips" as Route,
    zh: "福岡一日遊交通",
    en: "Day Trips",
    desc: "博多、天神到太宰府、柳川、門司港、糸島怎麼去：交通方式、大約時間、適合半天或一天，附官方查詢連結（中文版在日本城市間交通的「福岡一日遊」分頁）",
    lineEn: "Day trips from Fukuoka and how to get there",
  },
];

// 13 個城市的天氣穿搭頁（2026-12-02）：不在 TOOL_PAGES（那邊一個工具一筆，總覽、選單、排序統計都吃它），
// 但 Ctrl+K 搜「福岡」「札幌」要找得到、城市頁的 JSON-LD／頁名／Markdown 版要查得到名稱，所以另放一份。
// 網址照舊（/tools/fukuoka-weather 等，每月頁 /tools/fukuoka-weather/3 也在），sitemap 另外列。
export const WEATHER_CITY_PAGES: (SitePage & { group: ToolGroupId })[] = JP_WEATHER_CITIES.map((c) => ({
  group: "jp-trip",
  href: `/tools/${c.slug}` as Route,
  zh: c.id === "fk" ? "福岡穿搭" : `${c.zh}天氣穿搭`,
  en: `${c.en} Weather`,
  desc: `${c.zh}現在幾度、體感幾度、跟高雄差多少，接下來幾天最高最低溫，每月平均氣溫與穿搭、幾月去最好，現在去${c.zh}要穿什麼（${c.ja} 天気 服装）`,
}));

// 台北・台中・高雄的天氣穿搭頁（2026-12-08，日文版需求：要來台灣的日本人看；中文版共用同一個元件）。
// 另放一份、不併進 WEATHER_CITY_PAGES（那份跟日本 JP_WEATHER_CITIES 一對一，tools-overview.test 會擋）；不進 /tools 總覽。
export const TAIWAN_WEATHER_PAGES: (SitePage & { group: ToolGroupId })[] = TW_CITIES.map((c) => ({
  group: "jp-trip",
  href: `/tools/${c.slug}` as Route,
  zh: `${c.zh}天氣穿搭`,
  en: `${c.id[0].toUpperCase()}${c.id.slice(1)} Weather`,
  desc: `${c.zh}現在幾度、體感幾度、跟東京差多少，接下來幾天最高最低溫，每月平均氣溫與穿搭、幾月去最舒服（${c.ja} 天気 服装）`,
}));

/** 工具頁的網址對照（工具＋只有英文版的頁＋城市頁）：頁面層級的查表用（JSON-LD、頁名、Markdown 版、同組小工具） */
export const ALL_TOOL_PAGES: (SitePage & { group: ToolGroupId })[] = [...TOOL_PAGES, ...EN_ONLY_TOOL_PAGES, ...WEATHER_CITY_PAGES, ...TAIWAN_WEATHER_PAGES];

// 直飛總表（2026-12-02）：每個台灣機場一頁（/tools/direct-flights-japan/khh），不在 TOOL_PAGES（那邊是「一個工具一筆」，
// 排序統計與 /tools 分組都吃它），所以 Ctrl+K 另外補。英文版的名稱在 jump-index.json（toolsEn），這裡只有中文。
const DIRECT_FLIGHT_ORIGINS: [slug: string, zh: string, en: string][] = [
  ["khh", "高雄", "Kaohsiung"],
  ["tpe", "桃園", "Taoyuan"],
  ["tsa", "松山", "Songshan"],
  ["rmq", "台中", "Taichung"],
  ["tnn", "台南", "Tainan"],
];
export const DIRECT_FLIGHT_PAGES: SitePage[] = DIRECT_FLIGHT_ORIGINS.map(([slug, zh, en]) => ({
  href: `/tools/direct-flights-japan/${slug}` as Route,
  zh: `${zh}直飛日本總表`,
  en: `${en} → Japan nonstop`,
  desc: `從${zh}機場直飛日本有哪些城市、航空公司、飛多久、距離（${slug.toUpperCase()} 直達 直飛總表 航線）`,
}));

// 日本幾月去（2026-12-07）：索引＋12 個月頁（/tools/japan-month/3）。不在 TOOL_PAGES（那邊一個工具一筆，/tools 總覽、排序統計都吃它，由總覽那邊的工人另外決定要不要列），
// 所以 Ctrl+K 搜「幾月」「1月 日本」先靠這裡找得到；sitemap 在 app/sitemap.ts 另外列。
export const JAPAN_MONTH_PAGES: SitePage[] = [
  { href: "/tools/japan-month" as Route, zh: "日本幾月去", en: "Japan by Month", desc: "日本 1～12 月去哪裡、穿什麼：9 個城市的平均氣溫與穿著、這個月的活動、日本連假、從台灣直飛多久（1月 日本 去哪裡 幾月去最好 旅遊旺季）" },
  ...Array.from({ length: 12 }, (_, i) => ({
    href: `/tools/japan-month/${i + 1}` as Route,
    zh: `${i + 1} 月去日本`,
    en: `Japan in month ${i + 1}`,
    desc: `${i + 1}月 日本 去哪裡、穿什麼、天氣、連假、櫻花、雪、直飛（${i + 1} 月 日本旅遊）`,
  })),
];
