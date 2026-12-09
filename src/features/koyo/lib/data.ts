import raw from "@/features/koyo/data/data.json";
import type { Route } from "next";
import type { FaqSource } from "@/shared/registry/faq-sources";

// 日本櫻花・紅葉平年日（2026-12-09）。紅葉頁 /tools/koyo 用楓葉、銀杏；櫻花部分給現有的 /tools/sakura 補「你去的日期約幾分開」（SakuraDateCheck）。
// 資料 data.json 是 scripts/gen-sakura-koyo.py 從日本氣象廳「生物季節観測」官方頁抓一次存下來的，網站執行時不連氣象廳。
// 平年＝1991～2020 年平均。58 個氣象廳觀測站，只放官方頁有數字的項目，缺的不補（例：稚内沒有銀杏、楓葉觀測）。
// 沒有 server-only：頁面、client 元件、測試都讀。

export type MD = [number, number];
export type Phenomenon = "sakura" | "ichou" | "kaede";

export interface Station {
  /** 氣象廳的觀測站名（日文漢字） */
  name: string;
  /** 網址參數用的英文 id */
  id: string;
  zh: string;
  region: string;
  regionZh: string;
  /** 櫻花：開花日、滿開日；species＝氣象廳觀測的品種 */
  sakura?: { bloom: MD; full: MD; species: string };
  /** 銀杏：黃葉日（標本木葉色大部分變黃、幾乎看不到綠色的第一天）、落葉日（約 8 成葉子落下的第一天） */
  ichou?: { color?: MD; fall?: MD };
  /** 楓葉（いろはかえで，北海道部分地點是代替品種）：紅葉日、落葉日 */
  kaede?: { color?: MD; fall?: MD; alt?: string };
}

/** 氣象廳頁面裡的地區名 → 中文（順序＝選單分組順序，由南到北） */
export const REGIONS: { ja: string; zh: string }[] = [
  { ja: "沖縄県", zh: "沖繩" },
  { ja: "九州地方・山口県", zh: "九州・山口" },
  { ja: "四国地方", zh: "四國" },
  { ja: "中国地方", zh: "中國地方" },
  { ja: "近畿地方", zh: "近畿" },
  { ja: "東海地方", zh: "東海" },
  { ja: "関東甲信地方", zh: "關東・甲信" },
  { ja: "北陸地方", zh: "北陸" },
  { ja: "東北地方", zh: "東北" },
  { ja: "北海道地方", zh: "北海道" },
];

/** 氣象廳站名 → [網址 id, 中文名]。站名都是氣象廳頁面上的寫法；名瀬是奄美大島 */
const NAMES: Record<string, [string, string]> = {
  石垣島: ["ishigaki", "石垣島"], 宮古島: ["miyako", "宮古島"], 那覇: ["naha", "那霸"], 南大東島: ["minamidaito", "南大東島"],
  福岡: ["fukuoka", "福岡"], 下関: ["shimonoseki", "下關"], 大分: ["oita", "大分"], 長崎: ["nagasaki", "長崎"], 佐賀: ["saga", "佐賀"], 熊本: ["kumamoto", "熊本"],
  宮崎: ["miyazaki", "宮崎"], 鹿児島: ["kagoshima", "鹿兒島"], 名瀬: ["naze", "奄美（名瀬）"],
  高松: ["takamatsu", "高松"], 徳島: ["tokushima", "德島"], 松山: ["matsuyama", "松山"], 高知: ["kochi", "高知"],
  広島: ["hiroshima", "廣島"], 岡山: ["okayama", "岡山"], 松江: ["matsue", "松江"], 鳥取: ["tottori", "鳥取"],
  大阪: ["osaka", "大阪"], 彦根: ["hikone", "彥根"], 京都: ["kyoto", "京都"], 神戸: ["kobe", "神戶"], 奈良: ["nara", "奈良"], 和歌山: ["wakayama", "和歌山"],
  名古屋: ["nagoya", "名古屋"], 静岡: ["shizuoka", "靜岡"], 岐阜: ["gifu", "岐阜"], 津: ["tsu", "津（三重）"],
  東京: ["tokyo", "東京"], 水戸: ["mito", "水戶"], 宇都宮: ["utsunomiya", "宇都宮"], 前橋: ["maebashi", "前橋"], 熊谷: ["kumagaya", "熊谷"], 銚子: ["choshi", "銚子"],
  横浜: ["yokohama", "橫濱"], 長野: ["nagano", "長野"], 甲府: ["kofu", "甲府"],
  新潟: ["niigata", "新潟"], 富山: ["toyama", "富山"], 金沢: ["kanazawa", "金澤"], 福井: ["fukui", "福井"],
  仙台: ["sendai", "仙台"], 青森: ["aomori", "青森"], 秋田: ["akita", "秋田"], 盛岡: ["morioka", "盛岡"], 山形: ["yamagata", "山形"], 福島: ["fukushima", "福島"],
  札幌: ["sapporo", "札幌"], 稚内: ["wakkanai", "稚內"], 旭川: ["asahikawa", "旭川"], 網走: ["abashiri", "網走"], 帯広: ["obihiro", "帶廣"], 釧路: ["kushiro", "釧路"],
  室蘭: ["muroran", "室蘭"], 函館: ["hakodate", "函館"],
};

/** 站名 → 本站有天氣頁的城市（接著看「那裡的天氣與穿搭」）；slug 對應 /tools/<slug> */
const WEATHER_SLUG: Record<string, string> = {
  福岡: "fukuoka-weather", 大阪: "osaka-weather", 東京: "tokyo-weather", 札幌: "sapporo-weather", 那覇: "okinawa-weather", 京都: "kyoto-weather",
  名古屋: "nagoya-weather", 広島: "hiroshima-weather", 仙台: "sendai-weather", 熊本: "kumamoto-weather", 鹿児島: "kagoshima-weather", 函館: "hakodate-weather", 金沢: "kanazawa-weather",
};
export const weatherHref = (s: Station): Route | null => {
  const slug: string | undefined = WEATHER_SLUG[s.name];
  if (!slug) return null;
  const href: string = "/tools/" + slug;
  return href as Route;
};

/** 第一排常用的 12 個城市（觀光常去、台灣有直飛或熱門），其餘用下拉選 */
export const POPULAR = ["tokyo", "kyoto", "osaka", "nara", "fukuoka", "hiroshima", "kanazawa", "nagoya", "nagano", "sendai", "sapporo", "hakodate"] as const;

const md = (v: number[] | undefined): MD | undefined => (v ? [v[0], v[1]] : undefined);

interface RawStation {
  name: string;
  region: string | null;
  sakura?: { bloom: number[]; full: number[]; species: string };
  ichoYellow?: { d: number[] };
  ichoFall?: { d: number[] };
  kaedeRed?: { d: number[]; alt?: string };
  kaedeFall?: { d: number[]; alt?: string };
}

export const STATIONS: Station[] = (raw.stations as unknown as RawStation[]).map((r) => {
  const meta = NAMES[r.name];
  const region = r.region ?? "";
  const s: Station = {
    name: r.name,
    id: meta?.[0] ?? r.name,
    zh: meta?.[1] ?? r.name,
    region,
    regionZh: REGIONS.find((x) => x.ja === region)?.zh ?? region,
  };
  if (r.sakura) s.sakura = { bloom: md(r.sakura.bloom)!, full: md(r.sakura.full)!, species: r.sakura.species };
  if (r.ichoYellow || r.ichoFall) s.ichou = { color: md(r.ichoYellow?.d), fall: md(r.ichoFall?.d) };
  if (r.kaedeRed || r.kaedeFall) s.kaede = { color: md(r.kaedeRed?.d), fall: md(r.kaedeFall?.d), alt: r.kaedeRed?.alt ?? r.kaedeFall?.alt };
  return s;
});

/** 氣象廳有楓葉紅葉日或銀杏黃葉日的站（/tools/koyo 只列這些；沒有的不補） */
export const hasAutumn = (s: Station) => !!(s.kaede?.color || s.ichou?.color);
export const AUTUMN_STATIONS: Station[] = STATIONS.filter(hasAutumn);

/** /tools/sakura 列表那 13 城對應的氣象廳站（開花平年由早到晚），給 SakuraDateCheck 的下拉 */
const SAKURA_PAGE = ["那覇", "福岡", "東京", "名古屋", "広島", "京都", "大阪", "仙台", "熊本", "鹿児島", "函館", "金沢", "札幌"];
export const sakuraStations = (): Station[] =>
  SAKURA_PAGE.map((n) => STATIONS.find((s) => s.name === n)!).toSorted((a, b) => a.sakura!.bloom[0] * 100 + a.sakura!.bloom[1] - (b.sakura!.bloom[0] * 100 + b.sakura!.bloom[1]));

export const stationById = (id: string | null | undefined) => STATIONS.find((s) => s.id === id);

export const FETCHED: string = raw.fetched;
export const KOYO_YEARS: number[] = raw.koyoYears;
export const SOURCES = raw.sources as Record<"bloom" | "full" | "ichoYellow" | "ichoFall" | "kaedeRed" | "kaedeFall", { title: string; url: string }>;
/** 觀測定義的出處：氣象廳「生物季節観測指針」 */
export const SHISHIN = { title: "生物季節観測指針", url: "https://www.data.jma.go.jp/sakura/data/shishin.pdf" };
export const JMA_INDEX = "https://www.data.jma.go.jp/sakura/data/index.html";

/** 今年（明年）的預測不自己做，只放官方／權威機構的連結（氣象廳本身不發布開花與紅葉預測） */
export const FORECAST_LINKS = [
  { kind: "sakura", zh: "tenki.jp 櫻花開花預測", url: "https://tenki.jp/sakura/expectation/" },
  { kind: "sakura", zh: "Weathernews 櫻花前線", url: "https://weathernews.jp/sakura/" },
  { kind: "koyo", zh: "tenki.jp 紅葉見頃", url: "https://tenki.jp/kouyou/" },
  { kind: "koyo", zh: "Weathernews 紅葉情報", url: "https://weathernews.jp/koyo/" },
] as const;

export const FAQ_SOURCES: Record<string, FaqSource> = {
  kaika: { label: "気象庁：さくらの開花（平年日）", url: SOURCES.bloom.url },
  mankai: { label: "気象庁：さくらの満開（平年日）", url: SOURCES.full.url },
  kaede: { label: "気象庁：かえでの紅葉日（平年差）", url: SOURCES.kaedeRed.url },
  ichou: { label: "気象庁：いちょうの黄葉日（平年差）", url: SOURCES.ichoYellow.url },
  shishin: { label: "気象庁：生物季節観測指針", url: SHISHIN.url },
  faq: { label: "気象庁：生物季節観測の情報についてよくお寄せ頂くご質問集", url: "https://www.data.jma.go.jp/sakura/data/faq.html" },
};
