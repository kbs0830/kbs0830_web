import type { FaqItem } from "@/shared/registry/faq-sources";
import { CLASS_SOURCE, classCounts, LIMIT_MG_L, LIMIT_SOURCE, summary, WHO_SOURCE } from "./hardness";

// /tools/water-hardness 的常見問答（2026-12-02）。數字從資料算；健康相關只寫官方文件有寫的，保守措辭。
// 放在這支而不是 tool-faq.ts：多個 session 同時改 tool-faq.ts，這裡只在那邊加一行。
const s = summary();
const n = classCounts();

const TAIWATER: FaqItem["source"] = { label: "台灣自來水公司「用戶水質資訊公開」（政府資料開放平臺）", labelEn: "Taiwan Water Corporation: Water Quality Information Disclosure (data.gov.tw)", url: "https://data.gov.tw/dataset/36605" };

export const WATER_FAQ: FaqItem[] = [
  {
    q: "怎麼知道我家的水是軟水還是硬水？",
    a: `選你住的縣市和鄉鎮市區，頁面會顯示台灣自來水公司公布的總硬度（毫克／公升，以碳酸鈣計）和分類。分類用 USGS 的通用分級：60 以下軟水、61–120 中等硬度、121–180 硬水、180 以上很硬。目前 ${s.n} 個鄉鎮市區有數值：軟水 ${n.soft} 個、中等 ${n.moderate} 個、硬水 ${n.hard} 個、很硬 ${n["very-hard"]} 個。`,
    qEn: "How do I find out whether my tap water is soft or hard?",
    aEn: `Choose your county and township and the page shows the total hardness Taiwan Water publishes (mg/L as calcium carbonate) with a class. Classes follow the general USGS scale: up to 60 soft, 61–120 moderately hard, 121–180 hard, above 180 very hard. ${s.n} townships have values: ${n.soft} soft, ${n.moderate} moderately hard, ${n.hard} hard and ${n["very-hard"]} very hard.`,
    source: CLASS_SOURCE,
  },
  {
    q: "縣市的硬度平均是怎麼算的？可以代表我住的地方嗎？",
    a: "縣市的數字是該縣市每個有數值的鄉鎮市區的總硬度做「簡單平均」（加起來除以個數，每個鄉鎮同權）。台水公布的資料沒有供水人口、用戶數或採樣筆數，沒辦法加權，所以它不是「住在這個縣市的人平均喝到的水」。平均會蓋住差異（例如高雄市的鄉鎮從 71.1 到 293 都有），所以每個縣市同時顯示最低到最高、中位數和各分級的鄉鎮數；要看自己住的地方，請點進縣市看鄉鎮，或直接搜尋鄉鎮名。台北市、金門縣、連江縣沒有鄉鎮數值，所以沒有平均。",
    qEn: "How is the county average computed? Does it represent where I live?",
    aEn: "A county's figure is the simple average of the total hardness of its townships that have data (sum divided by count, every township counts the same). Taiwan Water's data has no served population, customer count or sample count, so it cannot be weighted and is not the water the average resident of the county drinks. An average hides differences (Kaohsiung's townships run from 71.1 to 293, for example), so each county also shows its lowest and highest township, the median and how many townships fall in each class. To see where you live, open the county and look at the townships, or search for your township. Taipei City, Kinmen and Lienchiang have no township values, so no average.",
    source: TAIWATER,
  },
  {
    q: "台灣自來水的總硬度有法定上限嗎？",
    a: `有。飲用水水質標準第 3 條規定總硬度（以碳酸鈣計）最大限值是 ${LIMIT_MG_L} 毫克／公升。本頁資料裡 ${s.n} 個鄉鎮市區的數值最高為 ${s.max}，都在上限以下。`,
    qEn: "Is there a legal limit for total hardness in Taiwan's tap water?",
    aEn: `Yes. Article 3 of the Drinking Water Quality Standards sets a maximum of ${LIMIT_MG_L} mg/L total hardness as calcium carbonate. In this page's data the highest of ${s.n} townships is ${s.max} mg/L, below the limit.`,
    source: LIMIT_SOURCE,
  },
  {
    q: "硬水能不能喝？會影響健康嗎？",
    a: "世界衛生組織（WHO）的硬度背景文件把硬度主要當作口感接受度、水垢與肥皂用量這類「適飲性與設備」的問題；文件也提到相關的流行病學研究因設計限制，不能下因果結論。本頁不做健康判斷，飲用安全以水質標準與主管機關公告為準。",
    qEn: "Can I drink hard water? Does it affect health?",
    aEn: "The WHO background document treats hardness mainly as a matter of taste acceptability, scale and soap use, and notes that the epidemiological studies have design limits that prevent causal conclusions. This page makes no health judgement; for drinking safety follow the water quality standards and the authorities' notices.",
    source: WHO_SOURCE,
  },
  {
    q: "硬度高會有什麼日常影響？要裝軟水器嗎？",
    a: "WHO 文件指出硬水會讓肥皂用量增加、在加熱設備（熱水器、水壺）裡結水垢。這些是舒適與維護成本的問題，不是飲用安全問題，要不要處理是個人取捨。本頁不推薦特定商品。",
    qEn: "What does hard water change day to day? Do I need a water softener?",
    aEn: "The WHO document says hard water raises soap consumption and leaves scale in heating equipment such as water heaters and kettles. Those are comfort and maintenance costs, not drinking-safety issues, so treating it is a personal trade-off. This page does not recommend any product.",
    source: WHO_SOURCE,
  },
  {
    q: "為什麼我住的地方沒有數字（灰色）？",
    a: "這份資料只有台灣自來水公司公布的 19 個縣市、341 個鄉鎮市區。台北市由臺北自來水事業處供水，只公布 3 座淨水場的數值（都屬軟水），沒有各區對照；金門縣、連江縣沒有數值；新北市等也有少數鄉鎮不在資料裡。沒有資料就顯示灰色，不內插、不猜。",
    qEn: "Why is my area grey with no number?",
    aEn: "The data covers only the 19 counties and cities (341 townships) published by Taiwan Water. Taipei City is supplied by the Taipei Water Department, which publishes three treatment plants (all soft) but no district breakdown; Kinmen and Lienchiang have no values; a few townships elsewhere are also missing. Missing data stays grey: nothing is interpolated or guessed.",
    source: TAIWATER,
  },
  {
    q: "這個數字是我家水龍頭的實測值嗎？",
    a: "不是。這是台灣自來水公司公布的各鄉鎮代表值，資料沒有附採樣日期，資料集在平臺上最近更新於 2025-11-14。同一個鄉鎮可能有不同水源，要精確數字請看水費單上的供水單位或詢問台水。",
    qEn: "Is this number measured at my own tap?",
    aEn: "No. It is the representative value Taiwan Water publishes per township. The data carries no sampling date and the dataset was last updated on the open-data platform on 2025-11-14. A township can have several water sources; for an exact figure check your water bill or ask the supplier.",
    source: TAIWATER,
  },
];
