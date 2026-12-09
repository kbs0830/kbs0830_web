// 台鐵車種介紹與判斷（2026-12-02）。
// 出處：中文維基百科〈自強號列車〉〈莒光號列車〉〈臺鐵區間車〉〈台鐵TEMU1000型電聯車〉〈台鐵TEMU2000型電聯車〉〈台鐵EMU3000型電聯車〉
// 〈推拉式自強號〉〈台鐵EMU700型電聯車〉〈鳴日號列車〉〈藍皮解憂號〉（2026-12-02 讀取，CC BY-SA 4.0；不是台鐵官方文件）。
// 只寫條目裡有講的；塗裝會因改色、彩繪活動變化，所以頁面上標「多數」「條目寫」。要訂票、查班次請以台鐵官網為準。

export type TypeId = "local" | "fast-local" | "chu-kuang" | "tze-pp" | "tze-emu3000" | "tze-puyuma" | "tze-taroko" | "tze-dr" | "tour" | "fu-hsing";

export interface TrainType {
  id: TypeId;
  zh: string;
  en: string;
  /** 一句話 */
  oneZh: string;
  oneEn: string;
  reserved: "yes" | "no" | "tour";
  /** 外觀／車型特徵 */
  lookZh: string;
  lookEn: string;
  seatZh: string;
  seatEn: string;
  stopsZh: string;
  stopsEn: string;
  /** 看車次怎麼判斷 */
  numberZh: string;
  numberEn: string;
  /** 已停駛或很少見時的提醒 */
  noteZh?: string;
  noteEn?: string;
}

export const TRAIN_TYPES: TrainType[] = [
  {
    id: "local", zh: "區間車", en: "Local (Qujian)",
    oneZh: "各站停車、不對號，班次最多，通勤用。", oneEn: "Stops at every station, no reserved seats, the most frequent service; built for commuting.",
    reserved: "no",
    lookZh: "通勤型電聯車（EMU500、600、700、800、900 型）；支線有柴油客車（45DR1000 型）。EMU700 是 8 輛固定編組，EMU900 是 10 輛固定編組。", lookEn: "Commuter electric multiple units (EMU500, 600, 700, 800, 900); diesel railcars (45DR1000) on branch lines. The EMU700 is a fixed 8-car set and the EMU900 a fixed 10-car set.",
    seatZh: "不對號，先到先坐；EMU700 的座椅是「非」字形配置（連結處一字形）。", seatEn: "No seat reservations; sit anywhere free. The EMU700 has a mixed layout (rows of seats facing the aisle near the car ends).",
    stopsZh: "每一站都停。", stopsEn: "Every station.",
    numberZh: "4 位數：1101–1699、2101–2899、3101–3899、4101–4899（依地區）。", numberEn: "4 digits: 1101–1699, 2101–2899, 3101–3899, 4101–4899 (by region).",
  },
  {
    id: "fast-local", zh: "區間快車", en: "Fast local (Qujian Kuai)",
    oneZh: "跟區間車同一種車，但跳過部分小站，不對號。", oneEn: "The same trains as Local, but skipping some small stations; still no reserved seats.",
    reserved: "no",
    lookZh: "看起來跟區間車一樣（同樣是通勤型電聯車）；2007 年 EMU700 加入後，區間快車與區間車的使用車型基本上沒有差別。", lookEn: "Looks like a Local, because it is the same commuter EMU; since the EMU700 arrived in 2007 the two use essentially the same equipment.",
    seatZh: "不對號。", seatEn: "No seat reservations.",
    stopsZh: "不停靠部分車站。", stopsEn: "Skips some stations.",
    numberZh: "4 位數、後兩碼在 01–99：1001–1099、2001–2099、3001–3099、4001–4099。", numberEn: "4 digits ending 01–99 in the thousand blocks: 1001–1099, 2001–2099, 3001–3099, 4001–4099.",
  },
  {
    id: "chu-kuang", zh: "莒光號", en: "Chu-Kuang Express",
    oneZh: "次於自強號的對號列車，由機車牽引客車廂。", oneEn: "The reserved-seat class below Tze-Chiang, hauled by a locomotive.",
    reserved: "yes",
    lookZh: "機車頭牽引的客車廂（動力集中式）。條目寫電氣化後車身塗成橘色加一條白線；後期的客車廂有雙車門（自動門）。", lookEn: "Locomotive-hauled coaches (push from one end, power concentrated). The article says the bodies were painted orange with a white stripe after electrification; later cars have double doors.",
    seatZh: "對號座。", seatEn: "Reserved seats.",
    stopsZh: "停靠站比自強號多；班次持續減少。", stopsEn: "More stops than Tze-Chiang; the number of services keeps falling.",
    numberZh: "3 位數 501–799（5 開頭西幹線、6 開頭東幹線、7 開頭南迴線）。", numberEn: "3 digits, 501–799 (5xx Western Trunk, 6xx eastern line, 7xx South-Link).",
    noteZh: "條目寫：機車頭老舊故障多，2026 年 7 月 1 日改點把 4 班莒光（511、516、521、510 次）換成普悠瑪、新自強、區間快。", noteEn: "The article says old locomotives break down often, and at the 1 July 2026 timetable change four Chu-Kuang services (Nos. 511, 516, 521, 510) were replaced by Puyuma, new Tze-Chiang and fast-local trains.",
  },
  {
    id: "tze-pp", zh: "自強號：推拉式", en: "Tze-Chiang: push-pull",
    oneZh: "自強號主力車型之一，前後各一個機車頭、中間是客車廂。", oneEn: "A main Tze-Chiang type: a locomotive at each end with coaches in between.",
    reserved: "yes",
    lookZh: "編組是機車頭＋若干客車廂＋機車頭，一拉一推（1996 年起營運）；一般班次 12 節車廂。機車頭原本是 E1000 型，2024-09 起 E500 型接手。", lookEn: "Locomotive + coaches + locomotive, one pulling and one pushing (in service since 1996); a regular set has 12 cars. The locomotives were the E1000 class; E500 locomotives took over from September 2024.",
    seatZh: "對號座。", seatEn: "Reserved seats.",
    stopsZh: "依班次而定（直達、半直達、停站較多都有）。", stopsEn: "Varies by train (express, semi-express and more-stops services all exist).",
    numberZh: "3 位數 101–399，跟其他自強號共用號段，車次分不出車型。", numberEn: "3 digits, 101–399, shared with the other Tze-Chiang types; the number does not tell the type.",
  },
  {
    id: "tze-emu3000", zh: "自強號：EMU3000（新自強）", en: "Tze-Chiang: EMU3000 (new Tze-Chiang)",
    oneZh: "2021 年底上線的新一代電聯車，12 輛固定編組。", oneEn: "The new electric multiple unit that entered service in late 2021; a fixed 12-car set.",
    reserved: "yes",
    lookZh: "條目寫：車身主要為白色、駕駛艙黑色玻璃搭配白色車頭，車廂連接處附近上緣有彩色邊條，整體極簡。", lookEn: "The article describes a mostly white body, black cab glass with a white nose, and coloured edge stripes near the car joints; very minimal styling.",
    seatZh: "對號座，標準車型不開放無座票（站票）；部分班次附掛商務車廂「騰雲座艙」。", seatEn: "Reserved seats; the standard sets do not sell standing tickets. Some trains carry a business car called “Tengyun”.",
    stopsZh: "依班次而定。", stopsEn: "Varies by train.",
    numberZh: "3 位數 101–399。", numberEn: "3 digits, 101–399.",
  },
  {
    id: "tze-puyuma", zh: "自強號：普悠瑪", en: "Tze-Chiang: Puyuma (TEMU2000)",
    oneZh: "傾斜式列車，主要跑東部幹線，2013 年首航。", oneEn: "A tilting train, mainly on the eastern line; first run in 2013.",
    reserved: "yes",
    lookZh: "條目寫：以白色為底、紅色系塗裝，車窗下有兩條紅線，車身兩側有草書體的「TRA」字樣。", lookEn: "The article describes a white body with red livery, two red lines under the windows, and a cursive “TRA” on both sides.",
    seatZh: "對號座，只賣當日當次車票、不開放站票（傾斜式列車）。", seatEn: "Reserved seats; same-day tickets for that train only, no standing tickets (tilting trains).",
    stopsZh: "依班次而定。", stopsEn: "Varies by train.",
    numberZh: "3 位數 101–399（2013 年首航曾是加班車 5208 次）。", numberEn: "3 digits, 101–399 (its first run in 2013 was the extra train No. 5208).",
  },
  {
    id: "tze-taroko", zh: "自強號：太魯閣", en: "Tze-Chiang: Taroko (TEMU1000)",
    oneZh: "第一代傾斜式列車，2007 年起營運，目前主要跑樹林—知本。", oneEn: "The first tilting train, in service since 2007; now mainly Shulin–Zhiben.",
    reserved: "yes",
    lookZh: "條目寫：白色為底，車窗附近塗灰黑色與橘色，車頭有「TRA」、車身側面有代表太魯閣列車的字樣；8 輛一列。", lookEn: "The article describes a white body with dark-grey and orange around the windows, “TRA” on the nose and a Taroko mark on the sides; eight cars per train.",
    seatZh: "對號座，只賣當日當次車票、不開放站票。", seatEn: "Reserved seats; same-day tickets for that train only, no standing tickets.",
    stopsZh: "依班次而定。", stopsEn: "Varies by train.",
    numberZh: "3 位數 101–399。", numberEn: "3 digits, 101–399.",
  },
  {
    id: "tze-dr", zh: "自強號：DR3100 柴聯車", en: "Tze-Chiang: DR3100 diesel railcar",
    oneZh: "柴油動力的自強號，其他柴聯車 2023 年退役後，剩這一型在花東線。", oneEn: "Diesel Tze-Chiang; after the other diesel railcars retired in 2023 this type remains on the Hualien–Taitung line.",
    reserved: "yes",
    lookZh: "柴油聯合車組，1998 年起營運。", lookEn: "A diesel multiple unit, in service since 1998.",
    seatZh: "對號座。", seatEn: "Reserved seats.",
    stopsZh: "依班次而定。", stopsEn: "Varies by train.",
    numberZh: "3 位數 101–399。", numberEn: "3 digits, 101–399.",
    noteZh: "條目寫 2022 年 6 月改點後主要跑北迴線與海線，2023-04-26 其他柴聯車退役後留在花東線；現況請看時刻表。", noteEn: "The article says it mainly ran the North-Link and Coast lines after the June 2022 timetable change and stays on the Hualien–Taitung line after the other diesel units retired on 2023-04-26. Check the timetable for today.",
  },
  {
    id: "tour", zh: "觀光列車（鳴日號、藍皮解憂號）", en: "Tourist trains (Mingri, Blue Express)",
    oneZh: "專案行駛、要另外購買行程，不是一般搭乘的班次。", oneEn: "Run as special tours that you book separately; not part of the ordinary timetable.",
    reserved: "tour",
    lookZh: "鳴日號依塗裝分夕景、山嵐、海風三種；藍皮解憂號是翻修的舊普快客車（旋轉椅與長條椅車廂），藍色車身。", lookEn: "The Mingri has three liveries (Sunset, Mountain Mist, Sea Breeze). The Blue Express is a refurbished former Pu-Kuai set with swivel and bench seats.",
    seatZh: "依行程；兩者目前都由雄獅旅遊取得經營權。", seatEn: "Depends on the tour; both are currently operated by Lion Travel.",
    stopsZh: "依行程。", stopsEn: "As per the tour itinerary.",
    numberZh: "號段 1–10 是環島線、11–40 自強等級、51–90 莒光等級（團體、觀光、商務專車）。", numberEn: "Numbers 1–10 are the round-the-island line, 11–40 Tze-Chiang class, 51–90 Chu-Kuang class (group, tour and business specials).",
    noteZh: "藍皮解憂號前身是行駛臺東—玉里（4681、4684 次）、後來臺東—枋寮（3671、3672 次）的普快車，2021-10-23 以觀光列車復駛。", noteEn: "The Blue Express was a Pu-Kuai (ordinary) train on Taitung–Yuli (Nos. 4681, 4684) and later Taitung–Fangliao (Nos. 3671, 3672), and returned as a tourist train on 2021-10-23.",
  },
  {
    id: "fu-hsing", zh: "復興號（已停駛）", en: "Fu-Hsing (retired)",
    oneZh: "較舊的車種，已經退出運用。", oneEn: "An older class that has left service.",
    reserved: "no",
    lookZh: "舊式客車廂。", lookEn: "Older coaches.",
    seatZh: "—", seatEn: "—",
    stopsZh: "—", stopsEn: "—",
    numberZh: "2011 年編號原則裡，581–599、681–699、781–799 曾暫借給復興號。", numberEn: "Under the 2011 plan, 581–599, 681–699 and 781–799 were lent to Fu-Hsing.",
    noteZh: "維基百科〈臺鐵區間車〉寫復興號於 2022-12-27 退出運用。", noteEn: "Wikipedia’s article on TRA Local trains says Fu-Hsing left service on 2022-12-27.",
  },
];

// 「看特徵選車種」的決策流程。每個節點一個問題，選項導向下一題或結果。
export interface QuizNode {
  id: string;
  qZh: string;
  qEn: string;
  options: { zh: string; en: string; next?: string; result?: TypeId }[];
}

export const QUIZ: Record<string, QuizNode> = {
  start: {
    id: "start", qZh: "你的車票上有車廂號碼和座位號碼嗎？", qEn: "Does your ticket have a car number and a seat number?",
    options: [
      { zh: "有（對號座）", en: "Yes (reserved seat)", next: "loco" },
      { zh: "沒有，隨便坐", en: "No, sit anywhere", next: "stops" },
      { zh: "這是要另外報名的旅遊行程", en: "It is a tour I booked separately", result: "tour" },
    ],
  },
  stops: {
    id: "stops", qZh: "這班車每個小站都停嗎？", qEn: "Does it stop at every small station?",
    options: [
      { zh: "每站都停", en: "Yes, every station", result: "local" },
      { zh: "有跳過一些站", en: "It skips some stations", result: "fast-local" },
    ],
  },
  loco: {
    id: "loco", qZh: "整列車的樣子是？", qEn: "What does the whole train look like?",
    options: [
      { zh: "一端（或兩端）是機車頭，後面是一節節客車廂", en: "A locomotive at one or both ends with separate coaches", next: "coach" },
      { zh: "整列像電車、沒有分開的機車頭", en: "One continuous electric/diesel set with no separate locomotive", next: "set" },
    ],
  },
  coach: {
    id: "coach", qZh: "機車頭的位置和車身顏色？", qEn: "Where are the locomotives and what colour are the cars?",
    options: [
      { zh: "前後各一個機車頭（一拉一推）", en: "A locomotive at each end (one pulls, one pushes)", result: "tze-pp" },
      { zh: "只有一端有機車頭、車廂橘色", en: "A locomotive at one end and orange cars", result: "chu-kuang" },
    ],
  },
  set: {
    id: "set", qZh: "車身的顏色和花紋？", qEn: "What colour and markings does the body have?",
    options: [
      { zh: "白底、車窗下兩條紅線、側面有草書 TRA", en: "White with two red lines under the windows and a cursive TRA", result: "tze-puyuma" },
      { zh: "白底、車窗附近灰黑和橘色", en: "White with dark grey and orange near the windows", result: "tze-taroko" },
      { zh: "整列幾乎全白、黑色車頭玻璃、車廂連接處有彩色邊條", en: "Almost all white, black cab glass, coloured stripes near the car joints", result: "tze-emu3000" },
      { zh: "柴油動力、在花東線", en: "Diesel-powered, on the Hualien–Taitung line", result: "tze-dr" },
    ],
  },
};
