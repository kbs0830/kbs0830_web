import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { twCity, twMonthInfo, type TwCityId } from "@/features/taiwan-weather/lib/taiwan-weather";

// 台北・台中・高雄天氣頁（中文、日文）的 metadata（2026-12-08）。日文標題不放「— PINGWEI LI」（withShare 會依語言處理），
// 日文 description 比的是東京、不寫高雄。月份頁的標題與說明在 taiwan-weather.ts（數字從資料算）。

export function taiwanWeatherMetadata(id: TwCityId, locale: "zh-Hant" | "ja"): Metadata {
  const c = twCity(id);
  if (locale === "ja") {
    return withShare({
      title: `${c.ja}の今の天気と服装｜気温・週間予報・月別の目安 — ${OWNER_NAME}`,
      description: `${c.ja}の今の気温と体感温度、東京との気温差から、今日の服装の目安がわかります。これから数日間の最高・最低気温と服装、月別の平均気温と雨量、旅行に過ごしやすい月もまとめました。`,
      alternates: { canonical: `/ja/tools/${c.slug}` },
    });
  }
  return withShare({
    title: `${c.zh}現在天氣與穿著｜現在幾度、跟東京差多少、每月穿什麼 — ${OWNER_NAME}`,
    description: `${c.zh}現在幾度、體感幾度、跟東京差多少？接下來幾天的最高／最低溫與穿著建議，加上 1～12 月的平均氣溫、雨量與每月穿搭（氣象署 1991～2020 年平年值），給要去或要接待日本朋友的人。`,
    alternates: { canonical: `/tools/${c.slug}` },
  });
}

export function taiwanMonthMetadata(id: TwCityId, month: number, locale: "zh-Hant" | "ja"): Metadata {
  const i = twMonthInfo(id, month, locale);
  if (!i) return {};
  const c = twCity(id);
  return withShare({
    title: `${i.title} — ${OWNER_NAME}`,
    description: i.description,
    alternates: { canonical: `${locale === "ja" ? "/ja" : ""}/tools/${c.slug}/${month}` },
  });
}
