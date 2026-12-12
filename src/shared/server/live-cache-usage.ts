import "server-only";
import { logFile, readJsonFile, writeJsonFile } from "@/shared/server/data-file";
import { twYmd } from "@/shared/format";

// 外部請求計數（2026-12-13，Open-Meteo 每日額度 429 查不出誰吃掉的）：live-cache 每次真的去抓外部 API（loader 跑一次）就記一筆，
// 每天、每個 key 記「次數」與「失敗數」，寫到 logs/live-cache-usage.json（{ "2026-12-13": { "weather:ski": { calls, fails } } }，留 7 天）。
// 批次寫：30 秒內有變動才寫一次，timer 不卡住行程結束。單元測試（NODE_ENV=test）不寫檔。
// 注意：只算 live-cache 的 key；不走 cached() 的外部抓取不在這裡。

type Day = Record<string, { calls: number; fails: number }>;
const KEEP_DAYS = 7;
let data: Record<string, Day> | null = null;
let timer: ReturnType<typeof setTimeout> | null = null;

const load = () => (data ??= readJsonFile<Record<string, Day>>(logFile("live-cache-usage.json")) ?? {});

export function recordFetch(key: string, ok: boolean, now = Date.now()) {
  const d = load();
  const day = (d[twYmd(now)] ??= {});
  const e = (day[key] ??= { calls: 0, fails: 0 });
  e.calls++;
  if (!ok) e.fails++;
  if (process.env.NODE_ENV === "test" || timer) return;
  timer = setTimeout(flushUsage, 30_000);
  timer.unref();
}

export function flushUsage() {
  timer = null;
  if (!data) return;
  for (const k of Object.keys(data).sort().slice(0, -KEEP_DAYS)) delete data[k];
  writeJsonFile(logFile("live-cache-usage.json"), data, { atomic: true });
}

/** 測試用：目前記憶體裡的計數 */
export const usageSnapshot = () => structuredClone(load());
