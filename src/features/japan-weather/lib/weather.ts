import { fetchJson } from "@/shared/server/live-cache";
import { cachedWithSnapshot, peekSnapshot } from "@/shared/server/snapshot-cache";
import { JP_WEATHER_CITIES, type JpCityId } from "@/shared/registry/weather-cities";
import { TW_CITIES, type TwCityId } from "@/shared/registry/taiwan-cities";

// 頁尾高雄／福岡天氣（TODO D3，2026-11-22）。Open-Meteo：免費、不用金鑰，一次請求抓兩個城市，30 分鐘抓一次。
// 顯示漢字（晴／多雲／雨…），跟網站的日式漢字點綴同一個語言，Windows 上也不會有 emoji 顯示不出來的問題。

// 頁尾只用高雄、福岡；大阪、東京（2026-12-02）併進同一次請求（Open-Meteo 一次可以抓多個座標），所以 30 分鐘還是只有 1 次外部呼叫
const WEATHER_CITIES = [
  { id: "kh", name: "高雄", lat: 22.63, lon: 120.3 },
  // 台北、台中（2026-12-08，日文版台灣天氣頁）：併進同一次請求，30 分鐘一次不變
  { id: "tp", name: "台北", lat: 25.04, lon: 121.56 },
  { id: "tc", name: "台中", lat: 24.15, lon: 120.68 },
  ...JP_WEATHER_CITIES.map((c) => ({ id: c.id, name: c.zh, lat: c.lat, lon: c.lon })),
] as const;

export interface CityWeather {
  id: string;
  name: string;
  temp: number; // °C，四捨五入到整數
  feels: number; // 體感溫度 °C（Open-Meteo apparent_temperature），四捨五入
  label: string; // 晴、多雲、陰、霧、雨、雪、雷雨
  code: number; // WMO weather code
  time?: string; // 觀測時間（城市當地時間 HH:MM，Open-Meteo current.time，15 分鐘一格）；舊快取沒有這欄
}

/** WMO 天氣代碼 → 漢字（https://open-meteo.com/en/docs 的 Weather variable documentation） */
function weatherLabel(code: number): string {
  if (code <= 1) return "晴";
  if (code === 2) return "多雲";
  if (code === 3) return "陰";
  if (code === 45 || code === 48) return "霧";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "雨";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "雪";
  if (code >= 95) return "雷雨";
  return "–";
}

type OpenMeteoCurrent = { current?: { time?: string; temperature_2m?: number; apparent_temperature?: number; weather_code?: number } };

/** "2026-12-13T14:00" → "14:00"；格式不對就不顯示 */
function obsTime(t: string | undefined): string | undefined {
  return typeof t === "string" && /^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(t) ? t.slice(11, 16) : undefined;
}

function parseWeather(raw: OpenMeteoCurrent | OpenMeteoCurrent[]): CityWeather[] {
  const list = Array.isArray(raw) ? raw : [raw];
  return WEATHER_CITIES.flatMap((c, i) => {
    const cur = list[i]?.current;
    if (typeof cur?.temperature_2m !== "number" || typeof cur.weather_code !== "number") return [];
    const feels = typeof cur.apparent_temperature === "number" ? cur.apparent_temperature : cur.temperature_2m;
    return [{ id: c.id, name: c.name, temp: Math.round(cur.temperature_2m), feels: Math.round(feels), label: weatherLabel(cur.weather_code), code: cur.weather_code, time: obsTime(cur.time) }];
  });
}

const WEATHER_NOW_FILE = { env: "WEATHER_NOW_FILE", name: "weather-now.json" };
const WEATHER_JP_DAILY_FILE = { env: "WEATHER_JP_DAILY_FILE", name: "weather-jp-daily.json" };

/** 現況：只讀快取／磁碟快照，不連 Open-Meteo（MCP 用；沒資料回 null） */
export const peekWeather = () => peekSnapshot<CityWeather[]>("weather", WEATHER_NOW_FILE);

/** 日本城市今天起 4 天預報：只讀快取／磁碟快照，不連 Open-Meteo（MCP 用；沒資料回 null） */
export function peekJapanForecast(id: JpCityId) {
  const all = peekSnapshot<Record<JpCityId, DayForecast[]>>("weather:jp-daily", WEATHER_JP_DAILY_FILE);
  return all ? { ...all, value: all.value[id] ?? [] } : null;
}

export function getWeather() {
  return cachedWithSnapshot("weather", WEATHER_NOW_FILE, 30 * 60_000, async () => {
    const lat = WEATHER_CITIES.map((c) => c.lat).join(",");
    const lon = WEATHER_CITIES.map((c) => c.lon).join(",");
    const raw = await fetchJson<OpenMeteoCurrent[]>(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code&timezone=auto`,
    );
    const cities = parseWeather(raw);
    if (cities.length !== WEATHER_CITIES.length) throw new Error("Open-Meteo 回傳的城市數不對");
    return cities;
  });
}

// ── 福岡這幾天（TODO J4「現在去福岡要穿什麼」，2026-11-24）────────────────
export interface DayForecast {
  date: string; // YYYY-MM-DD（日本日期）
  max: number;
  min: number;
  label: string;
  rain: number | null; // 全天最高降雨機率 %（precipitation_probability_max）；沒有就 null
}

type OpenMeteoDaily = { daily?: { time?: string[]; temperature_2m_max?: number[]; temperature_2m_min?: number[]; weather_code?: number[]; precipitation_probability_max?: (number | null)[] } };

export function parseDaily(raw: OpenMeteoDaily): DayForecast[] {
  const d = raw.daily;
  return (d?.time ?? []).flatMap((date, i) => {
    const max = d?.temperature_2m_max?.[i];
    const min = d?.temperature_2m_min?.[i];
    const code = d?.weather_code?.[i];
    if (typeof max !== "number" || typeof min !== "number" || typeof code !== "number") return [];
    const rain = d?.precipitation_probability_max?.[i];
    return [{ date, max: Math.round(max), min: Math.round(min), label: weatherLabel(code), rain: typeof rain === "number" ? Math.round(rain) : null }];
  });
}

/** 福岡、大阪、東京今天起 4 天的最高／最低溫：一次請求抓三個城市，3 小時抓一次（一天 8 次，不管有幾頁在用） */
function getJapanDaily() {
  return cachedWithSnapshot("weather:jp-daily", WEATHER_JP_DAILY_FILE, 3 * 3600_000, async () => {
    const raw = await fetchJson<OpenMeteoDaily[] | OpenMeteoDaily>(
      `https://api.open-meteo.com/v1/forecast?latitude=${JP_WEATHER_CITIES.map((c) => c.lat).join(",")}&longitude=${JP_WEATHER_CITIES.map((c) => c.lon).join(",")}&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&timezone=Asia%2FTokyo&forecast_days=4`,
    );
    const list = Array.isArray(raw) ? raw : [raw];
    const out = {} as Record<JpCityId, DayForecast[]>;
    JP_WEATHER_CITIES.forEach((c, i) => {
      out[c.id] = list[i] ? parseDaily(list[i]) : [];
    });
    // 任何一個城市沒資料就當整批失敗：cached 會繼續給上一次成功的（不把空陣列存起來）
    if (JP_WEATHER_CITIES.some((c) => !out[c.id].length)) throw new Error("Open-Meteo 的每日預報缺城市");
    return out;
  });
}

/** 台北、台中、高雄今天起 4 天的最高／最低溫：一次請求抓三個城市，3 小時抓一次 */
function getTaiwanDaily() {
  return cachedWithSnapshot("weather:tw-daily", { env: "WEATHER_TW_DAILY_FILE", name: "weather-tw-daily.json" }, 3 * 3600_000, async () => {
    const raw = await fetchJson<OpenMeteoDaily[] | OpenMeteoDaily>(
      `https://api.open-meteo.com/v1/forecast?latitude=${TW_CITIES.map((c) => c.lat).join(",")}&longitude=${TW_CITIES.map((c) => c.lon).join(",")}&daily=temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max&timezone=Asia%2FTaipei&forecast_days=4`,
    );
    const list = Array.isArray(raw) ? raw : [raw];
    const out = {} as Record<TwCityId, DayForecast[]>;
    TW_CITIES.forEach((c, i) => {
      out[c.id] = list[i] ? parseDaily(list[i]) : [];
    });
    if (TW_CITIES.some((c) => !out[c.id].length)) throw new Error("Open-Meteo 的台灣每日預報缺城市");
    return out;
  });
}

/** 台灣某個城市今天起 4 天的最高／最低溫；抓不到而且沒有舊資料回 null */
export async function getTaiwanForecast(id: TwCityId) {
  const all = await getTaiwanDaily();
  return all ? { ...all, value: all.value[id] } : null;
}

/** 某個日本城市今天起 4 天的最高／最低溫；抓不到而且沒有舊資料回 null */
export async function getJapanForecast(id: JpCityId) {
  const all = await getJapanDaily();
  return all ? { ...all, value: all.value[id] } : null;
}

/** 福岡今天起 4 天的最高／最低溫（原本的名字，福岡頁用） */
export const getFukuokaForecast = () => getJapanForecast("fk");

/** 依氣溫給穿著建議（以台灣人的體感寫的，偏怕冷） */
export function clothingAdvice(temp: number): string {
  if (temp >= 28) return "短袖、透氣的衣服，注意防曬";
  if (temp >= 23) return "短袖或薄長袖";
  if (temp >= 18) return "長袖，帶一件薄外套";
  if (temp >= 13) return "薄外套或針織衫";
  if (temp >= 8) return "外套＋長褲，可以帶圍巾";
  if (temp >= 3) return "厚外套（大衣或羽絨）";
  return "羽絨衣＋保暖內衣、手套";
}
