import type { Metadata } from "next";
import { withShare } from "@/shared/site/share-meta";
import { OWNER_NAME } from "@/shared/site/site";
import { skiResort, type SkiResortId } from "@/features/ski-weather/lib/ski-resorts";

// 滑雪場單頁的 metadata（中英共用）。每個雪場各有自己的 page.tsx（不是 [resort] 動態路由）：
// 內容要讀即時資料，動態路由沒辦法加 ensureStatic="navigation"，不存在的網址會回 200；固定 4 個資料夾，不存在的雪場自然是 404。
export function skiMetadata(id: SkiResortId, locale: "zh-Hant" | "en"): Metadata {
  const r = skiResort(id)!;
  if (locale === "en") {
    return withShare({
      title: `${r.en} Weather & Snow Forecast: Temperature on the Mountain, Season, What to Wear — ${OWNER_NAME}`,
      description: `${r.en} ski resort: the temperature on the mountain right now, the next 3 days' snowfall, what to wear skiing, when the season runs and how to get there from Taiwan. ${r.point.en}. Open-Meteo data, refreshed every 30 minutes.`,
      alternates: { canonical: `/en/tools/ski-weather/${id}` },
    });
  }
  return withShare({
    title: `${r.zh}天氣｜${r.zh}滑雪場現在幾度、降雪預報、雪季幾月 · ${r.en} Ski Weather — ${OWNER_NAME}`,
    description: `${r.zh}滑雪場山上現在幾度、未來 3 天降雪幾公分，滑雪怎麼穿、雪季約幾月到幾月、從台灣怎麼去。${r.point.zh}；資料來自 Open-Meteo，每 30 分鐘更新。`,
    alternates: { canonical: `/tools/ski-weather/${id}` },
  });
}
