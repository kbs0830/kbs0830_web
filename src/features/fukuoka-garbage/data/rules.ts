// 福岡市家庭垃圾「分類總覽＋收集規則」（純靜態資料，頁面不呼叫外部 API）。
// 資料來源與查證日：2026-12-12 在福岡市官網讀到的頁面文字，用自己的話改寫（官方沒有開放資料授權，不複製 PDF 或品項表；
// 沒有做品項查詢：官方的品項明細只在 PDF，沒有可再利用的授權，查品項請用官方 PDF 與 AI「ごみしるべ」）。
// 袋子顏色官網頁面沒寫，所以不寫。
// ⚠️ 現行規則只到 2027-01-31；2027-02-01 起新增「プラスチック」分別。到期後 rules.test.ts 會失敗，提醒改成新制再更新這份。
export const CHECKED = "2026-12-12";
/** 現行 4 分別規則適用到這一天（含）。官方：令和9年1月末までの旧区分 */
export const RULES_EFFECTIVE_UNTIL = "2027-01-31";
/** 新增「プラスチック」分別的開始日（官方：令和9年2月1日から） */
export const NEW_RULES_FROM = "2027-02-01";

export interface Source {
  label: string;
  url: string;
}

export const SRC = {
  top: { label: "福岡市：家庭ごみの出し方（2026-11-17 更新）", url: "https://www.city.fukuoka.lg.jp/kankyo/jigyokeigomi/life/katei-bunbetsu/kateigomi-dasikata.html" },
  burn: { label: "福岡市：燃えるごみ（2026-06-17 更新）", url: "https://www.city.fukuoka.lg.jp/kankyo/jigyokeigomi/life/katei-bunbetsu/moerugomi.html" },
  nonBurn: { label: "福岡市：燃えないごみ（2026-06-17 更新）", url: "https://www.city.fukuoka.lg.jp/kankyo/jigyokeigomi/life/katei-bunbetsu/moenaigomi.html" },
  bottle: { label: "福岡市：空きびん・ペットボトル（2026-06-17 更新）", url: "https://www.city.fukuoka.lg.jp/kankyo/jigyokeigomi/life/katei-bunbetsu/akibin-petbottle.html" },
  bulky: { label: "福岡市：粗大ごみ（2026-11-17 更新）", url: "https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/katei-bunbetsu/sodaigomi.html" },
  download: { label: "福岡市：ごみに関するパンフレット・ちらしのダウンロード", url: "https://www.city.fukuoka.lg.jp/kankyo/jigyokeigomi/life/katei-bunbetsu/gomi-download.html" },
  ai: { label: "福岡市：AIごみ分別サービス「ごみしるべ」", url: "https://www.city.fukuoka.lg.jp/kankyo/jigyokeigomi/life/katei-bunbetsu/aigomi_pp.html" },
  plastic: { label: "福岡市：プラスチック分別が始まります（2026-02-25 更新）", url: "https://www.city.fukuoka.lg.jp/kankyo/keikaku/hp/pura_bunnbetsu_kaishi.html" },
} as const satisfies Record<string, Source>;

/** 各區「ごみの持ち出し日」官方頁（依町名列出每類的曜日；2026-12-12 逐一 curl 回 200）。本站不複製表格，只給連結。 */
export const WARD_DAYS = [
  { zh: "東區", ja: "東区", url: "https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/005higashi.html" },
  { zh: "博多區", ja: "博多区", url: "https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/007hakata.html" },
  { zh: "中央區", ja: "中央区", url: "https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/004chuo.html" },
  { zh: "南區", ja: "南区", url: "https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/006minami.html" },
  { zh: "城南區", ja: "城南区", url: "https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/jonan.html" },
  { zh: "早良區", ja: "早良区", url: "https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/003sawara.html" },
  { zh: "西區", ja: "西区", url: "https://www.city.fukuoka.lg.jp/kankyo/kateigomi/life/002nishi.html" },
] as const;

export interface Category {
  id: "burn" | "nonburn" | "bottle" | "bulky";
  zh: string;
  ja: string;
  /** 一句話 */
  line: string;
  freq: string;
  time: string;
  bag: string;
  notes: string[];
  src: Source;
}

export const SUNSET_TO_MIDNIGHT = "收集日當天，日落後（天黑後）到 24 時前拿出去";

export const CATEGORIES: Category[] = [
  {
    id: "burn",
    zh: "可燃垃圾",
    ja: "燃えるごみ",
    line: "日常最主要的一類，裝進「燃えるごみ用」指定袋、袋口綁緊。",
    freq: "每週 2 次",
    time: SUNSET_TO_MIDNIGHT,
    bag: "大 45L 45 日圓、中 30L 30 日圓、小 15L 15 日圓（另有特小 10L）；一次最多 10 袋大袋",
    notes: [
      "廚餘瀝乾水分；炸油用紙或布吸掉、或凝固後再丟，液體不收。",
      "有 PET 標誌的寶特瓶不是可燃，要放「空きびん・ペットボトル」。",
      "報紙、紙箱、雜紙官方建議走社區回收、集紙站或回收箱，不列在可燃垃圾。",
      "放不進指定袋的東西改走粗大ごみ。",
    ],
    src: SRC.burn,
  },
  {
    id: "nonburn",
    zh: "不可燃垃圾",
    ja: "燃えないごみ",
    line: "罐類、陶瓷、金屬、玻璃、小家電、電池、噴霧罐等，要用「燃えないごみ用」指定袋。",
    freq: "每月 1 次",
    time: SUNSET_TO_MIDNIGHT,
    bag: "大 45L 45 日圓、中 30L 30 日圓、小 15L 15 日圓（沒有特小）",
    notes: [
      "冷氣、電視、冰箱冷凍庫、洗衣機、乾衣機、電腦不能這樣丟。",
      "乾電池與鈕扣型 CR／BR 電池要先貼住兩端；SR／LR／PR 鈕扣電池與充電式電池不收。",
      "噴霧罐用完、不要戳洞；破玻璃用厚紙包好寫「危険」。",
      "官方提醒收集日可能比 24 時早，但民眾拿出去的時間不變。",
    ],
    src: SRC.nonBurn,
  },
  {
    id: "bottle",
    zh: "空瓶與寶特瓶",
    ja: "空きびん・ペットボトル",
    line: "飲料、酒、調味料等的玻璃瓶和 PET 寶特瓶，兩種裝在同一個「空きびん・ペットボトル用」袋，避免破瓶。",
    freq: "每月 1 次",
    time: SUNSET_TO_MIDNIGHT,
    bag: "大 45L 22 日圓、中 30L 15 日圓（只有這兩種）；一次最多 10 袋大袋",
    notes: [
      "先拆瓶蓋與標籤（蓋子與標籤丟可燃，金屬蓋丟不可燃），簡單沖一下，寶特瓶壓扁。",
      "破瓶、耐熱玻璃、乳白色玻璃、水晶玻璃，以及盤子、花瓶這類非瓶子的玻璃，改走不可燃。",
      "洗劑瓶、醬料瓶這類不是 PET 的塑膠容器走可燃。",
    ],
    src: SRC.bottle,
  },
  {
    id: "bulky",
    zh: "大型垃圾",
    ja: "粗大ごみ",
    line: "放不進指定袋的家具、家電等，要先預約、付費貼券才會收。",
    freq: "沒有固定日期，事先申請",
    time: "收集日早上 8:30 前放到指定地點",
    bag: "不用指定袋，貼粗大ごみ處理券（300／500／1,000 日圓）",
    notes: [
      "冷氣、電視、冰箱冷凍庫、洗衣機、乾衣機、電腦（含螢幕）不收。",
      "沒貼券（或線上付款沒完成）的不會收。",
    ],
    src: SRC.bulky,
  },
];

export interface Step {
  title: string;
  body: string;
}

/** 粗大ごみ要事先申請的步驟（官網文字改寫，2026-12-12 查證） */
export const BULKY_STEPS: Step[] = [
  { title: "申請", body: "打電話 092-731-1153（週一至週六 9:00～17:00，12/29～1/3 休），或用市府網頁、LINE 申請（兩者 24 小時）。不在收集品項清單上的東西只能打電話。" },
  { title: "等收集日", body: "最快約一週後；各地區有固定收集日，每週 2 次。" },
  { title: "付款", body: "拿到受付號碼後，到便利商店買處理券（300／500／1,000 日圓，不能退）。LINE 申請的人也可以線上用信用卡或 PayPay 付。" },
  { title: "貼券、放出去", body: "券上寫受付號碼（或姓名）貼在物品上；線上付款的人把受付號碼、收集日、金額印在 A4 左右的紙上貼牢。收集日早上 8:30 前放到指定地點。" },
];
