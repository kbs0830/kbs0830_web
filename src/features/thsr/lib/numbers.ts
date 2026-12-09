import type { Dir, Train } from "./overtaking";
import { TRAINS } from "./timetable";

// 高鐵車次編號的規律（2026-12-02）。全部是「對照時刻表資料觀察到的」，高鐵沒有公開完整的編號規則（查過官網與新聞，沒找到），
// 所以頁面一律寫「依 X 年 X 月時刻表觀察」；numbers.test.ts 會逐條驗證，時刻表換新後規律對不上，測試就會失敗、要回頭改文字。

export function dirOfNumber(no: number): Dir {
  return no % 2 === 1 ? "S" : "N";
}

/** 車次的「系列」：百位以上的數字＋xx，例如 803 → "8xx"、1202 → "12xx" */
export function seriesKey(no: number): string {
  return `${Math.floor(no / 100)}xx`;
}

export interface Series {
  key: string;
  /** 車次位數（3 或 4） */
  digits: number;
  count: number;
  minStops: number;
  maxStops: number;
  /** 其中「只在特定星期行駛」的班數 */
  restricted: number;
  /** 起訖站組合（站序 [起, 訖]，南港＝0），不分方向、小的在前 */
  routes: [number, number][];
  nos: number[];
}

function groupBy(trains: readonly Train[]): Series[] {
  const m = new Map<string, Train[]>();
  for (const t of trains) {
    const k = seriesKey(t.no);
    m.set(k, [...(m.get(k) ?? []), t]);
  }
  return [...m.entries()]
    .map(([key, ts]) => {
      const stops = ts.map((t) => t.stops.length);
      const routes = new Map<string, [number, number]>();
      for (const t of ts) {
        const a = t.stops[0][0];
        const b = t.stops[t.stops.length - 1][0];
        const r: [number, number] = [Math.min(a, b), Math.max(a, b)];
        routes.set(r.join("-"), r);
      }
      return {
        key,
        digits: String(ts[0].no).length,
        count: ts.length,
        minStops: Math.min(...stops),
        maxStops: Math.max(...stops),
        restricted: ts.filter((t) => t.days !== null).length,
        routes: [...routes.values()].toSorted((x, y) => x[0] - y[0] || x[1] - y[1]),
        nos: ts.map((t) => t.no).toSorted((x, y) => x - y),
      };
    })
    .toSorted((a, b) => a.digits - b.digits || parseInt(a.key) - parseInt(b.key));
}

export const SERIES: readonly Series[] = groupBy(TRAINS);

export interface Rules {
  total: number;
  southOdd: { n: number; of: number };
  northEven: { n: number; of: number };
  threeDigit: { total: number; restricted: number };
  fourDigit: { total: number; restricted: number };
}

export function rules(trains: readonly Train[] = TRAINS): Rules {
  const south = trains.filter((t) => t.dir === "S");
  const north = trains.filter((t) => t.dir === "N");
  const three = trains.filter((t) => t.no < 1000);
  const four = trains.filter((t) => t.no >= 1000);
  return {
    total: trains.length,
    southOdd: { n: south.filter((t) => t.no % 2 === 1).length, of: south.length },
    northEven: { n: north.filter((t) => t.no % 2 === 0).length, of: north.length },
    threeDigit: { total: three.length, restricted: three.filter((t) => t.days !== null).length },
    fourDigit: { total: four.length, restricted: four.filter((t) => t.days !== null).length },
  };
}

export type Decoded =
  | { kind: "invalid" }
  | { kind: "found"; train: Train; series: Series }
  | { kind: "unknown"; dir: Dir; digits: number };

/** 輸入車次 → 解讀。0 或超過 4 位數視為無效；時刻表裡沒有的車次只能依奇偶判方向 */
export function decodeTrainNumber(input: string): Decoded {
  const s = input.trim();
  if (!/^\d{1,4}$/.test(s)) return { kind: "invalid" };
  const no = Number(s);
  if (no === 0) return { kind: "invalid" };
  const train = TRAINS.find((t) => t.no === no);
  if (train) return { kind: "found", train, series: SERIES.find((x) => x.key === seriesKey(no))! };
  return { kind: "unknown", dir: dirOfNumber(no), digits: s.length };
}
