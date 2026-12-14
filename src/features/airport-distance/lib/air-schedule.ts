import raw from "../../../../public/air-schedule/tw-jp.json";

// 台灣 ⇄ 日本直飛班表（2026-12-06）：資料由 scripts/build-air-schedule.mjs 從交通部 TDX「航空 國際航線班表」整理成
// public/air-schedule/tw-jp.json（排程每週更新）；網站執行時只讀這份檔案，不打 API。
// 建置時已經把共掛班號合併（同一班只算一次，共掛班號放在 codeshare），週班次＝建置當天起 28 天裡的起飛次數 ÷ 4。

type RawFlight = { f: string; a: string; dep: string; arr: string; w: number[]; n: number; cs: string[]; from: string; to: string };
const data = raw as { generated: string; tdxUpdated: string; windowDays: number; windowTo: string; routes: Record<string, RawFlight[]> };

export type ScheduledFlight = {
  /** 營運班號（TDX 寫法，例 BR120、GK018） */
  code: string;
  /** 班號開頭的 IATA 航空公司代碼 */
  iata: string;
  /** 起降時間（當地時間）；同一班號有多種時間時依出現次數由多到少 */
  times: { dep: string; arr: string }[];
  /** 週一～週日有沒有飛（所有時間合併） */
  days: boolean[];
  /** 每週平均幾個航班（同一班號的所有時間加總） */
  perWeek: number;
  /** 共掛班號（行銷班號），不算班次 */
  codeshare: string[];
  /** 班表有效期間（TDX 這個班號的起訖日） */
  from: string;
  to: string;
};

export const AIR_SCHEDULE_UPDATED = data.generated;
export const AIR_SCHEDULE_WINDOW_TO = data.windowTo;

/** key＝「出發-抵達」大寫 IATA；沒有這條航線＝[] */
export function scheduledFlights(key: string): ScheduledFlight[] {
  const all = data.routes[key] ?? [];
  // 共掛重複（2026-12-14 總機驗收抽查）：TDX 偶爾把共掛班號另列一列、起飛時間差幾分鐘，建置時的「同時間合併」接不到
  // （例：桃園→成田 TR874 14:30 週一二，同一天 CI108 14:25 的共掛就是 TR874）→ 營運班號出現在別列的共掛裡、
  // 同一天有飛、起飛相差 15 分鐘內，就當成同一班，不另算班次
  const rows = all.filter((r) => !all.some((o) => o !== r && o.cs.includes(r.f) && o.w.some((x, i) => x === 1 && r.w[i] === 1) && Math.abs(toMin(o.dep) - toMin(r.dep)) <= 15));
  const by = new Map<string, RawFlight[]>();
  for (const r of rows) by.set(r.f, [...(by.get(r.f) ?? []), r]);
  return [...by]
    .map(([code, list]) => {
      const times = list.toSorted((a, b) => b.n - a.n || a.dep.localeCompare(b.dep)).map((r) => ({ dep: r.dep, arr: r.arr }));
      const total = list.reduce((s, r) => s + r.n, 0);
      return {
        code,
        iata: list[0].a,
        times,
        days: Array.from({ length: 7 }, (_, i) => list.some((r) => r.w[i] === 1)),
        perWeek: Math.round((total * 7) / data.windowDays),
        codeshare: [...new Set(list.flatMap((r) => r.cs))].toSorted(),
        from: list.map((r) => r.from).toSorted()[0],
        to: list.map((r) => r.to).toSorted().at(-1)!,
      };
    })
    .toSorted((a, b) => a.times[0].dep.localeCompare(b.times[0].dep) || a.code.localeCompare(b.code));
}

/** 這條航線每週幾班（所有航空公司加總） */
export const weeklyFlights = (key: string) => scheduledFlights(key).reduce((s, f) => s + f.perWeek, 0);

const DAYS_ZH = ["一", "二", "三", "四", "五", "六", "日"];
const DAYS_EN = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** 週幾飛：全部＝每天；否則「週一三五」／"Mon Wed Fri" */
export function daysLabel(days: boolean[], lang: "zh" | "en" | "ja" = "zh"): string {
  if (days.every(Boolean)) return lang === "zh" ? "每天" : lang === "ja" ? "毎日" : "Daily";
  const idx = days.flatMap((d, i) => (d ? [i] : []));
  if (lang === "en") return idx.map((i) => DAYS_EN[i]).join(" ");
  return `${lang === "ja" ? "" : "週"}${idx.map((i) => DAYS_ZH[i]).join("")}`;
}

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/**
 * 表定的實際飛行時間（分鐘），2026-12-12 路線頁「班表去程／回程」用（GSC：回程比去程多約 50 分鐘，「日本→台灣」字群 71 字）。
 * 每個班號最常見的起降時間（當地時間）換成同一時區再相減，取中位數（跟 japan-weather 的 scheduledMinutes 同一個算法，兩邊數字一致）。
 * 台灣→日本：日本快 1 小時，所以減 60；日本→台灣（toTaiwan＝true）加 60。跨午夜加一天。沒有直飛班次回 null。
 */
export function scheduledBlockMinutes(key: string, toTaiwan: boolean): number | null {
  const list = scheduledFlights(key)
    .map((f) => {
      let d = toMin(f.times[0].arr) - toMin(f.times[0].dep) + (toTaiwan ? 60 : -60);
      if (d <= 0) d += 1440;
      return d;
    })
    .filter((d) => d > 30 && d < 600)
    .toSorted((a, b) => a - b);
  if (list.length === 0) return null;
  const mid = Math.floor(list.length / 2);
  return list.length % 2 ? list[mid] : Math.round((list[mid - 1] + list[mid]) / 2);
}
