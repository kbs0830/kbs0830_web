// 日本年末年始（2026-12-29～2027-01-03）營業／交通頁的內容（2026-12-02，待辦「流量第二輪⑤」）。中英文各一份，頁面跟 FAQ 共用。
// 規則：只寫在官方頁面讀到的事實，每項標出處；今年（2026–27）還沒公告的，要寫「去年（2025–26）官方公告是…」或「請查官方」，不能把去年的當今年的。
// 2026-12-12：依訪客實玩回饋補超商、郵件配達、博多阪急、福岡市地下鐵適用範圍；官方查不到的（郵局窗口、大丸、岩田屋、FamilyMart、藥妝）仍標「看公告」。
// 更新：12 月中旬各業者公告後，把 kind 從 "lastYear"／"check" 改成 "official" 並對照原文；改 NEW_YEAR_CHECKED。
// 日期星期：2026-12-29 火、12-30 水、12-31 木、2027-01-01 金（元日）、01-02 土、01-03 日、01-04 月。

export const NEW_YEAR_CHECKED = "2026-12-12";

export interface NySrc {
  label: string;
  /** 英文頁用的名稱（不能有漢字） */
  labelEn: string;
  url: string;
}

export const NY_SRC = {
  gyoseiLaw: { label: "e-Gov：行政機関の休日に関する法律", labelEn: "e-Gov: Act on Holidays of Administrative Organs", url: "https://laws.e-gov.go.jp/law/363AC0000000091" },
  bankLaw: { label: "e-Gov：銀行法施行令 第5条（銀行の休日）", labelEn: "e-Gov: Banking Act Enforcement Order, Article 5 (bank holidays)", url: "https://laws.e-gov.go.jp/law/357CO0000000040" },
  dazaifu: { label: "太宰府天満宮：正月の参拝について（令和8年12月1日）", labelEn: "Dazaifu Tenmangu: New Year worship notice (1 Dec 2026)", url: "https://www.dazaifutenmangu.or.jp/archives/2005" },
  dazaifuTraffic: { label: "太宰府天満宮：令和9年正月初詣交通規制のご案内", labelEn: "Dazaifu Tenmangu: New Year 2027 traffic control notice", url: "https://www.dazaifutenmangu.or.jp/archives/1996" },
  fukuokaSubway: { label: "福岡市：年越し臨時列車（令和7年12月18日発表・昨年分）", labelEn: "Fukuoka City: New Year's special trains (announced 18 Dec 2025, last year)", url: "https://www.city.fukuoka.lg.jp/shisei/kouhou-hodo/hodo-happyo/2025/documents/R7_toshikoshi_train.pdf" },
  fukuokaSubwayTop: { label: "福岡市地下鉄 公式サイト", labelEn: "Fukuoka City Subway (official)", url: "https://subway.city.fukuoka.lg.jp/" },
  yucho: { label: "ゆうちょ銀行：年末年始における各種サービスの取り扱い（2026年11月24日）", labelEn: "Japan Post Bank: year-end and New Year services (24 Nov 2026)", url: "https://www.jp-bank.japanpost.jp/aboutus/press/2026/pdf/pr26112401.pdf" },
  japanPostDelivery2027: { label: "日本郵便：2027年の祝日等における郵便物等の配達（2026年10月27日）", labelEn: "Japan Post: mail delivery on holidays in 2027 (27 Oct 2026)", url: "https://www.post.japanpost.jp/newsrelease/pressrelease/1787680211.html" },
  japanPostMap: { label: "日本郵政：郵便局・ATM・ポストをさがす", labelEn: "Japan Post: find post offices, ATMs and mailboxes", url: "https://map.japanpost.jp/" },
  sej: { label: "セブン-イレブン：よくあるご質問「24時間営業以外の店もあるのですか？」", labelEn: "Seven-Eleven Japan FAQ: stores that are not open 24 hours", url: "https://faq.sej.co.jp/article/?knowledge_id=cidqbqkvr0h8m5o3uj40" },
  lawsonFaq: { label: "ローソン：よくあるご質問（営業時間）", labelEn: "Lawson FAQ: opening hours", url: "https://www.lawson.co.jp/company/branch/faq/" },
  lawson2020: { label: "ローソン：時短営業の現状と正月休業実験について（2020年2月4日）", labelEn: "Lawson: reduced-hours stores and New Year closure trial (4 Feb 2020)", url: "https://www.lawson.co.jp/company/news/detail/1388808_2504.html" },
  hakataHankyu: { label: "博多阪急：年末年始の営業日・営業時間（2026年12月現在）", labelEn: "Hakata Hankyu: year-end and New Year hours (as of Dec 2026)", url: "https://www.hankyu-dept.co.jp/hakata/" },
  japanPost: { label: "日本郵便：ニュースリリース", labelEn: "Japan Post: news releases", url: "https://www.post.japanpost.jp/newsrelease/" },
  japanPostHoliday: { label: "日本郵便：2026年の祝日等における郵便物等の配達（昨年分）", labelEn: "Japan Post: mail delivery on holidays in 2026 (last year's table)", url: "https://www.post.japanpost.jp/notification/productinformation/2025/1017_01.html" },
  jrEast: { label: "JR東日本 公式サイト", labelEn: "JR East (official)", url: "https://www.jreast.co.jp/" },
  tokyoMetro: { label: "東京メトロ 公式サイト", labelEn: "Tokyo Metro (official)", url: "https://www.tokyometro.jp/" },
  osakaMetro: { label: "Osaka Metro 公式サイト", labelEn: "Osaka Metro (official)", url: "https://www.osakametro.co.jp/" },
  jrKyushu: { label: "JR九州 公式サイト", labelEn: "JR Kyushu (official)", url: "https://www.jrkyushu.co.jp/" },
  nishitetsu: { label: "西鉄 公式サイト", labelEn: "Nishitetsu (official)", url: "https://www.nishitetsu.jp/" },
} satisfies Record<string, NySrc>;

/** official＝今年的官方公告／法令；lastYear＝去年的公告（今年還沒出，只當參考）；check＝我沒讀到，請查官方 */
export type NyKind = "official" | "lastYear" | "check";

export interface NyFact {
  kind: NyKind;
  zh: string;
  en: string;
  src: NySrc[];
}

export interface NyDay {
  id: string;
  /** 月/日 */
  md: string;
  /** 英文頁的日期（29 Dec） */
  enMd: string;
  zhWeek: string;
  enWeek: string;
  zhTag?: string;
  enTag?: string;
  facts: NyFact[];
}

const GYOSEI: NyFact = {
  kind: "official",
  zh: "官廳（行政機關）休息：法律規定 12/29～1/3 是行政機關的休日，原則上不辦公（市役所、區役所、入管局這類窗口都算）。",
  en: "Government offices are closed: the law makes 29 Dec to 3 Jan a holiday for administrative organs, which generally do not work (city halls, ward offices, immigration bureaus and similar counters).",
  src: [NY_SRC.gyoseiLaw],
};
const BANK_OPEN: NyFact = {
  kind: "official",
  zh: "銀行窗口照常營業（銀行法施行令的休日從 12/31 才開始）。分行實際時間依各銀行公告。",
  en: "Bank counters are open as usual (the legal bank holidays start on 31 Dec). Actual hours follow each bank's notice.",
  src: [NY_SRC.bankLaw],
};
const BANK_CLOSED: NyFact = {
  kind: "official",
  zh: "銀行窗口休息：銀行法施行令把 12/31～1/3 列為銀行的休日。ATM 與網銀時間依各銀行公告。",
  en: "Bank counters are closed: the Banking Act Enforcement Order lists 31 Dec to 3 Jan as bank holidays. ATM and online banking hours follow each bank's notice.",
  src: [NY_SRC.bankLaw],
};
const SUBWAY_NOTE: NyFact = {
  kind: "lastYear",
  zh: "福岡市地下鐵（只代表這一家）：去年（2025–26）官方公告 12/30～1/4 走「土曜・休日ダイヤ」（週末時刻）。今年的公告還沒出，請看福岡市交通局。",
  en: "Fukuoka City Subway (this one operator only): last year's (2025–26) official notice ran the Saturday and holiday timetable from 30 Dec to 4 Jan. This year's notice is not out yet: check the Fukuoka City Transportation Bureau.",
  src: [NY_SRC.fukuokaSubway, NY_SRC.fukuokaSubwayTop],
};
const SUBWAY_1229: NyFact = {
  kind: "lastYear",
  zh: "福岡市地下鐵 12/29：去年的公告從 12/30 才開始改走休日時刻，所以 12/29 還是平日時刻（這是從公告範圍推出來的）；12/30 起才是休日時刻。今年的公告還沒出，以福岡市交通局為準。",
  en: "Fukuoka City Subway on 29 Dec: last year's notice started the holiday timetable on 30 Dec, so 29 Dec was still a weekday timetable (inferred from the dates the notice covers). This year's notice is not out yet; follow the Fukuoka City Transportation Bureau.",
  src: [NY_SRC.fukuokaSubway, NY_SRC.fukuokaSubwayTop],
};
const POST_CHECK: NyFact = {
  kind: "check",
  zh: "郵局窗口（含ゆうゆう窓口）：各局的年末年始時間我讀不到今年的公告，日本郵便通常 12 月中旬才公布。請用日本郵便的「郵局搜尋」看那一間，或看局裡的告示。",
  en: "Post office counters (including the late-hours yuyu counters): I could not read this year's notice for each office; Japan Post usually publishes in mid-December. Look up the office in Japan Post's search or read the notice at the counter.",
  src: [NY_SRC.japanPost, NY_SRC.japanPostMap],
};
const CVS: NyFact = {
  kind: "official",
  zh: "超商大多照常營業：7-Eleven 官方說明「原則 24 小時營業」，但有些店因法令或店家情況不是 24 小時；Lawson 官方也寫原則 24 小時，且 2020 年正月做過休業實驗（102 間店在 12/31 或 1/1 起休半天到一天半）。FamilyMart 我沒讀到官方說明。要去那一間前，用各家官網的店舖搜尋看營業時間。",
  en: "Convenience stores are mostly open: Seven-Eleven's official FAQ says stores are 24 hours in principle, with some stores not 24 hours because of law or local circumstances. Lawson also states 24 hours in principle, and in its 2020 New Year trial 102 stores closed for half a day to a day and a half starting 31 Dec or 1 Jan. I found no official statement from FamilyMart. Before you go, check that store's hours in the company's store search.",
  src: [NY_SRC.sej, NY_SRC.lawsonFaq, NY_SRC.lawson2020],
};

export const NY_DAYS: NyDay[] = [
  {
    id: "d1229",
    md: "12/29",
    enMd: "29 Dec",
    zhWeek: "二",
    enWeek: "Tue",
    zhTag: "官廳開始放假",
    enTag: "Offices close",
    facts: [GYOSEI, BANK_OPEN, SUBWAY_1229, POST_CHECK, CVS],
  },
  {
    id: "d1230",
    md: "12/30",
    enMd: "30 Dec",
    zhWeek: "三",
    enWeek: "Wed",
    zhTag: "銀行最後營業日",
    enTag: "Last bank day",
    facts: [GYOSEI, BANK_OPEN, SUBWAY_NOTE, CVS],
  },
  {
    id: "d1231",
    md: "12/31",
    enMd: "31 Dec",
    zhWeek: "四",
    enWeek: "Thu",
    zhTag: "大晦日",
    enTag: "New Year's Eve",
    facts: [
      GYOSEI,
      BANK_CLOSED,
      {
        kind: "official",
        zh: "太宰府天滿宮：6:30 開門，之後昼夜不閉門到 1/4 21:00；12/31 有「大祓式」。",
        en: "Dazaifu Tenmangu: opens at 6:30 and stays open day and night until 21:00 on 4 Jan; the Oharae purification ceremony is held on 31 Dec.",
        src: [NY_SRC.dazaifu],
      },
      {
        kind: "official",
        zh: "博多阪急：12/31 1～8 樓 10:00～18:00、地下樓 9:30～18:00（官方頁面寫「營業時間可能變更」）。大丸福岡天神店、岩田屋我沒讀到今年的公告。",
        en: "Hakata Hankyu: on 31 Dec floors 1 to 8 are open 10:00 to 18:00 and the basement from 9:30 to 18:00 (the store notes hours may change). I found no notice for this year from Daimaru Fukuoka Tenjin or Iwataya.",
        src: [NY_SRC.hakataHankyu],
      },
      CVS,
      {
        kind: "check",
        zh: "跨年夜有沒有加開夜車（終夜運転）各家不同：JR、地鐵、私鐵都要查今年的公告，福岡去年的做法見 1/1 那天。",
        en: "Whether trains run through the night differs by company. Check this year's notice from each JR, subway or private railway; Fukuoka's last-year pattern is under 1 Jan.",
        src: [NY_SRC.jrEast, NY_SRC.tokyoMetro, NY_SRC.osakaMetro, NY_SRC.jrKyushu, NY_SRC.nishitetsu],
      },
    ],
  },
  {
    id: "d0101",
    md: "1/1",
    enMd: "1 Jan",
    zhWeek: "五・元日",
    enWeek: "Fri, New Year's Day",
    zhTag: "初詣",
    enTag: "Hatsumode",
    facts: [
      GYOSEI,
      BANK_CLOSED,
      {
        kind: "official",
        zh: "太宰府天滿宮：1/1～1/3 全天 24 小時開門，可以領護身符、祈福與御朱印。",
        en: "Dazaifu Tenmangu: open 24 hours from 1 to 3 Jan, with amulets, prayers and goshuin stamps available.",
        src: [NY_SRC.dazaifu],
      },
      {
        kind: "official",
        zh: "太宰府天滿宮公告了令和 9 年（2027）正月初詣的交通管制地圖，開車或搭巴士前先看。",
        en: "Dazaifu Tenmangu has published the traffic-control maps for New Year 2027. Read them before you drive or take a bus.",
        src: [NY_SRC.dazaifuTraffic],
      },
      {
        kind: "lastYear",
        zh: "福岡市地下鐵：去年在 1/1 凌晨 0～2 點加開「年越し臨時列車」30 班（機場線／箱崎線 20、七隈線 10）；JR 筑肥線與西鐵貝塚線不跑。今年請看公告。",
        en: "Fukuoka City Subway: last year it added 30 special trains between midnight and 2 a.m. on 1 Jan (Airport and Hakozaki lines 20, Nanakuma line 10), and none on the JR Chikuhi Line or Nishitetsu Kaizuka Line. Check this year's notice.",
        src: [NY_SRC.fukuokaSubway],
      },
      {
        kind: "official",
        zh: "ゆうちょ銀行：1/1～1/3 有「假日服務」的 ATM 照常營業，全國約 14,000 處、約 18,000 台（含 FamilyMart 等的小型 ATM）。",
        en: "Japan Post Bank: ATMs with holiday service stay open from 1 to 3 Jan, about 14,000 sites and 18,000 machines nationwide (including the small ATMs in FamilyMart and similar stores).",
        src: [NY_SRC.yucho],
      },
      {
        kind: "official",
        zh: "日本郵便的信件：普通信件 1/1（金）照常配達（年賀狀）。速達、書留、ゆうパック、レターパック等本來就連假日都配。",
        en: "Japan Post mail: ordinary mail is delivered on Fri 1 Jan (New Year cards). Express, registered mail, Yu-Pack, Letter Pack and similar are delivered on holidays as well.",
        src: [NY_SRC.japanPostDelivery2027],
      },
      {
        kind: "official",
        zh: "博多阪急：1/1 店休日（全館休息）。",
        en: "Hakata Hankyu: closed all day on 1 Jan.",
        src: [NY_SRC.hakataHankyu],
      },
      CVS,
    ],
  },
  {
    id: "d0102",
    md: "1/2",
    enMd: "2 Jan",
    zhWeek: "六",
    enWeek: "Sat",
    facts: [
      GYOSEI,
      BANK_CLOSED,
      {
        kind: "official",
        zh: "太宰府天滿宮：全天 24 小時開門，三日內參拜人潮都很多，建議搭電車。",
        en: "Dazaifu Tenmangu: open 24 hours. The first three days are crowded, so go by train.",
        src: [NY_SRC.dazaifu],
      },
      {
        kind: "official",
        zh: "博多阪急：1/2 初売り，全館 10:00～18:00（部分賣場除外）。",
        en: "Hakata Hankyu: first sale of the year on 2 Jan, whole store 10:00 to 18:00 (some counters excepted).",
        src: [NY_SRC.hakataHankyu],
      },
      {
        kind: "official",
        zh: "日本郵便的信件：1/2（六）普通信件休止配達；速達、書留、ゆうパック等照常。",
        en: "Japan Post mail: no ordinary mail delivery on Sat 2 Jan; express, registered mail, Yu-Pack and similar still go out.",
        src: [NY_SRC.japanPostDelivery2027],
      },
      CVS,
      {
        kind: "check",
        zh: "大丸福岡天神店、岩田屋、超市、藥妝：我沒讀到今年的官方公告，依各店告示，到店前看官網或店頭告示。",
        en: "Daimaru Fukuoka Tenjin, Iwataya, supermarkets and drugstores: I found no official notice for this year, so follow each store's notice and check its site or in-store sign before you go.",
        src: [],
      },
    ],
  },
  {
    id: "d0103",
    md: "1/3",
    enMd: "3 Jan",
    zhWeek: "日",
    enWeek: "Sun",
    zhTag: "官廳最後休息日",
    enTag: "Last holiday",
    facts: [
      GYOSEI,
      BANK_CLOSED,
      {
        kind: "official",
        zh: "太宰府天滿宮：全天 24 小時開門；1/4 的關門時間是 21:00，1/5 起回到 6:30 開門、18:30 關門。",
        en: "Dazaifu Tenmangu: open 24 hours; on 4 Jan it closes at 21:00, and from 5 Jan it returns to 6:30 to 18:30.",
        src: [NY_SRC.dazaifu],
      },
      {
        kind: "official",
        zh: "日本郵便的信件：1/3（日）普通信件照常配達（官方表格列在「配達日」）。",
        en: "Japan Post mail: ordinary mail is delivered on Sun 3 Jan (the official table lists it as a delivery day).",
        src: [NY_SRC.japanPostDelivery2027],
      },
    ],
  },
];

/** 1/4（一）：法定休日結束，官廳與銀行窗口恢復 */
export const NY_AFTER = {
  zh: "1/4（一）：法定的年末年始休日到 1/3 結束。官廳與銀行窗口依法回到平日，不過各家公司、店家與鐵路的恢復日不一定同步，仍以各自公告為準。",
  en: "4 Jan (Mon): the legal year-end and New Year holidays end on 3 Jan, so government offices and bank counters return to normal by law. Companies, stores and railways may resume on different days; follow each notice.",
  src: [NY_SRC.gyoseiLaw, NY_SRC.bankLaw],
};

/** 時間軸格子的狀態：closed 休、open 開、mostly 大多開（官方只說原則 24 小時）、changed 有開但時刻不同（假日班表）、unknown 沒有統一規定或今年還沒公告 */
export type NyStatus = "closed" | "open" | "mostly" | "changed" | "unknown";

export interface NyCell {
  s: NyStatus;
  kind: NyKind;
  /** 格子裡的小註記（中英共用，不能有漢字），例：24h */
  note?: string;
}

export interface NyGroup {
  id: string;
  zh: string;
  en: string;
  /** 總結句裡用的短名（「官廳」「bank counters」） */
  short: string;
  shortEn: string;
  /** 時間軸這一列的範圍說明（例：格子是福岡市地下鐵的做法） */
  gridNote?: string;
  gridNoteEn?: string;
  /** 這一列「大多開」（官方只說原則 24 小時，沒有逐日公告）：總結句寫「大多照常營業」 */
  mostly?: boolean;
  /** 不放進頁面最上面的總結句（範例性質的列，例如單一百貨、郵件配達） */
  skipSummary?: boolean;
  /** 12/29～1/3 每天一格，順序同 NY_DAYS；跟逐日事實是同一批來源，改其中一邊要對照另一邊（單元測試會比對） */
  grid: NyCell[];
  zhBody: string;
  enBody: string;
  src: NySrc[];
}

const c = (st: NyStatus, kind: NyKind, note?: string): NyCell => (note ? { s: st, kind, note } : { s: st, kind });

/** 各業一覽（跟每日卡片同一批事實，換成「按業別」看）；grid 是頁面最上面時間軸的一列 */
export const NY_GROUPS: NyGroup[] = [
  {
    id: "gov",
    zh: "官廳・市役所",
    en: "Government offices",
    zhBody: "12/29～1/3 全部休息（法律規定）。要辦居留、證明文件的事，12/28 前或 1/4 以後。",
    enBody: "Closed from 29 Dec to 3 Jan (set by law). Do residence and certificate errands before 28 Dec or from 4 Jan.",
    src: [NY_SRC.gyoseiLaw],
    short: "官廳",
    shortEn: "government offices",
    grid: [c("closed", "official"), c("closed", "official"), c("closed", "official"), c("closed", "official"), c("closed", "official"), c("closed", "official")],
  },
  {
    id: "bank",
    zh: "銀行",
    en: "Banks",
    zhBody: "窗口 12/31～1/3 休息（法令）。12/29、12/30 營業；ATM 與換匯時間依各銀行公告，現金先在 12/30 前備好。",
    enBody: "Counters closed 31 Dec to 3 Jan (by regulation); open 29 and 30 Dec. ATM and currency exchange hours follow each bank's notice, so get cash ready by 30 Dec.",
    src: [NY_SRC.bankLaw, NY_SRC.yucho],
    short: "銀行窗口",
    shortEn: "bank counters",
    gridNote: "ATM、網銀依各銀行",
    gridNoteEn: "ATMs and online banking: see each bank",
    grid: [c("open", "official"), c("open", "official"), c("closed", "official"), c("closed", "official"), c("closed", "official"), c("closed", "official")],
  },
  {
    id: "post",
    zh: "郵局窗口",
    en: "Post office counters",
    zhBody: "窗口（含ゆうゆう窓口）的年末年始時間依各局，日本郵便通常 12 月中旬才公布，今年的我沒讀到。到局前用日本郵便的郵局搜尋看那一間；ゆうちょ ATM 的假日服務見下面 1/1 那天。",
    enBody: "Counter hours (including the late-hours yuyu counters) differ by office, and Japan Post usually publishes them in mid-December; I could not read this year's. Look the office up in Japan Post's search before you go. Japan Post Bank's holiday ATM service is under 1 Jan.",
    src: [NY_SRC.japanPost, NY_SRC.japanPostMap, NY_SRC.yucho],
    short: "郵局窗口",
    shortEn: "post office counters",
    grid: [c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("unknown", "check")],
  },
  {
    id: "mail",
    zh: "郵件配達（普通信件）",
    en: "Mail delivery (ordinary mail)",
    zhBody: "官方 2027 年表：1/1（金）配達、1/2（六）休止、1/3（日）配達；速達、書留、ゆうパック、レターパック等連假日都配。12/29～12/31 不在這張假日表裡，請看日本郵便的公告。",
    enBody: "Official 2027 table: delivery on Fri 1 Jan, none on Sat 2 Jan, delivery on Sun 3 Jan; express, registered mail, Yu-Pack, Letter Pack and similar go out even on holidays. 29 to 31 Dec are not in this holiday table, so check Japan Post's notices.",
    src: [NY_SRC.japanPostDelivery2027],
    short: "郵件配達",
    shortEn: "mail delivery",
    skipSummary: true,
    gridNote: "12/29～31 不在官方假日表內",
    gridNoteEn: "29 to 31 Dec are not in the official holiday table",
    grid: [c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("open", "official"), c("closed", "official"), c("open", "official")],
  },
  {
    id: "rail",
    zh: "福岡市地下鐵",
    en: "Fukuoka City Subway",
    zhBody: "只代表福岡市地下鐵。去年官方公告 12/30～1/4 走休日時刻、1/1 凌晨加開臨時列車；12/29 在公告範圍外，還是平日時刻。東京、大阪與 JR、西鐵今年的運行公告我都沒讀到，請看各家官網。",
    enBody: "This row is Fukuoka City Subway only. Last year's official notice ran the holiday timetable from 30 Dec to 4 Jan and added special trains after midnight on 1 Jan; 29 Dec was outside the notice and stayed on the weekday timetable. I could not read this year's notices for Tokyo, Osaka, JR or Nishitetsu: check each company's site.",
    src: [NY_SRC.fukuokaSubway, NY_SRC.jrEast, NY_SRC.tokyoMetro, NY_SRC.osakaMetro, NY_SRC.jrKyushu, NY_SRC.nishitetsu],
    short: "福岡市地下鐵",
    shortEn: "Fukuoka City Subway",
    gridNote: "福岡市地下鐵去年的做法：12/29 平日時刻、12/30 起休日時刻；JR、西鐵、東京、大阪看各家",
    gridNoteEn: "Fukuoka City Subway last year: weekday timetable on 29 Dec, holiday timetable from 30 Dec. JR, Nishitetsu, Tokyo, Osaka: check each",
    grid: [c("open", "lastYear"), c("changed", "lastYear"), c("changed", "lastYear"), c("changed", "lastYear"), c("changed", "lastYear"), c("changed", "lastYear")],
  },
  {
    id: "cvs",
    zh: "超商",
    en: "Convenience stores",
    zhBody: "大多照常營業：7-Eleven、Lawson 官方都寫「原則 24 小時營業」，但部分店舖因法令或店家情況不是 24 小時，Lawson 2020 年正月還做過休業實驗。FamilyMart 我沒讀到官方說明。要去那一間前，用官網店舖搜尋看營業時間。",
    enBody: "Mostly open: Seven-Eleven and Lawson both state 24 hours in principle, but some stores are not 24 hours because of law or local circumstances, and Lawson ran a New Year closure trial in 2020. I found no official FamilyMart statement. Check the store's hours in the company's store search before you go.",
    src: [NY_SRC.sej, NY_SRC.lawsonFaq, NY_SRC.lawson2020],
    short: "超商",
    shortEn: "convenience stores",
    mostly: true,
    gridNote: "官方只說「原則 24 小時」，不是逐日公告",
    gridNoteEn: "Official wording is \"24 hours in principle\", not a day-by-day notice",
    grid: [c("mostly", "official"), c("mostly", "official"), c("mostly", "official"), c("mostly", "official"), c("mostly", "official"), c("mostly", "official")],
  },
  {
    id: "dept",
    zh: "百貨（博多阪急）",
    en: "Department store (Hakata Hankyu)",
    zhBody: "只有博多阪急讀到今年的官方公告：12/31 10:00～18:00、1/1 店休日、1/2 初売り 10:00～18:00。大丸福岡天神店、岩田屋、超市、藥妝我沒讀到官方公告，依各店告示。",
    enBody: "Only Hakata Hankyu had an official notice I could read: 31 Dec 10:00 to 18:00, closed 1 Jan, first sale on 2 Jan 10:00 to 18:00. I found no official notice from Daimaru Fukuoka Tenjin, Iwataya, supermarkets or drugstores; follow each store's notice.",
    src: [NY_SRC.hakataHankyu],
    short: "博多阪急",
    shortEn: "Hakata Hankyu",
    skipSummary: true,
    gridNote: "格子是博多阪急；其他百貨、藥妝看各家公告",
    gridNoteEn: "Cells show Hakata Hankyu; other department stores and drugstores: check each notice",
    grid: [c("unknown", "check"), c("unknown", "check"), c("open", "official", "10-18"), c("closed", "official"), c("open", "official", "10-18"), c("unknown", "check")],
  },
  {
    id: "shrine",
    zh: "太宰府天滿宮",
    en: "Dazaifu Tenmangu",
    zhBody: "12/31 6:30 開門到 1/4 21:00 昼夜不閉；1/1～1/3 24 小時；初詣交通管制地圖已公告。只代表太宰府天滿宮，其他神社請看各自官網。",
    enBody: "Open from 6:30 on 31 Dec to 21:00 on 4 Jan, day and night; 24 hours from 1 to 3 Jan; traffic-control maps are published. This row is Dazaifu Tenmangu only; for other shrines, check their own sites.",
    src: [NY_SRC.dazaifu, NY_SRC.dazaifuTraffic],
    short: "太宰府天滿宮",
    shortEn: "Dazaifu Tenmangu",
    gridNote: "其他神社看各自官網",
    gridNoteEn: "Other shrines: check their own sites",
    grid: [c("unknown", "check"), c("unknown", "check"), c("open", "official", "6:30-"), c("open", "official", "24h"), c("open", "official", "24h"), c("open", "official", "24h")],
  },
];

/** 連續的格子索引 → 「12/31～1/3」「31 Dec–3 Jan」；不連續的分段用、連起來 */
function dayRanges(idx: number[], en: boolean): string {
  const runs: [number, number][] = [];
  for (const i of idx) {
    const last = runs.at(-1);
    if (last && last[1] === i - 1) last[1] = i;
    else runs.push([i, i]);
  }
  const d = (i: number) => (en ? NY_DAYS[i].enMd : NY_DAYS[i].md);
  return runs.map(([a, b]) => (a === b ? d(a) : `${d(a)}${en ? "–" : "～"}${d(b)}`)).join(en ? ", " : "、");
}

const joinList = (xs: string[], en: boolean) => (en ? (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`) : xs.join("、"));

/**
 * 頁面最上面的一句總結，從 NY_GROUPS 的 grid 算（2026-12-06，健檢包 D）：
 * 有「休」的業別照休息區間分組；只有官方公告「開」的寫開放區間；完全沒有今年官方資料的列成「還沒公告」。
 * 不寫「超商照開」這類資料裡沒有的話——店家那列是 unknown，就會落在「還沒公告」。
 */
export function nySummary(en: boolean): string {
  const closed = new Map<string, string[]>();
  const open: string[] = [];
  const pending: string[] = [];
  for (const g of NY_GROUPS) {
    if (g.skipSummary) continue;
    const name = en ? g.shortEn : g.short;
    const shut = g.grid.flatMap((x, i) => (x.s === "closed" && x.kind === "official" ? [i] : []));
    const openIdx = g.grid.flatMap((x, i) => ((x.s === "open" || x.s === "mostly") && x.kind === "official" ? [i] : []));
    if (shut.length) {
      const r = dayRanges(shut, en);
      closed.set(r, [...(closed.get(r) ?? []), name]);
    } else if (openIdx.length) {
      const r = dayRanges(openIdx, en);
      if (g.mostly) open.push(en ? `${name} are mostly open ${r}` : `${name} ${r} 大多照常營業`);
      else open.push(en ? `${name} is open ${r}` : `${name} ${r} 開放`);
    }
    else pending.push(name);
  }
  const shutParts = [...closed].map(([r, names]) => (en ? `${joinList(names, en)} are closed ${r}` : `${r} ${joinList(names, en)}休息`));
  if (en) {
    const first = [...shutParts, ...open];
    const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
    const lead = first.length ? `${cap(joinList(first, en))}.` : "";
    const tail = pending.length ? ` ${cap(joinList(pending, en))}: this year's hours are not announced yet, so check each one before you go.` : "";
    return `${lead}${tail}`.trim();
  }
  const lead = [...shutParts, ...open].join("；");
  const tail = pending.length ? `${joinList(pending, en)}今年的公告還沒出，出發前看各家。` : "";
  return `${lead ? `${lead}。` : ""}${tail}`;
}
