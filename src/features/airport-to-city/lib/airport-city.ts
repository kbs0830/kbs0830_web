// 日本機場到市區（2026-12-02，流量研究 #13）：福岡、成田、羽田、關西、中部、新千歳、那霸。
// 每個交通方式一張卡：時間、票價、怎麼搭、官方來源。資料規則：
// - 時間、票價一律「約」；沒有查到可靠數字的欄位留空（頁面顯示「請查官方」），不用猜的補
// - 時間以官方頁面為準：羽田（tokyo-haneda.com 各車站所要時間）、JR 北海道（快速 Airport）、名古屋市觀光（中部國際機場）、福岡機場（國內線直結地下鐵、國際線免費接駁巴士）
// - 票價有些業者官網是 JavaScript 動態載入、抓不到：這些來自乘換案內與業者公開頁的整理，兩個來源對不上的寫成範圍；頁面都標「以官方為準」
// - 入境審查與領行李要多久：機場官方沒有公布固定時間，所以不寫分鐘數，只寫流程跟官方連結
// 日文版沒做（使用者的決定：日本人不需要）。英文字串不能有漢字（e2e/i18n.spec.ts 會掃）。

export interface Bi {
  zh: string;
  en: string;
}
export interface Src {
  label: string;
  url: string;
}
export type ModeKind = "subway" | "rail" | "express" | "monorail" | "bus" | "free";

export interface Mode {
  id: string;
  kind: ModeKind;
  name: Bi;
  /** 到哪裡 */
  to: Bi;
  min: number;
  max?: number;
  /** 日圓；沒查到可靠數字就不給 */
  fare?: { min: number; max?: number; extra?: Bi };
  freq?: Bi;
  how: Bi;
  src: Src;
}

export interface Faq {
  q: string;
  a: string;
  qEn: string;
  aEn: string;
  source?: Src;
}

export interface CityAirport {
  slug: string;
  code: string;
  name: Bi;
  city: Bi;
  /** 一句話答案（頁面第一句、meta description 用） */
  answer: Bi;
  title: Bi;
  modes: Mode[];
  /** 國際線落地要先搭接駁才到得了車站（福岡）：shuttleId 是接駁那張卡，viaIds 是接駁之後再搭的卡；合計＝接駁分鐘＋該卡分鐘 */
  intl?: {
    shuttleId: string;
    viaIds: string[];
    /** 合計卡標題、說明、「最快那張卡」的提醒；沒給就用福岡的預設字樣。add 裡的 {m} 換成接駁分鐘 */
    heading?: Bi;
    note?: Bi;
    add?: Bi;
  };
  /** 官方列出的其他車站所要時間（羽田用），只放官方有寫的 */
  extraTimes?: { to: Bi; min: number }[];
  tips: Bi[];
  faq: Faq[];
  official: Src[];
}

// 英文頁的官方來源名稱（資料裡的 label 是中文；英文頁不能有漢字）。key 是網址的 host
const SRC_EN: Record<string, string> = {
  "www.fukuoka-airport.jp": "Fukuoka Airport: access",
  "subway.city.fukuoka.lg.jp": "Fukuoka City Transportation Bureau, Fukuoka City Subway fare table (from April 1, 2026)",
  "www.narita-airport.jp": "Narita Airport: access",
  "www.jreast.co.jp": "JR East: Narita Express",
  "tokyo-haneda.com": "Tokyo International Airport (Haneda): access by train and monorail",
  "www.tokyo-monorail.co.jp": "Tokyo Monorail",
  "www.nankai.co.jp": "Nankai Electric Railway",
  "www.jr-odekake.net": "JR West",
  "www.kansai-airport.or.jp": "Kansai Airports",
  "www.nagoya-info.jp": "Nagoya City tourism: Chubu Centrair access",
  "www.meitetsu.co.jp": "Meitetsu (Nagoya Railroad)",
  "www.jrhokkaido.co.jp": "JR Hokkaido: Rapid Airport",
  "www.yui-rail.co.jp": "Okinawa Urban Monorail (Yui Rail)",
  "www.moj.go.jp": "Immigration Services Agency of Japan",
  "vjw-lp.digital.go.jp": "Visit Japan Web (Digital Agency)",
  "www.digital.go.jp": "Visit Japan Web (Digital Agency)",
};

export function srcLabel(s: Src, en: boolean): string {
  return en ? (SRC_EN[new URL(s.url).host] ?? s.url) : s.label;
}

export const AS_OF = "2026-12-02";

export const ENTRY_SRC: Src[] = [
  { label: "出入國在留管理廳（Immigration Services Agency of Japan）", url: "https://www.moj.go.jp/isa/" },
  { label: "Visit Japan Web（數位廳）", url: "https://vjw-lp.digital.go.jp/" },
];

const subwayFuk = "https://subway.city.fukuoka.lg.jp/";

export const AIRPORTS: CityAirport[] = [
  {
    slug: "fuk",
    code: "FUK",
    name: { zh: "福岡機場", en: "Fukuoka Airport" },
    city: { zh: "博多・天神", en: "Hakata / Tenjin" },
    title: { zh: "福岡機場到博多、天神怎麼去？地鐵幾分鐘", en: "Fukuoka Airport to Hakata and Tenjin: how long and how to go" },
    answer: {
      zh: "福岡機場到博多搭地鐵空港線約 5 分鐘、到天神約 11 分鐘，是日本市區最近的機場之一。國內線航廈直接連到地鐵站；從台灣飛來的國際線要先搭免費接駁巴士（約 10 分鐘）到國內線航廈再轉地鐵，全程到博多約 15 分鐘、到天神約 21 分鐘（不含等車）。",
      en: "From Fukuoka Airport the subway takes about 5 minutes to Hakata and about 11 minutes to Tenjin, one of the closest airports to a city center in Japan. The domestic terminal connects straight to the subway station; from the international terminal take the free shuttle bus (about 10 minutes) to the domestic terminal first, so the whole trip is about 15 minutes to Hakata and about 21 to Tenjin (waiting not included).",
    },
    modes: [
      {
        id: "shuttle",
        kind: "free",
        name: { zh: "國際線⇄國內線 免費接駁巴士", en: "Free shuttle between terminals" },
        to: { zh: "國內線航廈（再轉地鐵）", en: "Domestic terminal (then the subway)" },
        min: 10,
        fare: { min: 0 },
        how: {
          zh: "從國際線航廈搭免費連絡巴士到國內線航廈，約 10 分鐘，再從國內線航廈直結的地鐵站搭車。國際線落地的人請把這段加進行程。",
          en: "From the international terminal take the free connecting bus to the domestic terminal (about 10 minutes), then the subway from the station attached to it. Add this leg if you land on an international flight.",
        },
        src: { label: "福岡機場：連絡巴士", url: "https://www.fukuoka-airport.jp/access/" },
      },
      {
        id: "subway-hakata",
        kind: "subway",
        name: { zh: "福岡市地下鐵空港線", en: "Fukuoka City Subway (Kuko Line)" },
        to: { zh: "博多站（JR 新幹線）", en: "Hakata Station (JR, Shinkansen)" },
        min: 5,
        // 福岡市交通局料金表（令和8年4月1日〜）2 區 大人 260 円，2026-12-17 總機查證
        fare: { min: 260 },
        how: {
          zh: "搭空港線往「姪浜」方向，福岡空港站→博多站只有一站。國內線航廈改札口出來即是；日本的交通 IC 卡（Suica、ICOCA 等）可以直接刷。",
          en: "Take the Kuko Line toward Meinohama; Hakata is the very next stop after Fukuoka Airport Station. Suica, ICOCA and other transit IC cards work at the gates.",
        },
        src: { label: "福岡市交通局《福岡市地下鉄料金表》（令和8年4月1日起）", url: "https://subway.city.fukuoka.lg.jp/fare/ryokin.php" },
      },
      {
        id: "subway-tenjin",
        kind: "subway",
        name: { zh: "福岡市地下鐵空港線", en: "Fukuoka City Subway (Kuko Line)" },
        to: { zh: "天神站（逛街、住宿多）", en: "Tenjin Station (shopping, many hotels)" },
        min: 11,
        // 福岡市交通局料金表（令和8年4月1日〜）2 區 大人 260 円，2026-12-17 總機查證
        fare: { min: 260 },
        how: {
          zh: "同一條空港線，博多站之後再三站就是天神；不用換車。要去西鐵福岡（天神）站，出站再走幾分鐘。",
          en: "Same Kuko Line, three more stops past Hakata, no transfer. The Nishitetsu Fukuoka (Tenjin) station is a short walk from the subway station.",
        },
        src: { label: "福岡市交通局《福岡市地下鉄料金表》（令和8年4月1日起）", url: "https://subway.city.fukuoka.lg.jp/fare/ryokin.php" },
      },
    ],
    intl: { shuttleId: "shuttle", viaIds: ["subway-hakata", "subway-tenjin"] },
    tips: [
      { zh: "福岡機場沒有 JR 車站，要接 JR 新幹線就在博多站轉。", en: "There is no JR station at the airport; change to the JR Shinkansen at Hakata." },
      { zh: "地鐵末班與首班時間請看福岡市交通局時刻表，晚上落地時先確認。", en: "Check the Fukuoka City Subway timetable for first and last trains if you land late." },
    ],
    faq: [
      {
        q: "福岡機場到博多要多久？",
        a: "搭地下鐵空港線約 5 分鐘（一站）；到天神約 11 分鐘。國際線航廈要先搭免費接駁巴士（約 10 分鐘）到國內線航廈。",
        qEn: "How long is it from Fukuoka Airport to Hakata?",
        aEn: "About 5 minutes on the Kuko Line subway (one stop), and about 11 minutes to Tenjin. From the international terminal, first take the free shuttle bus (about 10 minutes) to the domestic terminal.",
        source: { label: "福岡機場：交通接駁", url: "https://www.fukuoka-airport.jp/access/" },
      },
      {
        q: "福岡機場到博多、天神的地鐵票價？",
        a: "單程 260 日圓（大人；小孩 130 日圓），福岡市交通局料金表 2 區。票價可能調整，搭乘前以福岡市交通局公告為準。",
        qEn: "How much is the subway from Fukuoka Airport to Hakata or Tenjin?",
        aEn: "260 yen one way for adults (130 yen for children), zone 2 on the Fukuoka City Subway fare table. Fares can change, so check the Fukuoka City Transportation Bureau before you ride.",
        source: { label: "福岡市交通局《福岡市地下鉄料金表》（令和8年4月1日起）", url: "https://subway.city.fukuoka.lg.jp/fare/ryokin.php" },
      },
      {
        q: "從國際線航廈怎麼搭地鐵？",
        a: "地下鐵站直結的是國內線航廈。國際線航廈搭免費連絡巴士（約 10 分鐘）到國內線航廈，再走到地鐵站。",
        qEn: "How do I reach the subway from the international terminal?",
        aEn: "The subway station connects to the domestic terminal. Take the free connecting bus (about 10 minutes) from the international terminal to the domestic terminal, then walk to the station.",
        source: { label: "福岡機場：地下鐵", url: "https://www.fukuoka-airport.jp/access/subway.html" },
      },
    ],
    official: [
      { label: "福岡機場：交通接駁", url: "https://www.fukuoka-airport.jp/access/" },
      { label: "福岡市交通局", url: subwayFuk },
    ],
  },
  {
    slug: "nrt",
    code: "NRT",
    name: { zh: "成田機場", en: "Narita Airport" },
    city: { zh: "東京・上野", en: "Tokyo / Ueno" },
    title: { zh: "成田機場到東京怎麼去？Skyliner、成田特快、一般電車比較", en: "Narita Airport to Tokyo: Skyliner, Narita Express and local trains compared" },
    answer: {
      zh: "成田機場離東京市區較遠：京成 Skyliner 到日暮里最快約 36 分鐘，JR 成田特快（N'EX）到東京站最快約 53 分鐘，便宜的京成一般列車要 1 小時以上。要先確認自己的航廈：第 1 航廈走到「成田空港站」、第 2、3 航廈走到「空港第 2 大樓站」。",
      en: "Narita is far from central Tokyo: the Keisei Skyliner reaches Nippori in about 36 minutes at best, and the JR Narita Express reaches Tokyo Station in about 53 minutes at best. The cheaper Keisei local trains take over an hour. First check your terminal: Terminal 1 uses Narita Airport Station, Terminals 2 and 3 use Airport Terminal 2 Station.",
    },
    modes: [
      {
        id: "skyliner",
        kind: "express",
        name: { zh: "京成 Skyliner（全車指定席）", en: "Keisei Skyliner (all reserved)" },
        to: { zh: "日暮里站（轉山手線、可到上野）", en: "Nippori Station (JR Yamanote Line; Ueno is next door)" },
        min: 36,
        fare: { min: 2570, extra: { zh: "含特急券", en: "incl. express fee" } },
        how: {
          zh: "最快的一種。到日暮里再轉 JR 山手線，上野、東京都心都方便；部分班次直達京成上野。",
          en: "The fastest option. Change at Nippori to the JR Yamanote Line for Ueno and central Tokyo; some trains run on to Keisei Ueno.",
        },
        src: { label: "成田機場：電車交通", url: "https://www.narita-airport.jp/jp/access/train/" },
      },
      {
        id: "nex",
        kind: "express",
        name: { zh: "JR 成田特快（N'EX、全車指定席）", en: "JR Narita Express (N'EX, all reserved)" },
        to: { zh: "東京站（直達；也停品川、新宿、橫濱）", en: "Tokyo Station (direct; also Shinagawa, Shinjuku, Yokohama)" },
        min: 53,
        fare: { min: 3000, max: 3500, extra: { zh: "含特急券，各來源寫法不一", en: "incl. express fee; sources vary" } },
        how: {
          zh: "不用換車直達東京、品川、新宿、橫濱，行李多或住新宿、渋谷一帶最省事。成田機場第 1、第 2 航廈站都有停。",
          en: "A direct train to Tokyo, Shinagawa, Shinjuku and Yokohama with no change, easiest with heavy luggage or a hotel near Shinjuku or Shibuya. It stops at both airport stations.",
        },
        src: { label: "JR 東日本：成田特快", url: "https://www.jreast.co.jp/multi/nex/" },
      },
      {
        id: "keisei-local",
        kind: "rail",
        name: { zh: "京成電鐵 一般列車（特急、快速）", en: "Keisei regular trains (limited express, rapid)" },
        to: { zh: "上野、日暮里、淺草方向", en: "Ueno, Nippori and Asakusa side" },
        min: 60,
        max: 80,
        how: {
          zh: "不用指定席、最便宜，但要 1 小時以上；有的班次直通都營淺草線，到淺草、日本橋不必換車。票價與停靠站請查京成官網。",
          en: "No seat reservation and the cheapest option, but over an hour; some trains run through onto the Toei Asakusa Line toward Asakusa and Nihombashi. Check Keisei for fares and stops.",
        },
        src: { label: "成田機場：電車交通", url: "https://www.narita-airport.jp/jp/access/train/" },
      },
      {
        id: "bus",
        kind: "bus",
        name: { zh: "機場巴士（利木津、廉價巴士）", en: "Airport buses" },
        to: { zh: "東京站、新宿、銀座等", en: "Tokyo Station, Shinjuku, Ginza and more" },
        min: 60,
        max: 90,
        how: {
          zh: "不用換車也不用搬行李上下樓梯，但會看路況塞車；各路線、票價、班次請查成田機場巴士頁面。",
          en: "No transfers and no stairs, but it depends on traffic. Check the airport's bus page for routes, fares and times.",
        },
        src: { label: "成田機場：巴士", url: "https://www.narita-airport.jp/jp/access/bus/" },
      },
    ],
    tips: [
      { zh: "第 1 航廈：成田空港站，第 2、3 航廈：空港第 2 大樓站，電車站走到航廈約 5～10 分鐘（成田機場官方說明）。", en: "Terminal 1: Narita Airport Station. Terminals 2 and 3: Airport Terminal 2 Station. The walk is about 5 to 10 minutes per the airport's own guide." },
      { zh: "住新宿、渋谷選 N'EX 或巴士，住上野、淺草選 Skyliner 或京成；成田到羽田的方法在下面連結。", en: "Staying around Shinjuku or Shibuya, the N'EX or a bus is easier; Ueno or Asakusa suits Skyliner or Keisei. For Narita to Haneda see the Haneda page." },
    ],
    faq: [
      {
        q: "成田機場到東京站要多久？",
        a: "搭 JR 成田特快（N'EX）最快約 53 分鐘直達東京站。搭京成 Skyliner 到日暮里最快約 36 分鐘，再轉 JR 到東京站總共約 1 小時。",
        qEn: "How long does it take from Narita Airport to Tokyo Station?",
        aEn: "The JR Narita Express takes about 53 minutes at best and goes straight to Tokyo Station. The Keisei Skyliner reaches Nippori in about 36 minutes, and with a change to JR the trip to Tokyo Station is about an hour.",
        source: { label: "JR 東日本：成田特快", url: "https://www.jreast.co.jp/multi/nex/" },
      },
      {
        q: "成田機場到上野怎麼去最快？",
        a: "京成 Skyliner 是最快的，到日暮里約 36 分鐘，再搭一站 JR 就到上野；部分班次可直達京成上野。一般列車較慢但不需要指定席。",
        qEn: "What is the fastest way from Narita Airport to Ueno?",
        aEn: "The Keisei Skyliner is fastest: about 36 minutes to Nippori, then one JR stop to Ueno. Some trains go directly to Keisei Ueno. Regular trains are slower but need no reserved seat.",
        source: { label: "成田機場：電車交通", url: "https://www.narita-airport.jp/jp/access/train/" },
      },
      {
        q: "成田機場第 1、第 2 航廈搭電車有什麼不同？",
        a: "第 1 航廈走到「成田空港站」，第 2、3 航廈走到「空港第 2 大樓站」，走路約 5～10 分鐘，搭車前先確認自己的航廈。",
        qEn: "Which station do I use for Terminal 1 and Terminal 2?",
        aEn: "Terminal 1 uses Narita Airport Station, and Terminals 2 and 3 use Airport Terminal 2 Station. Walking takes about 5 to 10 minutes, so check your terminal first.",
        source: { label: "成田機場：電車交通", url: "https://www.narita-airport.jp/jp/access/train/" },
      },
    ],
    official: [
      { label: "成田機場：電車交通", url: "https://www.narita-airport.jp/jp/access/train/" },
      { label: "JR 東日本：成田特快", url: "https://www.jreast.co.jp/multi/nex/" },
    ],
  },
  {
    slug: "hnd",
    code: "HND",
    name: { zh: "羽田機場", en: "Haneda Airport" },
    city: { zh: "東京・品川", en: "Tokyo / Shinagawa" },
    title: { zh: "羽田機場到東京市區要多久？品川、濱松町、新宿、澀谷", en: "Haneda Airport to central Tokyo: Shinagawa, Hamamatsucho, Shinjuku, Shibuya" },
    answer: {
      zh: "羽田機場離市區很近：官方標示到品川約 15 分鐘、濱松町約 20 分鐘、東京站約 30 分鐘、澀谷約 45 分鐘、新宿約 50 分鐘。搭京急線或東京單軌電車，兩條都直結航廈。",
      en: "Haneda is close to the city. The airport's own guide gives about 15 minutes to Shinagawa, 20 to Hamamatsucho, 30 to Tokyo Station, 45 to Shibuya and 50 to Shinjuku. Both the Keikyu Line and the Tokyo Monorail connect directly to the terminals.",
    },
    modes: [
      {
        id: "keikyu-shinagawa",
        kind: "rail",
        name: { zh: "京急線（空港線）", en: "Keikyu Line" },
        to: { zh: "品川站（新幹線、山手線）", en: "Shinagawa Station (Shinkansen, Yamanote Line)" },
        min: 15,
        fare: { min: 330 },
        how: {
          zh: "從航廈地下直接搭，不用換車到品川；往淺草線方向的列車可直通都營地下鐵與京成線，到日本橋、淺草也不必換車。",
          en: "Board underground at the terminal and ride to Shinagawa without changing. Trains running through to the Toei Asakusa Line reach Nihombashi and Asakusa with no change.",
        },
        src: { label: "羽田機場：電車、單軌電車", url: "https://tokyo-haneda.com/access/train/" },
      },
      {
        id: "keikyu-tokyo",
        kind: "rail",
        name: { zh: "京急線＋轉乘 JR", en: "Keikyu Line plus a JR change" },
        to: { zh: "東京站", en: "Tokyo Station" },
        min: 30,
        fare: { min: 540, extra: { zh: "經京急蒲田或品川轉乘", en: "changing at Keikyu Kamata or Shinagawa" } },
        how: {
          zh: "官方標示到東京站約 30 分鐘；乘換案內的搜尋結果是 39 分鐘（含轉乘等候），預留 40 分鐘比較穩。",
          en: "The airport's guide says about 30 minutes to Tokyo Station; transit search shows about 39 minutes including the change, so leave 40 minutes to be safe.",
        },
        src: { label: "羽田機場：電車、單軌電車", url: "https://tokyo-haneda.com/access/train/" },
      },
      {
        id: "monorail",
        kind: "monorail",
        name: { zh: "東京單軌電車", en: "Tokyo Monorail" },
        to: { zh: "濱松町站（轉 JR 山手線、京濱東北線）", en: "Hamamatsucho Station (JR Yamanote and Keihin-Tohoku lines)" },
        min: 20,
        how: {
          zh: "官方標示約 20 分鐘；快速（空港快速）比普通車快，座位視野也不錯。票價請查東京單軌電車官網。",
          en: "About 20 minutes per the airport's guide; the Airport Rapid is faster than the local, and the views are good. Check Tokyo Monorail for fares.",
        },
        src: { label: "東京單軌電車", url: "https://www.tokyo-monorail.co.jp/" },
      },
    ],
    extraTimes: [
      { to: { zh: "品川", en: "Shinagawa" }, min: 15 },
      { to: { zh: "濱松町", en: "Hamamatsucho" }, min: 20 },
      { to: { zh: "東京站", en: "Tokyo Station" }, min: 30 },
      { to: { zh: "橫濱", en: "Yokohama" }, min: 30 },
      { to: { zh: "上野、淺草", en: "Ueno, Asakusa" }, min: 40 },
      { to: { zh: "澀谷", en: "Shibuya" }, min: 45 },
      { to: { zh: "新宿", en: "Shinjuku" }, min: 50 },
      { to: { zh: "舞濱（迪士尼）", en: "Maihama (Disney Resort)" }, min: 50 },
    ],
    tips: [
      { zh: "羽田到成田機場官方標示約 1 小時 45 分鐘，轉機請預留更多時間。", en: "The airport's guide gives about 1 hour 45 minutes from Haneda to Narita, so allow more for a transfer." },
      { zh: "深夜到達：京急、單軌末班車有時間限制，先看官方時刻表。", en: "If you land late, check the last trains of the Keikyu Line and Monorail on their timetables." },
    ],
    faq: [
      {
        q: "羽田機場到新宿、澀谷要多久？",
        a: "依羽田機場官方標示，到澀谷約 45 分鐘、到新宿約 50 分鐘、到東京站約 30 分鐘（電車、單軌電車，目安）。",
        qEn: "How long is it from Haneda Airport to Shinjuku or Shibuya?",
        aEn: "The airport's guide says about 45 minutes to Shibuya, about 50 to Shinjuku and about 30 to Tokyo Station by train or monorail (a rough guide).",
        source: { label: "羽田機場：電車、單軌電車", url: "https://tokyo-haneda.com/access/train/" },
      },
      {
        q: "羽田機場到品川多少錢？",
        a: "搭京急線約 330 日圓、約 15 分鐘（乘換案內查詢結果）。票價可能調整，以京急官網為準。",
        qEn: "How much is Haneda Airport to Shinagawa?",
        aEn: "About 330 yen and about 15 minutes on the Keikyu Line, per a transit search. Fares can change, so check Keikyu.",
        source: { label: "羽田機場：電車、單軌電車", url: "https://tokyo-haneda.com/access/train/" },
      },
      {
        q: "羽田機場和成田機場哪個離市區近？",
        a: "羽田近很多：羽田到東京站約 30 分鐘，成田到東京站最快約 53 分鐘（特急）。",
        qEn: "Which is closer to central Tokyo, Haneda or Narita?",
        aEn: "Haneda is much closer: about 30 minutes to Tokyo Station, against about 53 minutes at best from Narita by express.",
        source: { label: "羽田機場：電車、單軌電車", url: "https://tokyo-haneda.com/access/train/" },
      },
    ],
    official: [
      { label: "羽田機場：電車、單軌電車", url: "https://tokyo-haneda.com/access/train/" },
      { label: "東京單軌電車", url: "https://www.tokyo-monorail.co.jp/" },
    ],
  },
  {
    slug: "kix",
    code: "KIX",
    name: { zh: "關西機場", en: "Kansai Airport" },
    city: { zh: "難波・梅田（大阪）", en: "Namba / Umeda (Osaka)" },
    title: { zh: "關西機場到難波、梅田怎麼去？南海 Rapi:t 與 JR 比較", en: "Kansai Airport to Namba and Umeda: Nankai Rapi:t and JR compared" },
    answer: {
      zh: "關西機場到難波搭南海電鐵：特急 Rapi:t 最快約 34～40 分鐘，空港急行約 45～50 分鐘；到梅田（大阪站）搭 JR 關空快速約 70 分鐘。住心齋橋、道頓堀一帶選南海最方便。",
      en: "To Namba take the Nankai line: the Rapi:t limited express takes about 34 to 40 minutes and the Airport Express about 45 to 50. To Umeda (Osaka Station) the JR Kansai-Airport Rapid takes about 70 minutes. Nankai is the easiest if you stay around Shinsaibashi or Dotonbori.",
    },
    modes: [
      {
        id: "shuttle-t2",
        kind: "free",
        name: { zh: "第 2 航廈（LCC）⇄ 第 1 航廈 免費接駁巴士", en: "Free shuttle between Terminal 2 (LCC) and Terminal 1" },
        to: { zh: "第 1 航廈（電車站在這裡）", en: "Terminal 1 (where the train station is)" },
        min: 7,
        max: 9,
        fare: { min: 0 },
        how: {
          zh: "官方說明從 AEROPLAZA 發車的免費巴士，約 7～9 分鐘（2026-12-13 查證）。官方頁沒有寫班距，所以這裡不寫；從第 2 航廈（LCC）落地的人要把這段加進行程。",
          en: "The airport's official page says a free bus runs from AEROPLAZA, about 7 to 9 minutes (checked 2026-12-13). The page gives no frequency, so none is shown here. Add this leg if you land at Terminal 2 (low-cost carriers).",
        },
        src: { label: "關西機場：航廈間接駁巴士", url: "https://www.kansai-airport.or.jp/en/access/to-airport/bus" },
      },
      {
        id: "rapit",
        kind: "express",
        name: { zh: "南海 特急 Rapi:t（全車指定席）", en: "Nankai Rapi:t limited express (all reserved)" },
        to: { zh: "難波站（南海）", en: "Nankai Namba Station" },
        min: 34,
        max: 40,
        fare: { min: 1670, extra: { zh: "含特急券，單一來源", en: "incl. express fee; one source" } },
        how: {
          zh: "最快、座位寬敞放得下大行李，直達難波。南海難波站跟 JR 難波站、地下鐵難波站是不同的站，要走一段，出站前看清楚。",
          en: "The fastest and has room for large luggage, running direct to Namba. Nankai Namba, JR Namba and the subway's Namba are different stations a short walk apart, so check the exit before you leave.",
        },
        src: { label: "南海電鐵：關西機場", url: "https://www.nankai.co.jp/" },
      },
      {
        id: "airport-express",
        kind: "rail",
        name: { zh: "南海 空港急行（不用指定）", en: "Nankai Airport Express (no reservation)" },
        to: { zh: "難波站（南海）", en: "Nankai Namba Station" },
        min: 45,
        max: 50,
        fare: { min: 970 },
        how: {
          zh: "便宜、不用買指定席，直接搭，約半小時一班以上（時刻看官網）；行李多的話尖峰時段車廂會擠。",
          en: "Cheaper, no reservation needed, just board; check the timetable for frequency. The cars can be crowded at peak times if you have large luggage.",
        },
        src: { label: "南海電鐵：關西機場", url: "https://www.nankai.co.jp/" },
      },
      {
        id: "jr",
        kind: "rail",
        name: { zh: "JR 關空快速（也有特急 HARUKA）", en: "JR Kansai-Airport Rapid (and HARUKA limited express)" },
        to: { zh: "大阪站（梅田）", en: "Osaka Station (Umeda)" },
        min: 70,
        how: {
          zh: "關空快速直達大阪站，不用換車；HARUKA 特急到新大阪、天王寺比較快。票價與班次請查 JR 西日本。",
          en: "The Kansai-Airport Rapid goes direct to Osaka Station; the HARUKA limited express is faster to Shin-Osaka and Tennoji. Check JR West for fares and times.",
        },
        src: { label: "JR 西日本：關西機場", url: "https://www.jr-odekake.net/" },
      },
      {
        id: "bus",
        kind: "bus",
        name: { zh: "利木津巴士", en: "Airport limousine bus" },
        to: { zh: "梅田、難波、飯店", en: "Umeda, Namba and hotels" },
        min: 60,
        max: 80,
        how: {
          zh: "不用換車、行李不用扛，但會看路況；路線與票價請查關西機場官網。",
          en: "No transfers and no lifting luggage, but it depends on traffic. Check the Kansai Airports site for routes and fares.",
        },
        src: { label: "關西機場：交通", url: "https://www.kansai-airport.or.jp/" },
      },
    ],
    intl: {
      shuttleId: "shuttle-t2",
      viaIds: ["rapit", "airport-express", "jr"],
      heading: { zh: "從第 2 航廈（LCC）落地 · 全程大約這麼久", en: "Landing at Terminal 2 (low-cost carriers): about this long" },
      note: { zh: "不含等車時間，也不含入境審查與領行李。第 1 航廈落地的人沒有接駁這一段，直接到電車站即可。", en: "Waiting for the bus and the train is not included, and neither are immigration and baggage claim. If you land at Terminal 1 there is no shuttle leg; go straight to the train station." },
      add: { zh: "從第 2 航廈（LCC）落地要先搭免費接駁巴士到第 1 航廈，再加約 {m} 分鐘。", en: "Landing at Terminal 2 (low-cost carriers)? Add about {m} minutes for the free shuttle bus to Terminal 1 first." },
    },
    tips: [
      { zh: "電車站在第 1 航廈（T1）；第 2 航廈（LCC）要搭免費接駁巴士到 T1 再轉電車。", en: "The train station is at Terminal 1. From Terminal 2 (low-cost carriers) take the free shuttle bus to Terminal 1 first." },
    ],
    faq: [
      {
        q: "關西機場到難波要多久？",
        a: "南海特急 Rapi:t 約 34～40 分鐘，空港急行約 45～50 分鐘。南海難波站跟 JR 難波站是不同的站。",
        qEn: "How long does it take from Kansai Airport to Namba?",
        aEn: "About 34 to 40 minutes on the Nankai Rapi:t and about 45 to 50 on the Airport Express. Nankai Namba and JR Namba are different stations.",
        source: { label: "南海電鐵", url: "https://www.nankai.co.jp/" },
      },
      {
        q: "關西機場到梅田（大阪站）怎麼去？",
        a: "搭 JR 關空快速直達大阪站，約 70 分鐘，不用換車。也可以搭南海到難波再轉御堂筋線到梅田。",
        qEn: "How do I get from Kansai Airport to Umeda (Osaka Station)?",
        aEn: "Take the JR Kansai-Airport Rapid direct to Osaka Station, about 70 minutes with no change. Alternatively ride Nankai to Namba and change to the Midosuji subway line to Umeda.",
        source: { label: "JR 西日本", url: "https://www.jr-odekake.net/" },
      },
      {
        q: "關西機場到難波的票價？",
        a: "空港急行約 970 日圓；特急 Rapi:t 另加特急券，合計約 1,670 日圓。票價可能調整，以南海電鐵公告為準。",
        qEn: "How much is Kansai Airport to Namba?",
        aEn: "The Airport Express is about 970 yen, and the Rapi:t with its express fee is about 1,670 yen in total. Fares can change, so check Nankai.",
        source: { label: "南海電鐵", url: "https://www.nankai.co.jp/" },
      },
    ],
    official: [
      { label: "南海電鐵", url: "https://www.nankai.co.jp/" },
      { label: "JR 西日本", url: "https://www.jr-odekake.net/" },
      { label: "關西機場", url: "https://www.kansai-airport.or.jp/" },
    ],
  },
  {
    slug: "ngo",
    code: "NGO",
    name: { zh: "中部國際機場（Centrair）", en: "Chubu Centrair Airport" },
    city: { zh: "名古屋", en: "Nagoya" },
    title: { zh: "中部國際機場到名古屋要多久？名鐵 μ-Sky 與一般特急", en: "Chubu Centrair Airport to Nagoya: Meitetsu μ-Sky and limited express" },
    answer: {
      zh: "中部國際機場到名古屋站搭名鐵約 28～35 分鐘，最快的是特急 μ-Sky（全車指定席，要加座席券）；到金山約 24～32 分鐘，到榮、伏見方向約 40 分鐘。",
      en: "From Chubu Centrair Airport the Meitetsu line takes about 28 to 35 minutes to Nagoya Station; the fastest is the μ-Sky limited express (all reserved, extra seat fee). Kanayama takes about 24 to 32 minutes and Sakae or Fushimi about 40.",
    },
    modes: [
      {
        id: "musky",
        kind: "express",
        name: { zh: "名鐵 μ-Sky／特急", en: "Meitetsu μ-Sky / limited express" },
        to: { zh: "名鐵名古屋站", en: "Meitetsu Nagoya Station" },
        min: 28,
        max: 35,
        fare: { min: 890, max: 980, extra: { zh: "μ-Sky 另加座席券約 360～450", en: "μ-Sky adds a seat fee of about 360 to 450" } },
        how: {
          zh: "名古屋市觀光官網的說明：到名古屋站約 28～35 分鐘。μ-Sky 全車指定席，不指定的一般特急車費相同但不加座席券。",
          en: "The Nagoya city tourism site gives about 28 to 35 minutes to Nagoya Station. The μ-Sky is all reserved; ordinary limited express trains cost the same base fare without the seat fee.",
        },
        src: { label: "名古屋市觀光：中部國際機場交通", url: "https://www.nagoya-info.jp/access/centrair/" },
      },
      {
        id: "kanayama",
        kind: "rail",
        name: { zh: "名鐵（往金山）", en: "Meitetsu (to Kanayama)" },
        to: { zh: "金山站（JR、地下鐵轉乘）", en: "Kanayama Station (JR and subway change)" },
        min: 24,
        max: 32,
        fare: { min: 830 },
        how: {
          zh: "要去熱田神宮、名古屋港方向，或搭 JR 中央線的人，金山比名古屋站快一點。",
          en: "Kanayama is a little quicker than Nagoya Station if you are heading to Atsuta Shrine or the port, or changing to the JR Chuo Line.",
        },
        src: { label: "名古屋市觀光：中部國際機場交通", url: "https://www.nagoya-info.jp/access/centrair/" },
      },
      {
        id: "sakae",
        kind: "rail",
        name: { zh: "名鐵＋轉乘（往榮、伏見）", en: "Meitetsu plus a change (to Sakae, Fushimi)" },
        to: { zh: "榮、伏見方向", en: "Sakae and Fushimi area" },
        min: 40,
        how: {
          zh: "市中心逛街、住榮或伏見一帶：官方標示約 40 分鐘，在金山或名古屋換地下鐵。",
          en: "For shopping in the center or a hotel in Sakae or Fushimi: about 40 minutes per the site, changing to the subway at Kanayama or Nagoya.",
        },
        src: { label: "名古屋市觀光：中部國際機場交通", url: "https://www.nagoya-info.jp/access/centrair/" },
      },
    ],
    tips: [
      { zh: "機場站「中部國際機場站」就在航廈旁，天橋走過去。", en: "Chubu Centrair Airport Station sits next to the terminal, connected by a walkway." },
      { zh: "名古屋站有 JR、名鐵、近鐵、地下鐵，出站前先確認要去哪一條。", en: "Nagoya Station has JR, Meitetsu, Kintetsu and subway lines, so decide which one before leaving the platform." },
    ],
    faq: [
      {
        q: "中部國際機場到名古屋站要多久？",
        a: "搭名鐵約 28～35 分鐘（名古屋市觀光官網）。最快是特急 μ-Sky，要另加座席券。",
        qEn: "How long is Chubu Centrair Airport to Nagoya Station?",
        aEn: "About 28 to 35 minutes on the Meitetsu line, per the Nagoya city tourism site. The fastest is the μ-Sky limited express, which adds a seat fee.",
        source: { label: "名古屋市觀光", url: "https://www.nagoya-info.jp/access/centrair/" },
      },
      {
        q: "中部國際機場到名古屋的票價？",
        a: "名鐵車費約 890～980 日圓；搭 μ-Sky 另加座席券約 360～450 日圓。來源寫法不一、可能調整，以名鐵公告為準。",
        qEn: "How much is Chubu Centrair Airport to Nagoya?",
        aEn: "The Meitetsu base fare is about 890 to 980 yen, and the μ-Sky adds a seat fee of about 360 to 450 yen. Sources differ and fares can change, so check Meitetsu.",
        source: { label: "名古屋市觀光", url: "https://www.nagoya-info.jp/access/centrair/" },
      },
      {
        q: "中部國際機場到榮（栄）怎麼去？",
        a: "官方標示約 40 分鐘：搭名鐵到金山或名古屋，再轉地下鐵。",
        qEn: "How do I get from Chubu Centrair Airport to Sakae?",
        aEn: "About 40 minutes per the site: take Meitetsu to Kanayama or Nagoya and change to the subway.",
        source: { label: "名古屋市觀光", url: "https://www.nagoya-info.jp/access/centrair/" },
      },
    ],
    official: [
      { label: "名古屋市觀光：中部國際機場交通", url: "https://www.nagoya-info.jp/access/centrair/" },
      { label: "名古屋鐵道", url: "https://www.meitetsu.co.jp/" },
    ],
  },
  {
    slug: "cts",
    code: "CTS",
    name: { zh: "新千歲機場", en: "New Chitose Airport" },
    city: { zh: "札幌", en: "Sapporo" },
    title: { zh: "新千歲機場到札幌要多久？JR 快速 Airport 時間、票價", en: "New Chitose Airport to Sapporo: JR Rapid Airport times and fares" },
    answer: {
      zh: "新千歲機場到札幌搭 JR 快速「Airport」最快約 36～37 分鐘，白天每小時 6 班（約每 10 分鐘一班），車站直結機場地下。夜晚最後還有 23:21 發的特別快速。",
      en: "From New Chitose Airport the JR Rapid \"Airport\" takes about 36 to 37 minutes to Sapporo at best, with six trains an hour in the daytime (about one every 10 minutes). The station is directly under the terminal, and there is a late special rapid at 23:21.",
    },
    modes: [
      {
        id: "jr-rapid",
        kind: "rail",
        name: { zh: "JR 特別快速／快速「Airport」", en: "JR Special Rapid / Rapid \"Airport\"" },
        to: { zh: "札幌站", en: "Sapporo Station" },
        min: 36,
        max: 43,
        fare: { min: 1150, max: 1230, extra: { zh: "JR 北海道官網兩處寫法不同", en: "JR Hokkaido's pages show both" } },
        freq: { zh: "白天（9～16 點）每小時 6 班", en: "Six trains an hour, 9:00 to 16:00" },
        how: {
          zh: "特別快速最快約 36 分鐘、快速約 37 分鐘、區間快速約 43 分鐘（日間）。新千歲機場站直結航廈地下，不會淋雨；到小樽也可以直達。想一定有座位可選 4 號車廂的 u-Seat（另加 1,000 日圓）。",
          en: "Special Rapid about 36 minutes, Rapid about 37, Section Rapid about 43 (daytime). The airport station is directly under the terminal, so you stay dry, and some trains run through to Otaru. Car 4 is the u-Seat reserved car, with an extra fee of 1,000 yen.",
        },
        src: { label: "JR 北海道：快速 Airport", url: "https://www.jrhokkaido.co.jp/airport/" },
      },
      {
        id: "late",
        kind: "rail",
        name: { zh: "深夜班次", en: "Late-night train" },
        to: { zh: "札幌方向（手稻行）", en: "Toward Sapporo (bound for Teine)" },
        min: 36,
        how: {
          zh: "新千歲機場 23:21 發的特別快速：官方說明不管飛機有沒有延誤都按時發車，所以晚到的飛機要趕得上才行。",
          en: "A special rapid leaves New Chitose at 23:21. JR says it departs on time regardless of flight delays, so a late flight may miss it.",
        },
        src: { label: "JR 北海道：快速 Airport", url: "https://www.jrhokkaido.co.jp/airport/" },
      },
    ],
    tips: [
      { zh: "札幌市區（大通、薄野）從札幌站再走或搭地下鐵幾分鐘。", en: "Odori and Susukino are a short walk or subway ride from Sapporo Station." },
      { zh: "冬季下雪天可能誤點，行程要留餘裕。", en: "Snow can delay trains in winter, so leave some margin." },
    ],
    faq: [
      {
        q: "新千歲機場到札幌要多久？",
        a: "搭 JR 快速「Airport」最快約 36～37 分鐘（日間），白天每小時 6 班。",
        qEn: "How long is New Chitose Airport to Sapporo?",
        aEn: "The JR Rapid \"Airport\" takes about 36 to 37 minutes at best in the daytime, with six trains an hour.",
        source: { label: "JR 北海道", url: "https://www.jrhokkaido.co.jp/airport/" },
      },
      {
        q: "新千歲機場到札幌的 JR 票價？",
        a: "約 1,150～1,230 日圓。JR 北海道官網兩處寫法不同，搭乘前以車站公告為準；u-Seat 另加 1,000 日圓。",
        qEn: "How much is the JR from New Chitose Airport to Sapporo?",
        aEn: "About 1,150 to 1,230 yen. JR Hokkaido's pages show both figures, so check at the station. The u-Seat adds 1,000 yen.",
        source: { label: "JR 北海道", url: "https://www.jrhokkaido.co.jp/airport/" },
      },
      {
        q: "新千歲機場晚上還有電車去札幌嗎？",
        a: "有。官方說明新千歲機場 23:21 發的特別快速（手稻行），不管班機有沒有延誤都按時發車。",
        qEn: "Is there a late train from New Chitose Airport to Sapporo?",
        aEn: "Yes. JR says a special rapid leaves at 23:21 and runs on schedule whether or not flights are delayed.",
        source: { label: "JR 北海道", url: "https://www.jrhokkaido.co.jp/airport/" },
      },
    ],
    official: [{ label: "JR 北海道：快速 Airport", url: "https://www.jrhokkaido.co.jp/airport/" }],
  },
  {
    slug: "oka",
    code: "OKA",
    name: { zh: "那霸機場", en: "Naha Airport" },
    city: { zh: "那霸市區・國際通", en: "Naha city / Kokusai-dori" },
    title: { zh: "那霸機場到國際通、市區怎麼去？Yui Rail 單軌電車時間", en: "Naha Airport to Kokusai-dori and the city: Yui Rail monorail" },
    answer: {
      zh: "那霸機場到市區搭沖繩都市單軌電車（Yui Rail）：到縣廳前約 10～12 分鐘，國際通方向的美榮橋、牧志站再往後兩三站，用 IC 卡或一日券都方便。",
      en: "To reach central Naha ride the Okinawa Urban Monorail (Yui Rail): about 10 to 12 minutes to Kencho-mae, and the stops for Kokusai-dori, Mie-bashi and Makishi, are two or three stops further.",
    },
    modes: [
      {
        id: "yui",
        kind: "monorail",
        name: { zh: "沖繩都市單軌電車（Yui Rail）", en: "Okinawa Urban Monorail (Yui Rail)" },
        to: { zh: "縣廳前站（Palette Kumoji、國際通西端）", en: "Kencho-mae Station (Palette Kumoji, west end of Kokusai-dori)" },
        min: 10,
        max: 12,
        fare: { min: 270 },
        freq: { zh: "白天約每 10 分鐘一班", en: "About every 10 minutes in the daytime" },
        how: {
          zh: "那霸機場站在國內線航廈二樓。縣廳前走幾分鐘就是國際通。可用 Suica 等全國交通 IC 卡與沖繩的 OKICA；票價與一日券請查 Yui Rail 官網。",
          en: "Naha Airport Station is on the second floor of the domestic terminal, and Kokusai-dori is a few minutes' walk from Kencho-mae. Suica and other national IC cards and Okinawa's OKICA work. Check Yui Rail for fares and day passes.",
        },
        src: { label: "沖繩都市單軌電車", url: "https://www.yui-rail.co.jp/" },
      },
      {
        id: "makishi",
        kind: "monorail",
        name: { zh: "Yui Rail（往牧志、美榮橋）", en: "Yui Rail (to Makishi, Mie-bashi)" },
        to: { zh: "牧志站（國際通中段、市場）", en: "Makishi Station (middle of Kokusai-dori, the market)" },
        min: 15,
        how: {
          zh: "再往前搭 2～3 站，離國際通中段與第一牧志公設市場最近。時間約 15 分鐘上下，以官方時刻表為準。",
          en: "Two or three stops further and the closest to the middle of Kokusai-dori and the public market. About 15 minutes; follow the official timetable.",
        },
        src: { label: "沖繩都市單軌電車", url: "https://www.yui-rail.co.jp/" },
      },
    ],
    tips: [
      { zh: "那霸機場只有單軌電車，沒有 JR 與地下鐵；要去本島北部（美麗海水族館）通常租車或搭巴士。", en: "Naha has the monorail only, with no JR or subway. To reach the north of the island, such as the Churaumi Aquarium, most people rent a car or take a bus." },
    ],
    faq: [
      {
        q: "那霸機場到國際通要多久？",
        a: "搭 Yui Rail 到縣廳前約 10～12 分鐘，再走幾分鐘到國際通；到牧志站約 15 分鐘。",
        qEn: "How long is Naha Airport to Kokusai-dori?",
        aEn: "About 10 to 12 minutes on the Yui Rail monorail to Kencho-mae, then a few minutes' walk. Makishi is about 15 minutes.",
        source: { label: "沖繩都市單軌電車", url: "https://www.yui-rail.co.jp/" },
      },
      {
        q: "那霸機場到市區的單軌電車票價？",
        a: "到縣廳前約 270 日圓（乘換案內查詢結果）。票價可能調整，Yui Rail 官網有運賃表與一日券。",
        qEn: "How much is the monorail from Naha Airport to the city?",
        aEn: "About 270 yen to Kencho-mae per a transit search. Fares can change; Yui Rail's site has the fare table and day passes.",
        source: { label: "沖繩都市單軌電車", url: "https://www.yui-rail.co.jp/" },
      },
      {
        q: "那霸機場可以用 Suica 搭單軌電車嗎？",
        a: "可以。Yui Rail 接受 OKICA 以及 Suica 等全國交通 IC 卡。",
        qEn: "Can I use Suica on the Naha monorail?",
        aEn: "Yes. Yui Rail accepts OKICA and national transit IC cards such as Suica.",
        source: { label: "沖繩都市單軌電車", url: "https://www.yui-rail.co.jp/" },
      },
    ],
    official: [{ label: "沖繩都市單軌電車（Yui Rail）", url: "https://www.yui-rail.co.jp/" }],
  },
];

export const AIRPORT_SLUGS = AIRPORTS.map((a) => a.slug);

export function airportBySlug(slug: string): CityAirport | undefined {
  return AIRPORTS.find((a) => a.slug === slug);
}

/** 「約 5 分」「約 28～35 分」 */
export function minutesText(m: { min: number; max?: number }, en: boolean): string {
  const range = m.max && m.max !== m.min ? `${m.min}～${m.max}` : `${m.min}`;
  return en ? `About ${range.replace("～", "–")} min` : `約 ${range} 分`;
}

/** 「約 260～270 日圓」；沒有查到數字回 null */
export function fareText(m: Mode, en: boolean): string | null {
  if (!m.fare) return null;
  const { min, max } = m.fare;
  if (min === 0 && !max) return en ? "Free" : "免費";
  const nf = new Intl.NumberFormat("en-US");
  const range = max && max !== min ? `${nf.format(min)}–${nf.format(max)}` : nf.format(min);
  return en ? `About ¥${range}` : `約 ${range.replace("–", "～")} 日圓`;
}

export interface IntlRow {
  id: string;
  to: Bi;
  /** 接駁之後搭的那一段：地鐵就叫「地鐵」，其他用該卡的名稱（去掉括號） */
  ride: Bi;
  shuttleMin: number;
  shuttleMax: number;
  rideMin: number;
  rideMax: number;
  /** 合計最短（＝舊的 total）與最長；沒有範圍時兩個相等 */
  total: number;
  totalMax: number;
}

/** 國際線（或關西 T2）落地的全程合計（接駁＋搭乘，不含等車）；沒有 intl 的機場回空陣列 */
export function intlTotals(a: CityAirport): IntlRow[] {
  if (!a.intl) return [];
  const shuttle = a.modes.find((m) => m.id === a.intl!.shuttleId);
  if (!shuttle) return [];
  return a.intl.viaIds.flatMap((id) => {
    const m = a.modes.find((x) => x.id === id);
    if (!m) return [];
    const sMax = shuttle.max ?? shuttle.min;
    const rMax = m.max ?? m.min;
    const strip = (b: Bi): Bi => ({ zh: b.zh.replace(/（.*）$/, ""), en: b.en.replace(/ \(.*\)$/, "") });
    return [
      {
        id,
        to: strip(m.to),
        ride: m.kind === "subway" ? { zh: "地鐵", en: "subway" } : strip(m.name),
        shuttleMin: shuttle.min,
        shuttleMax: sMax,
        rideMin: m.min,
        rideMax: rMax,
        total: shuttle.min + m.min,
        totalMax: sMax + rMax,
      },
    ];
  });
}
