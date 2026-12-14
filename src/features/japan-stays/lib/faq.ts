import "server-only";
import type { FaqItem } from "@/shared/registry/faq-sources";
import { codeAt, prefecture } from "@/shared/japan-map/prefectures";
import { STAYS } from "./data";
import { fmtCount, fmtShare, ranking, stats, topByCount, ymLabel } from "./model";
import { STAYS_SOURCE } from "./source";

// /tools/japan-stays 的常見問答（2026-12-14）。數字從資料檔算（每個月更新資料後自動跟著變），不手寫。

const rec = STAYS.data[STAYS.latest];
const when = ymLabel(STAYS.latest);
const top = topByCount(rec, "tw", 3).map((x) => `${prefecture(codeAt(x.i)).zh}（${fmtCount(x.count)} 人泊）`);
const byShare = ranking(stats(rec, "tw"), "share", "desc", false)
  .slice(0, 3)
  .map((x) => `${prefecture(codeAt(x.i)).zh}（${fmtShare(x.share)}）`);
const jpShare = rec.jp?.tw && rec.jp.t ? rec.jp.tw / rec.jp.t : null;

export const JAPAN_STAYS_FAQ: FaqItem[] = [
  {
    q: "台灣人去日本最常住哪個縣？",
    a: `觀光廳最新的第 2 次速報（${when}）：台灣人住宿人泊最多的是 ${top.join("、")}；全日本台灣人 ${fmtCount(rec.jp?.tw ?? null)} 人泊，占外國旅客 ${fmtShare(jpShare)}。如果看「台灣人占外國旅客的比例」，最高的是 ${byShare.join("、")}（不含觀光廳標註誤差大的縣）。`,
    source: STAYS_SOURCE,
  },
  {
    q: "「占外國旅客比例」是怎麼算的？為什麼地圖預設看比例？",
    a: "同一個縣、同一個月：台灣人的延べ宿泊者数（人泊）÷ 外國人延べ宿泊者数合計。兩個數字來自觀光廳同一張表、同一個調查範圍，所以 2026 年調查範圍改變時，比例受的影響比人數小；人數則會被大城市（東京、大阪）壓過去，比例比較看得出「台灣人特別愛去」的地方。人泊＝住一晚算 1，住 3 晚算 3，不是人數。",
    source: STAYS_SOURCE,
  },
  {
    q: "資料多久更新？為什麼不是這個月的數字？",
    a: "觀光廳每月底公布兩個月前的「第 2 次速報」，都道府縣×國籍的表只有第 2 次速報才有（第 1 次速報只有全國）。所以最新只到大約兩個月前，這不是即時人潮。本站在觀光廳公布後更新一次。",
    source: STAYS_SOURCE,
  },
  {
    q: "2026 年起的數字可以跟以前比嗎？",
    a: "要打折看。2026 年 1 月起，觀光廳把國籍別統計的範圍從「從業者 10 人以上的設施」改成「客室 20 室以上的設施」，並註明前年比較可能含有這個改變的影響。本頁跨過這個時間點的比較都會註明「統計範圍不同，僅供參考」；比例的影響比人數小。",
    source: { label: "觀光廳「宿泊旅行統計調査」層化基準見直し說明（PDF）", url: "https://www.mlit.go.jp/kankocho/content/002026700.pdf" },
  },
  {
    q: "「誤差大」是什麼意思？",
    a: "觀光廳的數字是抽樣推估。標準誤差率 30% 以上的估計值，觀光廳會在表上加「*」；本頁把這些縣畫成淡色虛線、標「誤差大（±30% 以上）」，排行預設不列（可以打開開關列進來）。通常是外國旅客很少的縣。",
    source: STAYS_SOURCE,
  },
  {
    q: "為什麼要跟 2019 年比？",
    a: "2020～2022 年疫情期間外國旅客幾乎是零，跟那幾年比沒有意義。2019 年是疫情前最後一個完整年份，拿同月份比較看得出「現在比疫情前多還是少」。時間軸可以選到 2015 年，疫情那幾年照實顯示。",
    source: STAYS_SOURCE,
  },
];
