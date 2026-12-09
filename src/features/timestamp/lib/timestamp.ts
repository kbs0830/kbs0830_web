// Unix 時間戳記 ↔ 日期（2026-11-29）。全部在瀏覽器算。
// 輸入：絕對值小於 1e11 當秒（10 位數）、其餘當毫秒（13 位數）；日期字串沒寫時區就當台北時間（+08:00）。

export const ZONES = [
  { tz: "UTC", label: "UTC", labelEn: "UTC" },
  { tz: "Asia/Taipei", label: "台北", labelEn: "Taipei" },
  { tz: "Asia/Tokyo", label: "東京／福岡", labelEn: "Tokyo / Fukuoka" },
] as const;

const NO_ZONE = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d{1,3})?)?)?$/;
const p2 = (s: string | undefined) => (s ?? "0").padStart(2, "0");

export function parseTimestamp(input: string): Date | null {
  const s = input.trim();
  if (!s) return null;
  let d: Date;
  if (/^-?\d+(\.\d+)?$/.test(s)) {
    const n = Number(s);
    d = new Date(Math.abs(n) < 1e11 ? n * 1000 : n);
  } else {
    const m = NO_ZONE.exec(s);
    d = m ? new Date(`${m[1]}-${p2(m[2])}-${p2(m[3])}T${p2(m[4])}:${p2(m[5])}:${p2(m[6])}+08:00`) : new Date(s);
  }
  const y = d.getUTCFullYear();
  return Number.isNaN(d.getTime()) || y < 1900 || y > 3000 ? null : d;
}

/** 在指定時區顯示成 YYYY-MM-DD HH:mm:ss */
export function formatIn(d: Date, tz: string): string {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

/** 「3 小時前」「2 天後」 */
export function relative(d: Date, now: number, lang: "zh" | "en" = "zh"): string {
  const diff = Math.round((d.getTime() - now) / 1000);
  const abs = Math.abs(diff);
  if (abs < 5) return lang === "en" ? "Right now" : "現在";
  if (lang === "en") {
    const [n, unit] = abs < 60 ? [abs, "second"] : abs < 3600 ? [Math.floor(abs / 60), "minute"] : abs < 86400 ? [Math.floor(abs / 3600), "hour"] : abs < 86400 * 365 ? [Math.floor(abs / 86400), "day"] : [Math.floor(abs / (86400 * 365)), "year"];
    const u = `${n} ${unit}${n === 1 ? "" : "s"}`;
    return diff < 0 ? `${u} ago` : `in ${u}`;
  }
  const [n, unit] = abs < 60 ? [abs, "秒"] : abs < 3600 ? [Math.floor(abs / 60), "分鐘"] : abs < 86400 ? [Math.floor(abs / 3600), "小時"] : abs < 86400 * 365 ? [Math.floor(abs / 86400), "天"] : [Math.floor(abs / (86400 * 365)), "年"];
  return `${n} ${unit}${diff < 0 ? "前" : "後"}`;
}
