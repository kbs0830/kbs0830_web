import "server-only"; // 讀 live-cache、data/jma-quake.json：只在伺服器跑
import { WEATHER_CITY_IDS, type JpCityId } from "@/shared/registry/weather-cities";
import { cityMonthData } from "@/features/japan-weather/lib/fukuoka-climate";
import { highlightsFor } from "@/features/japan-weather/lib/city-guide";
import { getJapanForecast } from "@/features/japan-weather/lib/weather";
import { getJpyRate } from "@/features/jpy/lib/jpy-rate";
import { getQuakeFeed } from "@/features/japan-earthquake/lib/source";
import { cheaperThanPct, cheapestCashBank } from "@/features/jpy/components/JpyHeadline";
import { twYmd } from "@/shared/format";
import type { Forecasts, JpyLive, KoyoNotes, Normals, QuakeLive } from "@/features/my-trip/lib/plan";

// 我的旅程（/tools/my-trip）伺服器端的資料：全部重用站內既有的快取，**不新增任何外部 API 呼叫**——
//   預報＝features/japan-weather/lib/weather 的 13 城每日預報（3 小時一次、13 城一次請求，跟日本天氣頁共用）
//   匯率＝features/jpy/lib/jpy-rate（每家 10 分鐘、走勢 6 小時，跟日幣換匯頁共用）
//   地震＝features/japan-earthquake/lib/source 的快照（最快 3 分鐘問一次氣象廳，跟地震頁共用）
// 只把頁面要用的欄位壓小傳給 client（地震只留最近 7 天、每筆 4 個欄位）。

/** 每月平均：13 城 × 12 個月（climate-data／jma-normals，build 時就固定）。一句話結論用整數（城市月頁才寫到小數） */
export const NORMALS: Normals = Object.fromEntries(WEATHER_CITY_IDS.map((id) => [id, cityMonthData(id).map((m) => ({ high: Math.round(m.high), low: Math.round(m.low), rainy: Math.round(m.rainyDays) }))])) as Normals;

/** 紅葉：每月特色裡提到紅葉／楓的那句（city-guide 的 HIGHLIGHTS，寫的是「通常」） */
export const KOYO: KoyoNotes = Object.fromEntries(
  WEATHER_CITY_IDS.map((id) => [
    id,
    Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => i + 1).flatMap((m) => {
        const hl = highlightsFor(id, m).find((x) => /紅葉|楓/.test(x.zh));
        return hl ? [[m, hl.zh]] : [];
      }),
    ),
  ]),
) as KoyoNotes;

export interface TripLive {
  /** 台灣今天（YYYY-MM-DD）：倒數幾天出發、範例行程用 */
  today: string;
  forecast: Forecasts | null;
  jpy: JpyLive | null;
  quake: QuakeLive;
}

/** 呼叫端要先 await connection()（Date.now 在這裡，不在元件本體） */
export async function loadTripLive(): Promise<TripLive> {
  const now = Date.now();
  const [fc, rate, feed] = await Promise.all([Promise.all(WEATHER_CITY_IDS.map(async (id) => [id, await getJapanForecast(id)] as const)), getJpyRate(), getQuakeFeed(now)]);

  const forecast: Forecasts = {};
  for (const [id, f] of fc) if (f?.value?.length) forecast[id as JpCityId] = f.value;

  const best = rate ? cheapestCashBank(rate.banks) : null;
  const jpy: JpyLive | null = best ? { bank: best.bank.name.split("（")[0], rate: best.rate, pct: cheaperThanPct(rate!.trend), at: best.bank.at, stale: best.bank.stale } : null;

  const since = now - 7 * 86_400_000;
  const quake: QuakeLive = {
    at: feed.at,
    quakes: feed.quakes.filter((q) => Date.parse(q.at) >= since).map((q) => ({ at: q.at, maxInt: q.maxInt, place: q.place, prefs: q.prefs.map((p) => p.code) })),
    notices: feed.notices.filter((n) => Date.parse(n.at) >= since).map((n) => ({ title: n.title, at: n.at })),
  };

  return { today: twYmd(now), forecast: Object.keys(forecast).length ? forecast : null, jpy, quake };
}
