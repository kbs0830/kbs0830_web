import type { RawTrain } from "./crossing";

// 台鐵每日時刻表（政府資料開放平臺「鐵路時刻表」JSON）解析（2026-12-02）。純函式。
// 檔案格式見開發手冊：{ TrainInfos: [{ Train, CarClass, LineDir, Line, TimeInfos: [{ Station, Order, ARRTime, DEPTime }] }], UpdateTime }。
// 時間是 "HH:MM:SS"；跨午夜的班次，後半段的時間會回到 00:xx，這裡接著加 1440 分鐘。

export interface DayTimetable {
  /** 班表日期 YYYY-MM-DD */
  date: string;
  /** 台鐵檔案裡的 UpdateTime（台北時間，原樣字串） */
  updated: string;
  trains: RawTrain[];
}

interface RawStop {
  Station?: string;
  Order?: string;
  ARRTime?: string;
  DEPTime?: string;
}
interface RawInfo {
  Train?: string;
  CarClass?: string;
  LineDir?: string;
  Line?: string;
  TimeInfos?: RawStop[];
}

function minutes(s: string | undefined): number | null {
  const m = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(s ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) + Number(m[3] ?? 0) / 60 : null;
}

export function parseTimetable(json: unknown, date: string): DayTimetable {
  const root = json as { TrainInfos?: RawInfo[]; UpdateTime?: string } | null;
  if (!root || !Array.isArray(root.TrainInfos)) throw new Error("時刻表格式不對：沒有 TrainInfos");
  const trains: RawTrain[] = [];
  for (const t of root.TrainInfos) {
    if (!t.Train || !Array.isArray(t.TimeInfos)) continue;
    const infos = t.TimeInfos.toSorted((a, b) => Number(a.Order) - Number(b.Order));
    const stops: RawTrain["stops"] = [];
    let offset = 0;
    let prev = -Infinity;
    let ok = true;
    for (const s of infos) {
      let a = minutes(s.ARRTime);
      let d = minutes(s.DEPTime);
      if (!s.Station || a === null || d === null) {
        ok = false;
        break;
      }
      a += offset;
      if (a < prev - 360) {
        offset += 1440; // 跨午夜
        a += 1440;
      }
      d += offset;
      if (d < a - 360) {
        offset += 1440;
        d += 1440;
      }
      stops.push([s.Station, Math.max(a, prev === -Infinity ? a : prev), Math.max(d, a)]);
      prev = d;
    }
    if (!ok || stops.length < 2) continue;
    trains.push({ no: t.Train, cls: t.CarClass ?? "", dir: Number(t.LineDir) || 0, line: Number(t.Line) || 0, stops });
  }
  return { date, updated: root.UpdateTime ?? "", trains };
}
