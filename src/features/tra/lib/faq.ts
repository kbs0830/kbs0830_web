import type { FaqItem, FaqSource } from "@/shared/registry/faq-sources";

// 台鐵三個小工具的常見問答（2026-12-02）。只寫頁面上已經有的事實；出處是公開整理、不是台鐵官方文件的，答案裡也照實講。
const WIKI_ZIQIANG: FaqSource = { label: "中文維基百科：自強號列車", labelEn: "Chinese Wikipedia: Tze-Chiang Limited Express", url: "https://zh.wikipedia.org/wiki/自強號列車" };
const WIKI_QUJIAN: FaqSource = { label: "中文維基百科：臺鐵區間車", labelEn: "Chinese Wikipedia: TRA Local and Fast Local trains", url: "https://zh.wikipedia.org/wiki/臺鐵區間車" };
const WIKI_GUOYIN: FaqSource = { label: "中文維基百科：國音電報", labelEn: "Chinese Wikipedia: Guoyin telegraph code", url: "https://zh.wikipedia.org/wiki/國音電報" };
const WIKIVERSITY: FaqSource = { label: "維基學院：台灣鐵路車站代碼對照表", labelEn: "Wikiversity: Taiwan railway station code table", url: "https://zh.wikiversity.org/wiki/台灣鐵路車站代碼對照表" };

const ODS_TIMETABLE: FaqSource = { label: "政府資料開放平臺：鐵路時刻表（國營臺灣鐵路股份有限公司）", labelEn: "data.gov.tw: TRA railway timetable (Taiwan Railway Corporation)", url: "https://data.gov.tw/dataset/6138" };
const TDX_TRA: FaqSource = { label: "交通部 TDX 運輸資料流通服務：台鐵列車即時動態", labelEn: "MOTC TDX transport data service: TRA live train board", url: "https://tdx.transportdata.tw/" };
const ODS_MILEAGE: FaqSource = { label: "政府資料開放平臺：臺鐵鐵路里程", labelEn: "data.gov.tw: TRA railway mileage", url: "https://data.gov.tw/dataset/6999" };

export const TRA_NUMBERS_FAQ: FaqItem[] = [
  {
    q: "台鐵車次是奇數還是偶數代表什麼？",
    a: "依 2011 年重整車次時的編號原則：逆行是奇數、順行是偶數。奇偶只告訴你是哪個方向，不直接等於南下或北上，終點站請看時刻表。",
    qEn: "What do odd and even TRA train numbers mean?",
    aEn: "Under the numbering principles for the 2011 renumbering, odd numbers are “up” (ni-xing) trains and even numbers are “down” (shun-xing) trains. That tells you the direction type, not north or south by itself; read the destination in the timetable.",
  },
  {
    q: "台鐵車次幾位數是自強號、莒光號、區間車？",
    a: "2011 年原則：3 位數 101–399 是自強號、501–799 是莒光號；4 位數的 1001–4899 是依地區編號的區間快車與區間車；千位 5 的 4 位數是自強號、莒光號的加班車。實際班次可能有例外，請以台鐵時刻表為準。",
    qEn: "Which TRA train numbers are Tze-Chiang, Chu-Kuang or Local?",
    aEn: "Under the 2011 plan, 3-digit numbers 101–399 are Tze-Chiang and 501–799 are Chu-Kuang; 4-digit numbers 1001–4899 are regional Fast Local and Local trains; 4-digit numbers with a leading 5 are extra Tze-Chiang or Chu-Kuang trains. Real trains can be exceptions, so check the TRA timetable.",
    source: WIKI_ZIQIANG,
  },
  {
    q: "區間快車的車次怎麼認？",
    a: "4 位數、前兩碼之後是 01–99：北部 1001–1099、中部 2001–2099、南部 3001–3099、東部 4001–4099。例：1006、1038、3005 次是區間快車。",
    qEn: "How do I recognise a Fast Local train by its number?",
    aEn: "A 4-digit number in the first block of each region: northern 1001–1099, central 2001–2099, southern 3001–3099, eastern 4001–4099. For example Nos. 1006, 1038 and 3005 are Fast Local trains.",
    source: WIKI_QUJIAN,
  },
  {
    q: "車次可以看出是普悠瑪還是太魯閣嗎？",
    a: "不行。普悠瑪、太魯閣、新自強和推拉式自強號共用自強號的 101–399 號段，車次分不出車型；車型請看「台鐵列車辨識」。",
    qEn: "Can the number tell me whether a train is Puyuma or Taroko?",
    aEn: "No. Puyuma, Taroko, the new Tze-Chiang and push-pull trains all share the 101–399 Tze-Chiang block, so the number does not show the type. Use the train-type guide instead.",
  },
  {
    q: "這個車次規則是台鐵官方公布的嗎？",
    a: "不是官方文件。規則來自 2011 年重整時的公開整理（PTT RailTimes）與維基百科條目，頁面上都有寫出處；工具只依這些規則判讀，不連時刻表、不知道某班車現在有沒有開。",
    qEn: "Is this an official TRA rule set?",
    aEn: "No. The rules come from a public compilation made at the 2011 renumbering and from Wikipedia articles, with sources on the page. The tool only applies those rules; it does not read the timetable and cannot tell whether a train runs today.",
  },
];

export const TRA_CODES_FAQ: FaqItem[] = [
  {
    q: "台鐵的注音電報略號是什麼？",
    a: "台鐵專用的一套「國音電碼」電報編碼，用注音符號當代號，是為了取代日治時期的日語假名電碼、讓受日本教育的員工容易上手。車站的略號從表上的例子看來，是站名第一個字的注音（臺北ㄊㄞ），第一個字相同時再加第二字的聲母（臺中ㄊㄓ、臺南ㄊㄋ、臺東ㄊㄞㄉ）；這個規律是我從資料觀察的，不是官方說明。",
    qEn: "What are TRA's Bopomofo telegraph codes?",
    aEn: "A telegraph code used by the TRA, written in Bopomofo (Zhuyin) symbols, devised to replace the Japanese-era kana code so that staff schooled in Japanese could pick it up easily. From the table, a station seems to take the sound of its first character (Taipei ㄊㄞ), with the initial of the second character added when the first is shared (Taichung ㄊㄓ, Tainan ㄊㄋ, Taitung ㄊㄞㄉ); that pattern is my own observation, not an official explanation.",
    source: WIKI_GUOYIN,
  },
  {
    q: "台北站的略號是什麼？",
    a: "臺北是ㄊㄞ，維基百科〈國音電報〉的主要車站電碼列表這樣寫。",
    qEn: "What is Taipei Station’s code?",
    aEn: "Taipei is ㄊㄞ, as the list of main stations in the Chinese Wikipedia article on the code states.",
    source: WIKI_GUOYIN,
  },
  {
    q: "為什麼有些車站沒有略號？",
    a: "資料來源（維基學院的對照表）把較晚設立的車站標為 N/A，也就是沒有對應的電碼。工具查得到站名，但不亂補一個略號。",
    qEn: "Why do some stations have no code?",
    aEn: "The source table (Wikiversity) marks many later stations as N/A, meaning no code is known. The tool still finds the station but does not invent a code.",
    source: WIKIVERSITY,
  },
  {
    q: "現在台鐵還在用注音電報嗎？",
    a: "維基百科條目寫，臺鐵 1994 年起改用電報傳真系統，國音電報已廢止，但內部傳真仍不時看得到；貨車側面的諸元記號也還有。這個工具是方便查詢與認識，不是現行營運用的系統。",
    qEn: "Does the TRA still use these codes?",
    aEn: "Wikipedia says the TRA moved to telegram fax in 1994 and the Guoyin code was abolished, though it still turns up in internal faxes and in the markings on freight wagons. This tool is for lookup and curiosity, not an operating system.",
    source: WIKI_GUOYIN,
  },
  {
    q: "略號的資料可靠嗎？",
    a: "台鐵沒有公開官方的略號表。這份來自維基學院的社群整理（CC BY-SA 4.0），我用維基百科〈國音電報〉的主要車站列表核對了臺北、臺中、臺南、臺東、基隆、七堵、彰化、高雄、花蓮 9 站，其餘沒有逐站核對，查到的略號請當參考。",
    qEn: "How reliable is the data?",
    aEn: "The TRA has not published an official code list. This one comes from a community table on Wikiversity (CC BY-SA 4.0); I cross-checked nine stations (Taipei, Taichung, Tainan, Taitung, Keelung, Qidu, Changhua, Kaohsiung, Hualien) against the main-station list in the Chinese Wikipedia article, and did not check the rest one by one, so treat the codes as a reference.",
    source: WIKIVERSITY,
  },
];

export const TRA_TRAINS_FAQ: FaqItem[] = [
  {
    q: "怎麼分辨自強號、莒光號、區間車？",
    a: "最快的是看票：自強號和莒光號是對號座（有車廂與座位號碼），區間車、區間快車不對號。再看車：莒光號是機車頭牽引的客車廂，自強號有推拉式（前後各一個機車頭）和電聯車（整列像電車）。",
    qEn: "How do I tell Tze-Chiang, Chu-Kuang and Local trains apart?",
    aEn: "Check the ticket first: Tze-Chiang and Chu-Kuang have reserved seats (car and seat numbers); Local and Fast Local trains do not. Then look at the train: Chu-Kuang is locomotive-hauled coaches, while Tze-Chiang is either push-pull (a locomotive at each end) or an electric set.",
    source: WIKI_ZIQIANG,
  },
  {
    q: "普悠瑪和太魯閣是哪一種車？",
    a: "兩者都是自強號，是傾斜式電聯車：太魯閣（TEMU1000 型）2007 年起營運，普悠瑪（TEMU2000 型）2013 年起營運。票價比照一般自強號，只賣當日當次車票、不開放站票。",
    qEn: "What kind of trains are Puyuma and Taroko?",
    aEn: "Both are Tze-Chiang tilting electric sets: the Taroko (TEMU1000) has run since 2007 and the Puyuma (TEMU2000) since 2013. They are priced like ordinary Tze-Chiang, sell same-day tickets for that train only, and have no standing tickets.",
    source: WIKI_ZIQIANG,
  },
  {
    q: "區間車和區間快車差在哪？",
    a: "車一樣、都不對號、票價都依復興號費率；差別是區間車每站都停，區間快車不停靠部分車站。",
    qEn: "What is the difference between Local and Fast Local?",
    aEn: "The trains are the same, neither has reserved seats and both use the Fu-Hsing fare rate; a Local stops at every station and a Fast Local skips some.",
    source: WIKI_QUJIAN,
  },
  {
    q: "復興號還有在跑嗎？",
    a: "維基百科〈臺鐵區間車〉寫復興號已於 2022-12-27 退出運用。",
    qEn: "Is the Fu-Hsing still running?",
    aEn: "Wikipedia’s article on TRA Local trains says Fu-Hsing left service on 2022-12-27.",
    source: WIKI_QUJIAN,
  },
  {
    q: "這個工具的判斷準嗎？",
    a: "它是問答式的辨識參考：依條目寫的外觀、座位與停靠特性，加上車次規則。塗裝會因改色、彩繪活動而不同，要確定車種請看車票上的車種欄或台鐵時刻表。",
    qEn: "How accurate is the guide?",
    aEn: "It is a question-and-answer aid based on the looks, seating and stopping patterns described in the cited articles, plus the numbering rules. Liveries change, so confirm the type from the train class on your ticket or the TRA timetable.",
  },
];

export const TRA_CROSSING_FAQ: FaqItem[] = [
  {
    q: "在台鐵車上被別的列車刷過去，怎麼知道是什麼車？",
    a: "到「交會」分頁輸入你搭的車次（車票上有），選日期，會列出這班車沿途幾點幾分、在哪一站或哪兩站之間跟哪些列車交會、被誰超車，附對方的車次、車種與開往哪裡。車在跑的時候最上面會多一塊「接下來 10 分鐘」。時間是依表定時刻推算，誤點時會不準。",
    qEn: "How do I find out which train just passed mine on Taiwan Railway?",
    aEn: "Open the Crossings tab, type your train number (it is on your ticket) and pick the date. It lists when and where your train crosses or is overtaken by other trains, with their number, class and destination. While your train is running, a box at the top shows the next 10 minutes. Times are worked out from the scheduled timetable, so delays make them inaccurate.",
    source: ODS_TIMETABLE,
  },
  {
    q: "交會的時間跟地點是怎麼算出來的？單線區間呢？",
    a: "用台鐵公布的每日時刻表（每站表定到離站時間）加上官方各站里程：停靠站之間依里程比例推出經過站的時間，兩班車在同一段軌道上位置相同的時間點就是交會；超車看相鄰兩站離站順序有沒有對調。單線區間（內灣、六家、平溪、深澳、集集、沙崙、蘇澳新—蘇澳，以及我當成單線處理的南迴線枋寮—臺東）列車只能在車站會車，所以只報車站、不報「兩站之間」。",
    qEn: "How are the crossing times and places worked out? What about single-track sections?",
    aEn: "From TRA's daily timetable (scheduled arrival and departure at every stop) plus the official station mileage: between stops, the times at stations a train passes are interpolated by mileage, and two trains cross when they are at the same point on the same stretch of track; an overtake is a swap in departure order at two neighbouring stations. On single-track sections (the Neiwan, Liujia, Pingxi, Shen'ao, Jiji and Shalun branches, Suaoxin–Su'ao, and Fangliao–Taitung on the South-link Line, which I treat as single track) trains can only meet at stations, so only stations are reported.",
    source: ODS_MILEAGE,
  },
  {
    q: "台鐵現在誤點幾分、車在哪一站，哪裡看？交會會跟著誤點變嗎？",
    a: "到「即時誤點」分頁：輸入車次看目前在哪一站、誤點幾分與沿途預計時間，選車站看接下來 90 分鐘的車，或看全線誤點清單（可依誤點、車次、車種排序）。資料來自交通部 TDX 運輸資料流通服務，本站每 3 分鐘更新一次。查今天的車，「交會」也會依各車目前的誤點推算，並標出資料時間；預計時間是表定加目前誤點，趕點或再延誤不會反映。",
    qEn: "Where can I see Taiwan train delays today: how late is my train and which station is it at? Do crossings follow the delays?",
    aEn: "Open the Live delays tab: enter a train number for its current station, delay and estimated times along the way, pick a station for the next 90 minutes of trains, or see the network-wide delay list (sortable by delay, number or type). Data comes from the MOTC TDX transport data service and is refreshed on this site every 3 minutes. For a train today, Crossings are also worked out from each train's current delay, with the data time shown; the estimate is the schedule plus the current delay, so catching up or further delays are not reflected.",
    source: TDX_TRA,
  },
];
