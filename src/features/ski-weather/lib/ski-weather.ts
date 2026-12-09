import { cached, fetchJson } from "@/shared/server/live-cache";
import { SKI_RESORTS, type SkiResortId } from "@/features/ski-weather/lib/ski-resorts";

// 滑雪場天氣（2026-12-02，流量第二輪④）：Open-Meteo 一次請求抓 4 個雪場，30 分鐘抓一次（外部呼叫一天最多 48 次，不管有幾頁在用）。
// 重點是 `elevation` 參數：Open-Meteo 預設用網格的地形高度算（山谷的格子會偏暖），帶上取樣海拔才會修正到山腰的氣溫。
// 降雪量 snowfall_sum 是模式預報（含降水轉成雪的估算），不是現場實測的積雪深度；頁面上有註明，雪況一律請看雪場官網。

export interface SkiDay {
  date: string; // YYYY-MM-DD（日本日期）
  max: number;
  min: number;
  /** 降雪量 cm，四捨五入到整數；0 表示不到 0.5 cm */
  snow: number;
  /** 降雨量 mm（高海拔也可能下雨：氣溫在 0 度附近時要看這個） */
  rain: number;
  code: number;
  label: string;
}

export interface SkiNow {
  temp: number;
  feels: number;
  code: number;
  label: string;
}

export interface SkiWeather {
  now: SkiNow;
  days: SkiDay[];
}

/** WMO 天氣代碼 → 漢字（跟 features/japan-weather/lib/weather.ts 同一套寫法） */
export function skiLabel(code: number): string {
  if (code <= 1) return "晴";
  if (code === 2) return "多雲";
  if (code === 3) return "陰";
  if (code === 45 || code === 48) return "霧";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "雨";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "雪";
  if (code >= 95) return "雷雨";
  return "–";
}

type Raw = {
  current?: { temperature_2m?: number; apparent_temperature?: number; weather_code?: number };
  daily?: { time?: string[]; temperature_2m_max?: number[]; temperature_2m_min?: number[]; snowfall_sum?: number[]; rain_sum?: number[]; weather_code?: number[] };
};

export function parseSki(raw: Raw): SkiWeather | null {
  const c = raw.current;
  const d = raw.daily;
  if (typeof c?.temperature_2m !== "number" || typeof c.weather_code !== "number") return null;
  const days = (d?.time ?? []).flatMap((date, i) => {
    const max = d?.temperature_2m_max?.[i];
    const min = d?.temperature_2m_min?.[i];
    const snow = d?.snowfall_sum?.[i];
    const rain = d?.rain_sum?.[i];
    const code = d?.weather_code?.[i];
    if (typeof max !== "number" || typeof min !== "number" || typeof snow !== "number" || typeof code !== "number") return [];
    return [{ date, max: Math.round(max), min: Math.round(min), snow: Math.round(snow), rain: Math.round(rain ?? 0), code, label: skiLabel(code) }];
  });
  if (days.length < 3) return null;
  const feels = typeof c.apparent_temperature === "number" ? c.apparent_temperature : c.temperature_2m;
  return { now: { temp: Math.round(c.temperature_2m), feels: Math.round(feels), code: c.weather_code, label: skiLabel(c.weather_code) }, days };
}

function getAllSki() {
  return cached("weather:ski", 30 * 60_000, async () => {
    const q = (f: (r: (typeof SKI_RESORTS)[number]) => number) => SKI_RESORTS.map(f).join(",");
    const raw = await fetchJson<Raw[] | Raw>(
      `https://api.open-meteo.com/v1/forecast?latitude=${q((r) => r.lat)}&longitude=${q((r) => r.lon)}&elevation=${q((r) => r.elev)}` +
        `&current=temperature_2m,apparent_temperature,weather_code&daily=temperature_2m_max,temperature_2m_min,snowfall_sum,rain_sum,weather_code&timezone=Asia%2FTokyo&forecast_days=4`,
    );
    const list = Array.isArray(raw) ? raw : [raw];
    const out = {} as Record<SkiResortId, SkiWeather>;
    SKI_RESORTS.forEach((r, i) => {
      const w = list[i] ? parseSki(list[i]) : null;
      // 任何一個雪場沒資料就當整批失敗：cached 會繼續給上一次成功的
      if (!w) throw new Error(`Open-Meteo 缺 ${r.id} 的資料`);
      out[r.id] = w;
    });
    return out;
  });
}

/** 某個雪場現在＋今天起 4 天；抓不到而且沒有舊資料回 null */
export async function getSkiWeather(id: SkiResortId) {
  const all = await getAllSki();
  return all ? { at: all.at, stale: all.stale, value: all.value[id] } : null;
}

/** 4 個雪場一起（總覽頁用） */
export async function getAllSkiWeather() {
  return getAllSki();
}

/** 今天起 3 天（今天、明天、後天）的降雪合計 cm */
export const snow3 = (w: SkiWeather) => w.days.slice(0, 3).reduce((s, d) => s + d.snow, 0);
