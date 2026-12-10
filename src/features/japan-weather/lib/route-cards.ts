import "server-only";
import { setTimeout as wait } from "node:timers/promises";
import { cacheLife } from "next/cache";
import { getWeather } from "@/features/japan-weather/lib/weather";
import { getJpyBankRates } from "@/features/jpy/lib/jpy-rate";
import { jstMonth } from "@/features/japan-weather/lib/route-weather-links";
import type { JpCityId } from "@/shared/registry/weather-cities";

// 航線頁互連卡片的即時資料（2026-12-07）：目的地現在幾度、今天 1 萬日幣大約多少台幣。
// 航線頁有 ensureStatic = "navigation"（整頁預先產生、不能 connection()），所以照 RouteTimetable 用 "use cache"：
// build 時算一份，之後背景重算。外部 API 的頻率不變：天氣、匯率本來就各自在 live-cache 裡 30／10 分鐘才真的打一次，這裡只是讀那份。
// 天氣抓不到時回「沒有即時數字」的版本（卡片改成只放月平均），cacheLife 縮短成 5 分鐘再試；build 不能因為外部 API 失敗。
// 日幣抓不到時丟錯（不是回 null：null 會被 "use cache" 存起來），RouteCards 接住後整張卡不顯示。
// 最多等 2.5 秒（2026-12-07 實測）：server 剛啟動時 live-cache 是空的，銀行頁慢的要等到 10 秒逾時；天氣頁側欄的卡片讓航線頁進到可視範圍、
// 被 <Link> 預先載入，預載的請求就跟著卡住（E2E 的 networkidle 等不到）。超過就先給沒數字的版本，live-cache 的抓取照樣在背景跑完、存起來，下次重算就有。
const within = <T>(p: Promise<T>, ms = 2500): Promise<T | null> => Promise.race([p, wait(ms, null)]).catch(() => null);

export interface CityNow {
  /** 日本時間的月份（這個月穿什麼用） */
  month: number;
  now: { temp: number; label: string } | null;
}

export async function loadCityNow(id: JpCityId): Promise<CityNow> {
  "use cache";
  const month = jstMonth(Date.now());
  const w = await within(getWeather());
  const here = w?.value.find((c) => c.id === id);
  if (!here) {
    cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
    return { month, now: null };
  }
  cacheLife({ stale: 300, revalidate: 1800, expire: 86400 });
  return { month, now: { temp: here.temp, label: here.label } };
}

export interface YenQuote {
  /** 1 日圓幾台幣 */
  rate: number;
  bank: "bot" | "esun" | "mega" | "sinopac" | "hncb";
}

export interface YenToday {
  /** 台灣人買日幣現鈔：各家「現金賣出」最便宜的 */
  sell: YenQuote | null;
  /** 日本人在台灣把日幣現鈔換成台幣：「現金買入」最高的 */
  buy: YenQuote | null;
  /** 這次比了幾家銀行（正常是 5；有一家還沒抓到就少一家，文案跟著寫實際家數） */
  count: number;
}

/** 每家銀行各自最多等多久（同時等，總共不超過這個數字）。不拉長：航線頁會被 <Link> 預載，等太久預載請求就卡住 */
const BANK_WAIT_MS = 2500;
const BANK_TOTAL = 5;

/**
 * 全部銀行都沒抓到時「丟錯」，不回 null：回傳值會被 "use cache" 存起來，null 會把「讀不到」凍住 5 分鐘（2026-12-11 的根因之一）；
 * 丟出去的錯不會被快取，下一個請求重試（live-cache 在背景把慢的那幾家抓完了，通常這時就有）。呼叫端（RouteCards 的 YenCard）接住後整張卡不顯示。
 */
export async function loadYenToday(): Promise<YenToday> {
  "use cache";
  const banks = await getJpyBankRates(BANK_WAIT_MS);
  const pick = (k: "cashSell" | "cashBuy", best: (a: number, b: number) => boolean): YenQuote | null =>
    banks.reduce<YenQuote | null>((acc, b) => {
      const v = b[k];
      return v != null && (!acc || best(v, acc.rate)) ? { rate: v, bank: b.id } : acc;
    }, null);
  const sell = pick("cashSell", (a, b) => a < b);
  const buy = pick("cashBuy", (a, b) => a > b);
  if (!sell && !buy) throw new Error("日幣卡：5 家銀行牌價都還沒抓到");
  // 家數不齊（有一家還沒抓到）就只快取 5 分鐘，下次重算多半就補齊了
  if (banks.length < BANK_TOTAL) cacheLife({ stale: 60, revalidate: 300, expire: 3600 });
  else cacheLife({ stale: 300, revalidate: 1800, expire: 86400 });
  return { sell, buy, count: banks.length };
}
