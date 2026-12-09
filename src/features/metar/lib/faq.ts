import type { FaqItem } from "@/shared/registry/faq-sources";
import { FAA_AIM, NOAA_METAR } from "@/shared/registry/faq-sources";

export const METAR_FAQ: FaqItem[] = [
  {
    q: "METAR 是什麼？",
    a: "機場的例行天氣電報，通常每半小時一次，全世界用同一套寫法：風、能見度、天氣、雲、氣溫露點、氣壓。貼上電報，工具逐欄翻成白話。",
    source: NOAA_METAR,
  },
  {
    q: "METAR 的 VFR、IFR 怎麼分？",
    a: "工具用常見的標準：能見度 1／3／5 英里、雲幕 500／1,000／3,000 呎分成 LIFR、IFR、MVFR、VFR。",
  },
  {
    q: "可以拿 METAR 翻譯結果做飛行決策嗎？",
    a: "不行。這只是方便閱讀的翻譯，不能拿來做飛行決策。",
  },
  {
    q: "解碼用 AI 嗎？資料哪來的？",
    a: "不用 AI，是純規則比對，結果一定跟電報對得上，看不懂的欄位會原樣標出來。「載入」的資料來自 NOAA 航空氣象中心，5 分鐘內只抓一次。",
    source: NOAA_METAR,
  },
  {
    q: "轉頻碼 7700 代表什麼？",
    a: "7700 代表緊急狀況。7500 是劫機、7600 是無線電通訊失效，這三個是 ICAO 標準，全世界通用。",
    source: FAA_AIM,
  },
  {
    q: "轉頻碼 1200 是什麼意思？",
    a: "1200 是美國、加拿大目視飛行（VFR）使用的代碼。其他國家的用法不一定相同，請看當地航空資料（AIP）。",
    source: FAA_AIM,
  },
  {
    q: "轉頻碼 7400 是什麼？",
    a: "7400 是美國用於失去控制連結的無人機。",
    source: FAA_AIM,
  },
  {
    q: "飛機雷達上的 4 位數是什麼？",
    a: "是應答機（transponder）回報給二次雷達的轉頻碼，管制員靠它分辨每一架飛機。每一位只會是 0～7，一共 4,096 個；大多數是臨時指派、本身沒有意義，只有少數代碼有固定用途。",
  },
];
