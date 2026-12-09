// 日本年末年始（2026-12-29～2027-01-03）營業／交通頁的內容（2026-12-02，待辦「流量第二輪⑤」）。中英文各一份，頁面跟 FAQ 共用。
// 規則：只寫在官方頁面讀到的事實，每項標出處；今年（2026–27）還沒公告的，要寫「去年（2025–26）官方公告是…」或「請查官方」，不能把去年的當今年的。
// 更新：12 月中旬各業者公告後，把 kind 從 "lastYear"／"check" 改成 "official" 並對照原文；改 NEW_YEAR_CHECKED。
// 日期星期：2026-12-29 火、12-30 水、12-31 木、2027-01-01 金（元日）、01-02 土、01-03 日、01-04 月。

export const NEW_YEAR_CHECKED = "2026-12-02";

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
  yucho: { label: "ゆうちょ銀行：年末年始の取り扱い（2025年11月20日・昨年分）", labelEn: "Japan Post Bank: year-end and New Year services (20 Nov 2025, last year)", url: "https://www.jp-bank.japanpost.jp/news/2025/news_id002336.html" },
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
  zh: "福岡市地下鐵：去年（2025–26）官方公告 12/30～1/4 走「土曜・休日ダイヤ」。今年的公告還沒出，請看福岡市交通局。",
  en: "Fukuoka City Subway: last year's (2025–26) official notice ran the Saturday and holiday timetable from 30 Dec to 4 Jan. This year's notice is not out yet: check the Fukuoka City Transportation Bureau.",
  src: [NY_SRC.fukuokaSubway, NY_SRC.fukuokaSubwayTop],
};
const POST_CHECK: NyFact = {
  kind: "check",
  zh: "郵局窗口與配達日：我讀不到今年的官方公告，請看日本郵便的公告與各郵局的告示。",
  en: "Post office counters and delivery days: I could not read this year's official notice. Check Japan Post's announcements and the notice at each post office.",
  src: [NY_SRC.japanPost],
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
    facts: [GYOSEI, BANK_OPEN, POST_CHECK],
  },
  {
    id: "d1230",
    md: "12/30",
    enMd: "30 Dec",
    zhWeek: "三",
    enWeek: "Wed",
    zhTag: "銀行最後營業日",
    enTag: "Last bank day",
    facts: [GYOSEI, BANK_OPEN, SUBWAY_NOTE],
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
        kind: "lastYear",
        zh: "ゆうちょ銀行：去年 1/1～1/4 全國約 14,000 處 ATM 照常使用（假日服務）。今年的對照請看ゆうちょ公告。",
        en: "Japan Post Bank: last year about 14,000 ATM sites nationwide stayed in service from 1 to 4 Jan (holiday service). Check its notice for this year.",
        src: [NY_SRC.yucho],
      },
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
        kind: "check",
        zh: "百貨公司、超市、超商、藥妝：沒有統一規定，營業日與時間依各店公告（我沒有讀到可引用的官方統一說明），到店前看官網或店頭告示。",
        en: "Department stores, supermarkets, convenience stores and drugstores: there is no single rule, so hours follow each store's notice (I found no official overview to cite). Check the store's site or in-store notice before you go.",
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
    ],
  },
];

/** 1/4（一）：法定休日結束，官廳與銀行窗口恢復 */
export const NY_AFTER = {
  zh: "1/4（一）：法定的年末年始休日到 1/3 結束。官廳與銀行窗口依法回到平日，不過各家公司、店家與鐵路的恢復日不一定同步，仍以各自公告為準。",
  en: "4 Jan (Mon): the legal year-end and New Year holidays end on 3 Jan, so government offices and bank counters return to normal by law. Companies, stores and railways may resume on different days; follow each notice.",
  src: [NY_SRC.gyoseiLaw, NY_SRC.bankLaw],
};

/** 時間軸格子的狀態：closed 休、open 開、changed 有開但時刻不同（假日班表）、unknown 沒有統一規定或今年還沒公告 */
export type NyStatus = "closed" | "open" | "changed" | "unknown";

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
    zh: "郵局",
    en: "Post offices",
    zhBody: "今年的窗口與配達公告我沒讀到，請看日本郵便。去年的配達日表可當參考，但不是今年的。",
    enBody: "I could not read this year's counter and delivery notice, so check Japan Post. Last year's delivery table is only a reference, not this year's.",
    src: [NY_SRC.japanPost, NY_SRC.japanPostHoliday],
    short: "郵局",
    shortEn: "post offices",
    grid: [c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("unknown", "check")],
  },
  {
    id: "rail",
    zh: "JR・地鐵・私鐵",
    en: "JR, subways and private railways",
    zhBody: "福岡市地下鐵去年是 12/30～1/4 走休日時刻、1/1 凌晨加開臨時列車；東京、大阪與 JR、西鐵今年的運行公告我都沒讀到，請看各家官網。",
    enBody: "Last year Fukuoka City Subway ran its holiday timetable from 30 Dec to 4 Jan and added special trains after midnight on 1 Jan. I could not read this year's notices for Tokyo, Osaka, JR or Nishitetsu: check each company's site.",
    src: [NY_SRC.fukuokaSubway, NY_SRC.jrEast, NY_SRC.tokyoMetro, NY_SRC.osakaMetro, NY_SRC.jrKyushu, NY_SRC.nishitetsu],
    short: "電車",
    shortEn: "trains",
    gridNote: "格子是福岡市地下鐵去年的做法；其他鐵路看各家公告",
    gridNoteEn: "Cells show Fukuoka City Subway last year; other railways: check each notice",
    grid: [c("unknown", "check"), c("changed", "lastYear"), c("changed", "lastYear"), c("changed", "lastYear"), c("changed", "lastYear"), c("changed", "lastYear")],
  },
  {
    id: "shops",
    zh: "百貨・超商・藥妝",
    en: "Department stores, convenience stores, drugstores",
    zhBody: "沒有統一規定，依店家公告。我沒讀到可引用的官方統一說明，所以不寫「一般都有開」這種說法；到店前看官網或店頭告示。",
    enBody: "No single rule: follow each store's notice. I found no official overview to cite, so I do not claim that stores are generally open. Check the store's site or in-store notice.",
    src: [],
    short: "店家",
    shortEn: "stores",
    grid: [c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("unknown", "check"), c("unknown", "check")],
  },
  {
    id: "shrine",
    zh: "神社初詣",
    en: "Shrine visits (hatsumode)",
    zhBody: "太宰府天滿宮：12/31 6:30 開門到 1/4 21:00 昼夜不閉；1/1～1/3 24 小時；初詣交通管制地圖已公告。其他神社請看各自官網。",
    enBody: "Dazaifu Tenmangu: open from 6:30 on 31 Dec to 21:00 on 4 Jan, day and night; 24 hours from 1 to 3 Jan; traffic-control maps are published. For other shrines, check their own sites.",
    src: [NY_SRC.dazaifu, NY_SRC.dazaifuTraffic],
    short: "太宰府天滿宮",
    shortEn: "Dazaifu Tenmangu",
    gridNote: "格子是太宰府天滿宮；其他神社看各自官網",
    gridNoteEn: "Cells show Dazaifu Tenmangu; other shrines: check their own sites",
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
    const name = en ? g.shortEn : g.short;
    const shut = g.grid.flatMap((x, i) => (x.s === "closed" && x.kind === "official" ? [i] : []));
    const openIdx = g.grid.flatMap((x, i) => (x.s === "open" && x.kind === "official" ? [i] : []));
    if (shut.length) {
      const r = dayRanges(shut, en);
      closed.set(r, [...(closed.get(r) ?? []), name]);
    } else if (openIdx.length) open.push(en ? `${name} is open ${dayRanges(openIdx, en)}` : `${name} ${dayRanges(openIdx, en)} 開放`);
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
