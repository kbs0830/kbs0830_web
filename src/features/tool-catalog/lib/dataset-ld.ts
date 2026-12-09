import { PERSON_ID, SITE_URL } from "@/shared/site/site";
import type { Locale } from "@/shared/i18n/config";
import meta from "../../../../public/election/meta.json";
import accidents from "../../../../public/accidents/kaohsiung.json";
import air from "@/features/air-travel-stats/data/aviation-stats.json";
import { toolPath } from "@/shared/registry/tool-en";
import water from "@/features/water-hardness/data/hardness.json";
import { DATA_FILE, DATA_UPDATED, SOURCE as BUS_SOURCE } from "@/features/intercity-bus/lib/intercity-bus";

// 開放資料頁的 Dataset 結構化資料（2026-12-02，流量待辦）：讓 Google 資料集搜尋（datasetsearch.research.google.com）收得到。
// 欄位照 Google 的 Dataset 規格：name、description 必填；license、creator、temporalCoverage、spatialCoverage、distribution、isBasedOn 照實填。
// 原則：只寫頁面上本來就有寫的事實——授權是政府資料開放授權條款第 1 版、來源機關跟資料集網址都是頁面「資料來源」那段寫的；
// 整理者（PINGWEI LI）＝這個網站，不寫人名以外的個資。distribution 只放網站真的有公開下載的檔案（public/ 底下的 JSON）。
// 沒有英文頁的資料集（選舉地圖）只輸出中文版。

const GOV_LICENSE = "https://data.gov.tw/license";
const org = (name: string, url?: string) => ({ "@type": "Organization", name, ...(url && { url }) });
const SITE_PUBLISHER = { "@type": "Person", "@id": PERSON_ID, name: "PINGWEI LI", url: SITE_URL };

type DatasetKey = "kaohsiung-accidents" | "air-travel-stats" | "election-map" | "water-hardness" | "intercity-bus" | "tra-timetable";

const file = (path: string, name: string) => ({
  "@type": "DataDownload",
  encodingFormat: "application/json",
  name,
  contentUrl: `${SITE_URL}${path}`,
});

const yearRange = (a: string | number, b: string | number) => `${a}-01-01/${b}-12-31`;

/** period 例 "2026-10" → 該月最後一天 */
const endOfMonth = (ym: string) => {
  const [y, m] = ym.split("-").map(Number);
  return `${ym}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, "0")}`;
};

export function datasetLd(key: DatasetKey, locale: Locale = "zh-Hant") {
  const en = locale === "en";
  const path = toolPath(locale, `/tools/${key}`);
  const base = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    url: `${SITE_URL}${path}`,
    inLanguage: en ? "en" : "zh-Hant",
    isAccessibleForFree: true,
    // 整理者＝這個網站；原始機關放 creator，整理後的版本由 publisher 發布
    publisher: SITE_PUBLISHER,
  };

  if (key === "kaohsiung-accidents") {
    const years = accidents.years as number[];
    const first = years[0];
    const last = years.at(-1)!;
    return {
      ...base,
      name: en ? `Kaohsiung traffic accidents ${first}–${last}: A1/A2 hotspots, hours and causes` : `高雄交通事故統計 ${first}–${last}：A1・A2 熱點、時段、肇因`,
      description: en
        ? `Fatal (A1) and injury (A2) road crashes in Kaohsiung City, ${first}–${last}, merged from the National Police Agency's person-level open data into crashes and summarized by district, hotspot, hour, weekday, police-assessed cause and vehicle type. Crashes with wrong coordinates are excluded. Statistics only; there are no traffic volumes.`
        : `高雄市 ${first}–${last} 年的死亡（A1）與受傷（A2）道路交通事故，由警政署逐人開放資料合併成事故，再依行政區、熱點、時段、星期、警方初判肇因、車種彙整；已排除座標填錯的事故。只有統計，沒有車流量。`,
      keywords: en ? ["traffic accidents", "Kaohsiung", "A1", "A2", "road safety", "open data"] : ["交通事故", "高雄", "A1", "A2", "道路安全", "開放資料"],
      license: GOV_LICENSE,
      creator: org(en ? "National Police Agency, Ministry of the Interior" : "內政部警政署", "https://www.npa.gov.tw/"),
      temporalCoverage: yearRange(first, last),
      spatialCoverage: { "@type": "Place", name: en ? "Kaohsiung City, Taiwan" : "高雄市，臺灣" },
      measurementTechnique: en ? "Case-level police records merged into crashes, then counted" : "警政署逐案紀錄合併成事故後計數",
      isBasedOn: `https://data.gov.tw/dataset/177136`,
      distribution: [file("/accidents/kaohsiung.json", en ? "Kaohsiung accident summary (JSON)" : "高雄事故彙整檔（JSON）")],
    };
  }

  if (key === "air-travel-stats") {
    return {
      ...base,
      name: en ? "Taiwan–Japan air travel statistics: Taiwan airport passengers and Taiwanese visitors to Japan" : "台日航空旅客統計：台灣機場旅客與訪日台灣旅客",
      description: en
        ? `International passengers at Taiwan's airports (annual since 2016, monthly) from the Civil Aeronautics Administration, side by side with monthly Taiwanese visitors to Japan since 2003 from the Japan National Tourism Organization (JNTO), indexed to 2019 to show the post-pandemic recovery.`
        : `民航局各機場營運量（2016 年起逐年、逐月的國際線旅客）與日本政府観光局（JNTO）2003 年起每月的訪日台灣旅客並排，換算成以 2019 年為 100 的指數，看疫情後的復甦。`,
      keywords: en ? ["air travel", "Taiwan", "Japan", "JNTO", "airport passengers", "open data"] : ["航空旅客", "台灣", "日本", "JNTO", "機場營運量", "開放資料"],
      license: GOV_LICENSE,
      creator: [
        org(en ? "Civil Aeronautics Administration, Ministry of Transportation and Communications (Taiwan)" : "交通部民用航空局", "https://www.caa.gov.tw/"),
        org(en ? "Japan National Tourism Organization (JNTO)" : "日本政府観光局（JNTO）", "https://www.jnto.go.jp/"),
      ],
      temporalCoverage: `2003-01-01/${endOfMonth(air.jnto.through)}`,
      spatialCoverage: [{ "@type": "Place", name: en ? "Taiwan" : "臺灣" }, { "@type": "Place", name: en ? "Japan" : "日本" }],
      isBasedOn: ["https://data.gov.tw/dataset/33238", "https://www.jnto.go.jp/statistics/data/visitors-statistics/"],
      dateModified: air.updated,
      // 整理後的檔案沒有公開下載（資料在 src/，build 時讀進頁面），所以不放 distribution
    };
  }

  if (key === "water-hardness") {
    const nTown = Object.values(water.towns).reduce((a, c) => a + Object.keys(c).length, 0);
    return {
      ...base,
      name: en ? "Taiwan tap-water total hardness by township (Taiwan Water Corporation)" : "台灣自來水總硬度：鄉鎮市區層級（台灣自來水公司）",
      description: en
        ? `Total hardness (mg/L as calcium carbonate) of tap water for ${nTown} townships in 19 Taiwanese counties and cities, from Taiwan Water Corporation's open data, matched to township boundaries and classed soft / moderately hard / hard / very hard on the USGS scale, plus the treated-water values of Taipei Water Department's three plants. Townships without published values (Taipei districts, Kinmen, Lienchiang and a few others) are left empty, not interpolated. The source has no sampling date.`
        : `台灣自來水公司開放資料「用戶水質資訊公開」：19 個縣市 ${nTown} 個鄉鎮市區的自來水總硬度（毫克／公升，以碳酸鈣計），對到鄉鎮底圖並依 USGS 通用分級分成軟水、中等硬度、硬水、很硬；另附臺北自來水事業處 3 座淨水場的清水數值。沒有公布數值的地方（台北市各區、金門、連江與少數鄉鎮）留空，不內插。來源資料沒有附採樣日期。`,
      keywords: en ? ["water hardness", "tap water", "total hardness", "Taiwan", "Taiwan Water", "open data"] : ["水質硬度", "自來水", "總硬度", "台灣自來水公司", "軟水", "開放資料"],
      license: GOV_LICENSE,
      creator: [org(en ? "Taiwan Water Corporation" : "台灣自來水股份有限公司", "https://www.water.gov.tw/"), org(en ? "Taipei Water Department" : "臺北自來水事業處", "https://www.water.gov.taipei/")],
      spatialCoverage: { "@type": "Place", name: en ? "Taiwan (townships in 19 counties and cities)" : "臺灣（19 個縣市的鄉鎮市區）" },
      measurementTechnique: en ? "Published total-hardness values per township, classified by the USGS scale" : "公布的各鄉鎮總硬度，依 USGS 分級",
      isBasedOn: ["https://data.gov.tw/dataset/36605", "https://data.gov.tw/dataset/139258"],
      dateModified: water.generated,
    };
  }

  if (key === "intercity-bus") {
    return {
      ...base,
      name: en ? "Taiwan highway coach routes, timetables and fares between the six big cities and Taoyuan Airport" : "台灣六都與桃園機場之間的國道客運路線、班次與票價",
      description: en
        ? `Scheduled highway-coach departures between the six special municipalities and Taoyuan Airport (Taipei, New Taipei, Taoyuan, Taichung, Tainan, Kaohsiung), derived from the Ministry of Transportation and Communications' intercity bus routes, stop sequences and timetables. For each direction: routes, operators, start and end stops, weekday and Sunday departures, first and last bus, scheduled travel time and filed fares. Scheduled times and fares only; no holiday extra runs or live arrivals. Source data dated ${DATA_UPDATED}.`
        : `把交通部公路客運開放資料的路線、站序與時刻表，整理成六都與桃園機場（台北、新北、桃園、台中、台南、高雄）之間的國道客運：每個方向的路線、業者、起訖站、平日與假日班次、首末班、表定行車時間與申報票價。只有表定時間與票價，沒有連假加班車與即時到站。來源資料日期 ${DATA_UPDATED}。`,
      keywords: en ? ["highway bus", "intercity bus", "Taiwan", "timetable", "Taipei", "Taichung", "Kaohsiung", "open data"] : ["國道客運", "公路客運", "班次", "票價", "時刻表", "台北", "新北", "高雄", "開放資料"],
      license: GOV_LICENSE,
      creator: org(en ? "Ministry of Transportation and Communications (TDX Transport Data eXchange)" : "交通部（TDX 運輸資料流通服務）", BUS_SOURCE.url),
      temporalCoverage: DATA_UPDATED,
      spatialCoverage: { "@type": "Place", name: en ? "Taiwan (six special municipalities and Taoyuan Airport)" : "臺灣（六都與桃園機場）" },
      isBasedOn: [BUS_SOURCE.url],
      dateModified: DATA_UPDATED,
      distribution: [file(DATA_FILE, en ? "Highway coach routes, departures and fares (JSON)" : "國道客運路線班次票價（JSON）")],
    };
  }

  if (key === "tra-timetable") {
    // 台鐵交會查詢（2026-12-02）：資料是台鐵每日時刻表＋官方各站里程，網站只算結果、沒有公開下載檔，所以沒有 distribution、也沒有固定的涵蓋期間（每天往後 60 天滾動）
    return {
      ...base,
      name: en ? "Taiwan Railway daily timetable and station mileage, used to find where trains cross" : "台鐵每日時刻表與車站里程（交會查詢的資料來源）",
      description: en
        ? "The Taiwan Railway daily timetable (about 900 trains a day, scheduled arrival and departure at every stop, train class code, published about 60 days ahead) and the official station mileage of each line, combined to estimate when and where a given train crosses or is overtaken by other trains. Scheduled times only, so delays make it inaccurate. The site publishes the computed results on the page, not the raw files."
        : "國營臺灣鐵路股份有限公司的每日時刻表（每天約 900 班、每站表定到離站時間與車種代碼，公布往後約 60 天）與各路線官方車站里程，合起來推算某一班車沿途幾點幾分、在哪裡跟哪些列車交會或被超車。只有表定時間，誤點時會不準；網站在頁面上提供算好的結果，不提供原始檔下載。",
      keywords: en ? ["Taiwan Railway", "TRA", "timetable", "train crossing", "station mileage", "open data"] : ["台鐵", "時刻表", "交會", "車站里程", "車次", "開放資料"],
      license: GOV_LICENSE,
      creator: org(en ? "Taiwan Railway Corporation" : "國營臺灣鐵路股份有限公司", "https://www.railway.gov.tw/"),
      spatialCoverage: { "@type": "Place", name: en ? "Taiwan (TRA trunk and branch lines)" : "臺灣（台鐵幹線與主要支線）" },
      isBasedOn: ["https://data.gov.tw/dataset/6138", "https://data.gov.tw/dataset/6999", "https://data.gov.tw/dataset/33425"],
    };
  }

  // election-map（只有中文版）
  const spans = Object.values(meta.datasets);
  const from = Math.min(...spans.map((x) => x.first));
  const to = Math.max(...spans.map((x) => x.last));
  return {
    ...base,
    name: "台灣選舉資料彙整：縣市長、總統、立委、議員、村里長、公投（鄉鎮市區層級）",
    description: `${from}–${to} 年台灣縣市長、總統、立委、議員、村里長選舉與全國性公投的得票、政黨版圖與投票率，整理到縣市與鄉鎮市區層級，並對照內政部戶政司的戶籍人口結構（老年人口占比、中位年齡）。`,
    keywords: ["選舉", "投票率", "政黨得票", "公投", "戶籍人口", "開放資料"],
    license: GOV_LICENSE,
    creator: [org("中央選舉委員會", "https://www.cec.gov.tw/"), org("內政部戶政司", "https://www.ris.gov.tw/")],
    temporalCoverage: yearRange(from, to),
    spatialCoverage: { "@type": "Place", name: "臺灣（縣市與鄉鎮市區）" },
    isBasedOn: ["https://db.cec.gov.tw/", "https://data.gov.tw/dataset/77132"],
    dateModified: meta.generated,
    distribution: [
      file("/election/m.json", "縣市長（JSON）"),
      file("/election/p.json", "總統（JSON）"),
      file("/election/l.json", "立委（JSON）"),
      file("/election/c.json", "議員（JSON）"),
      file("/election/v.json", "村里長（JSON）"),
      file("/election/ref.json", "公投（JSON）"),
      file("/election/pop.json", "戶籍人口結構（JSON）"),
    ],
  };
}
