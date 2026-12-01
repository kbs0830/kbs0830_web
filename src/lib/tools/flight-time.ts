// 航班時差換算（2026-11-29）：起飛當地時間＋飛行時間 → 抵達當地時間；或起降當地時間 → 飛行多久。
// 用 IANA 時區（Intl），夏令時間自動算對。

export const CITIES = [
  { tz: "Asia/Taipei", label: "台北／高雄（台灣）", labelEn: "Taipei / Kaohsiung (Taiwan)" },
  { tz: "Asia/Tokyo", label: "東京／大阪／福岡（日本）", labelEn: "Tokyo / Osaka / Fukuoka (Japan)" },
  { tz: "Asia/Seoul", label: "首爾（韓國）", labelEn: "Seoul (Korea)" },
  { tz: "Asia/Hong_Kong", label: "香港", labelEn: "Hong Kong" },
  { tz: "Asia/Singapore", label: "新加坡", labelEn: "Singapore" },
  { tz: "Asia/Bangkok", label: "曼谷（泰國）", labelEn: "Bangkok (Thailand)" },
  { tz: "Asia/Ho_Chi_Minh", label: "胡志明市（越南）", labelEn: "Ho Chi Minh City (Vietnam)" },
  { tz: "Asia/Manila", label: "馬尼拉（菲律賓）", labelEn: "Manila (Philippines)" },
  { tz: "Australia/Sydney", label: "雪梨（澳洲）", labelEn: "Sydney (Australia)" },
  { tz: "Europe/London", label: "倫敦", labelEn: "London" },
  { tz: "Europe/Paris", label: "巴黎／法蘭克福／羅馬", labelEn: "Paris / Frankfurt / Rome" },
  { tz: "America/Los_Angeles", label: "洛杉磯／舊金山", labelEn: "Los Angeles / San Francisco" },
  { tz: "America/New_York", label: "紐約", labelEn: "New York" },
  { tz: "Pacific/Honolulu", label: "夏威夷", labelEn: "Hawaii" },
] as const;

/** 某個瞬間（ms）在某時區比 UTC 快幾分鐘 */
export function offsetMinutes(ms: number, tz: string): number {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" })
      .formatToParts(new Date(ms))
      .map((x) => [x.type, Number(x.value)]),
  );
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 60000);
}

/** 當地「牆上時間」→ 瞬間（ms）。傳入 "YYYY-MM-DDTHH:mm" */
export function localToInstant(local: string, tz: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  const first = guess - offsetMinutes(guess, tz) * 60000;
  const second = guess - offsetMinutes(first, tz) * 60000;
  return Number.isNaN(second) ? null : second;
}

function instantToLocal(ms: number, tz: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(ms))
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
}

const dayNumber = (local: string) => Math.floor(Date.UTC(+local.slice(0, 4), +local.slice(5, 7) - 1, +local.slice(8, 10)) / 86400000);

/** 抵達那天跟出發那天差幾天（各自當地日期比）：0 同一天、1 隔天、-1 前一天 */
export const dayShift = (depLocal: string, arrLocal: string) => dayNumber(arrLocal) - dayNumber(depLocal);

/** 起飛當地時間＋飛行分鐘 → 抵達當地時間 */
export function arrival(depLocal: string, depTz: string, arrTz: string, flightMinutes: number) {
  const dep = localToInstant(depLocal, depTz);
  if (dep === null || !(flightMinutes > 0)) return null;
  const at = dep + flightMinutes * 60000;
  const arrLocal = instantToLocal(at, arrTz);
  return { arrLocal, days: dayShift(depLocal, arrLocal), diffHours: (offsetMinutes(at, arrTz) - offsetMinutes(dep, depTz)) / 60 };
}

/** 起降都是當地時間 → 實際飛了幾分鐘（負數代表資料不合理） */
export function duration(depLocal: string, depTz: string, arrLocal: string, arrTz: string): number | null {
  const a = localToInstant(depLocal, depTz);
  const b = localToInstant(arrLocal, arrTz);
  return a === null || b === null ? null : Math.round((b - a) / 60000);
}

export const fmtMinutes = (m: number, lang: "zh" | "en" = "zh") =>
  lang === "en" ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")} min` : `${Math.floor(m / 60)} 小時 ${String(m % 60).padStart(2, "0")} 分`;
