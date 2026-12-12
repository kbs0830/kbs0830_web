// 台灣假日 × 日本連休對照（2026-12-02，流量研究 #12）：回答「幾月去日本人比較少」。
// 不是主觀說法：只用假日資料推——某個月裡，日本連休（3 天以上，含年末年始）、お盆（約 8/13～16）、台灣連假（3 天以上）
// 涵蓋了幾天，天數越多代表「日本人出遊多」或「台灣人出國多」，機票、住宿、景點人潮越擠。實際人潮還受賞櫻、紅葉、學校假期、活動影響，這裡沒算。
// 日本：照 features/jp-holidays/lib/jp-holidays.ts（祝日法規則，內閣府公布的日期對照過）。
// 台灣：行政院人事行政總處公布的辦公日曆。2027 年（民國 116 年）已於 2026-05-21 公布；2026-12-10 已逐日對過官方辦公日曆原文
// （features/leave-planner/lib/tw-calendar.ts 記著來源，planner.test.ts 守著 TW_LONG 跟它一致）；其他年份還沒收錄，沒資料就只算日本。
// 官方來源：https://www.dgpa.gov.tw/ （人事行政總處）。要加新年份就在 TW_LONG 補一筆，測試會檢查天數。
import { addDays, longWeekends, supportedYear, type LongWeekend } from "@/features/jp-holidays/lib/jp-holidays";

export interface TwLong {
  start: string;
  end: string;
  days: number;
  name: readonly [zh: string, en: string, ja: string];
}

const t = (start: string, end: string, days: number, name: TwLong["name"]): TwLong => ({ start, end, days, name });

export const TW_LONG: Record<number, TwLong[]> = {
  2027: [
    t("2027-01-01", "2027-01-03", 3, ["開國紀念日", "Founding Day", "中華民国開国記念日"]),
    t("2027-02-04", "2027-02-10", 7, ["農曆春節", "Lunar New Year", "旧正月（春節）"]),
    t("2027-02-27", "2027-03-01", 3, ["和平紀念日", "Peace Memorial Day (228)", "和平記念日"]),
    t("2027-04-03", "2027-04-06", 4, ["兒童節＋清明節", "Children's Day + Tomb Sweeping Day", "児童節・清明節"]),
    t("2027-04-30", "2027-05-02", 3, ["勞動節", "Labor Day", "労働節"]),
    t("2027-10-09", "2027-10-11", 3, ["國慶日", "National Day", "国慶節"]),
    t("2027-10-23", "2027-10-25", 3, ["光復節", "Retrocession Day", "台湾光復節"]),
    t("2027-12-24", "2027-12-26", 3, ["行憲紀念日", "Constitution Day", "行憲記念日"]),
    t("2027-12-31", "2028-01-02", 3, ["開國紀念日（跨年）", "Founding Day (into 2028)", "開国記念日（年またぎ）"]),
  ],
};

export const hasTwData = (year: number) => year in TW_LONG;
export const TW_SOURCE = { label: "行政院人事行政總處：政府行政機關辦公日曆表", url: "https://www.dgpa.gov.tw/" } as const;
export const CAO_SOURCE = { label: "内閣府：「国民の祝日」について", url: "https://www8.cao.go.jp/chosei/shukujitsu/gaiyou.html" } as const;

/** お盆休み（約 8/13～16）：法定假日不是，但多數公司放，旅行規劃上算人潮。 */
export const OBON = (year: number) => ({ start: `${year}-08-13`, end: `${year}-08-16` });

const range = (start: string, end: string) => {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
};

/** 這一年用得到的日本連休：含前一年 12/29 起跨進這一年的年末年始（lib 的 longWeekends 只算在起點那年） */
function jpLong(year: number): LongWeekend[] {
  const prev = supportedYear(year - 1) ? longWeekends(year - 1).filter((l) => l.end.startsWith(String(year))) : [];
  return [...prev, ...longWeekends(year)];
}

export interface Overlap {
  jp: LongWeekend;
  tw: TwLong;
  from: string;
  to: string;
  days: number;
}

/** 日本連休跟台灣連假重疊（至少 1 天）的組合 */
export function overlaps(year: number): Overlap[] {
  const tw = TW_LONG[year];
  if (!tw || !supportedYear(year)) return [];
  const out: Overlap[] = [];
  for (const jp of jpLong(year))
    for (const x of tw) {
      const from = jp.start > x.start ? jp.start : x.start;
      const to = jp.end < x.end ? jp.end : x.end;
      if (from <= to) out.push({ jp, tw: x, from, to, days: range(from, to).length });
    }
  return out;
}

export type Crowd = "low" | "mid" | "high";
export interface MonthCrowd {
  month: number;
  /** 日本連休＋お盆涵蓋的天數 */
  jpDays: number;
  /** 台灣連假涵蓋的天數（沒資料時 0） */
  twDays: number;
  /** 兩邊同時放假的天數 */
  bothDays: number;
  /** 兩邊聯集的天數 */
  busyDays: number;
  level: Crowd;
  /** 這個月被算進去的日本連休／お盆名稱（日文原名，お盆 = "お盆"） */
  jpSources: string[];
  /** 這個月被算進去的台灣連假名稱（zh／en／ja） */
  twSources: TwLong["name"][];
}

/** 擁擠度門檻（聯集天數）：0～3 天＝少、4～8 天＝中、9 天以上＝多。 */
export const crowdLevel = (busy: number): Crowd => (busy <= 3 ? "low" : busy <= 8 ? "mid" : "high");

/** 每個月的擁擠度。year 要在 2022–2099；沒有台灣資料就只算日本（twKnown 回 false） */
export function crowdByMonth(year: number): { months: MonthCrowd[]; twKnown: boolean } {
  const jp = new Set<string>();
  for (const l of jpLong(year)) for (const d of range(l.start, l.end)) jp.add(d);
  const ob = OBON(year);
  for (const d of range(ob.start, ob.end)) jp.add(d);
  const tw = new Set<string>();
  for (const x of TW_LONG[year] ?? []) for (const d of range(x.start, x.end)) tw.add(d);
  const months: MonthCrowd[] = [];
  for (let m = 1; m <= 12; m++) {
    const key = `${year}-${String(m).padStart(2, "0")}`;
    const inM = (s: Set<string>) => [...s].filter((d) => d.startsWith(key));
    const j = inM(jp);
    const w = inM(tw);
    const both = j.filter((d) => tw.has(d)).length;
    const busy = new Set([...j, ...w]).size;
    const jpSources = new Set<string>();
    for (const l of jpLong(year)) {
      if (range(l.start, l.end).some((d) => d.startsWith(key))) for (const n of l.names) jpSources.add(n);
    }
    if (j.some((d) => d >= ob.start && d <= ob.end)) jpSources.add("お盆");
    const twSources = (TW_LONG[year] ?? []).filter((x) => range(x.start, x.end).some((d) => d.startsWith(key))).map((x) => x.name);
    months.push({ month: m, jpDays: j.length, twDays: w.length, bothDays: both, busyDays: busy, level: crowdLevel(busy), jpSources: [...jpSources], twSources });
  }
  return { months, twKnown: hasTwData(year) };
}
