import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { jpCity, type JpCityId } from "@/shared/registry/weather-cities";
import { cityYearRangeJa } from "@/features/japan-weather/lib/climate-ja";

// 天氣城市頁（中文、日文）的 title / description 統一在這裡寫（2026-12-05，Search Console 實際搜尋字）：
// 中文「<城市>現在天氣與穿著」「怎麼穿」；日文「<城市>の今の天気と服装」，福岡加「博多」（搜尋字是「博多 天気 服装」）。
// 英文城市頁的標題照舊寫在各頁。月份頁的標題在 fukuoka-climate.ts／climate-ja.ts／climate-en.ts（數字從資料算）。
// description 第一句就是答案，不放當天數字（城市頁是即時資料，數字放在頁面內文）。

const NAME_JA = (id: JpCityId) => (id === "fk" ? "福岡（博多）" : jpCity(id).ja);

export function cityWeatherMetadata(id: JpCityId, locale: "zh-Hant" | "ja"): Metadata {
  const c = jpCity(id);
  if (locale === "ja") {
    const name = NAME_JA(id);
    const y = cityYearRangeJa(id);
    // 2026-12-14（日本の検索語は「<都市> 天気 服装」で10〜12位）：「の今の」を外して検索語の語順に近づけ、description は「今日の気温・服装」＋月別の数字（年間いちばん寒い月・暑い月）で答えの中身を見せる
    return withShare({
      title: `${name}の天気と服装｜今日の気温・週間予報・月別の平均気温 — ${OWNER_NAME}`,
      description: `${name}の今日の気温・体感温度と、服装の目安を毎日更新。数日間の最高・最低気温と服装、月別の平均気温（${y.coldMonth}月は最低${y.coldLow}°C、${y.hotMonth}月は最高${y.hotHigh}°C）、雨の日数もまとめました。`,
      alternates: { canonical: `/ja/tools/${c.slug}` },
    });
  }
  return withShare({
    title: `${c.zh}現在天氣與穿著｜現在幾度、怎麼穿、每月穿什麼 — ${OWNER_NAME}`,
    description: `${c.zh}現在幾度、該怎麼穿？看體感溫度、比高雄冷多少，加上接下來幾天的最高／最低溫與穿著建議；另有 1～12 月的平均氣溫、下雨天數與每月穿搭，飛${c.zh}前看這頁就夠。`,
    alternates: { canonical: `/tools/${c.slug}` },
  });
}
