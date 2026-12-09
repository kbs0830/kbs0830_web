// 高鐵剩餘座位（2026-12-03）：TDX「高鐵 即時剩餘座位狀態」（/v2/Rail/THSR/AvailableSeatStatusList/{起站}）。
// 官方端點一次回「從這一站出發的班次」，每班列出後面每一站的標準車廂、商務車廂是否還有位：O＝尚有座位、L＝座位有限、X＝已無座位。
// 注意：沒有日期欄位（只反映「現在」開放訂位的班次）、沒有自由座資料；沒列出的班次＝官方端點沒回，不代表客滿。
export type SeatStatus = "O" | "L" | "X";
/** 站序（0＝南港…11＝左營，跟 timetable.json 的 stops 一致）→ TDX StationID */
export const STATION_IDS = ["0990", "1000", "1010", "1020", "1030", "1035", "1040", "1043", "1047", "1050", "1060", "1070"] as const;
export const stationIdAt = (idx: number) => STATION_IDS[idx];

export interface SeatRow {
  no: number;
  /** 起站出發 HH:MM */
  dep: string;
  std: SeatStatus;
  biz: SeatStatus;
}
export interface SeatAnswer {
  /** TDX 資料更新時間（ISO，+08:00） */
  updated: string;
  trains: SeatRow[];
}

interface Raw {
  UpdateTime?: string;
  AvailableSeats?: {
    TrainNo: string;
    DepartureTime: string;
    StopStations?: { StationID: string; StandardSeatStatus: string; BusinessSeatStatus: string }[];
  }[];
}
const isStatus = (s: unknown): s is SeatStatus => s === "O" || s === "L" || s === "X";

/** 把「起站」的回應整理成「到 toId」的每班座位；到不了 toId 的班次丟掉。格式不對的班次略過，整份壞掉丟例外 */
export function seatsTo(raw: unknown, toId: string): SeatAnswer {
  const r = raw as Raw;
  if (!r || !Array.isArray(r.AvailableSeats) || typeof r.UpdateTime !== "string") throw new Error("TDX 剩餘座位回應格式不對");
  const trains: SeatRow[] = [];
  for (const t of r.AvailableSeats) {
    const s = t.StopStations?.find((x) => x.StationID === toId);
    const no = Number(t.TrainNo);
    if (!s || !Number.isInteger(no) || !/^\d{2}:\d{2}$/.test(t.DepartureTime) || !isStatus(s.StandardSeatStatus) || !isStatus(s.BusinessSeatStatus)) continue;
    trains.push({ no, dep: t.DepartureTime, std: s.StandardSeatStatus, biz: s.BusinessSeatStatus });
  }
  trains.sort((a, b) => a.dep.localeCompare(b.dep) || a.no - b.no);
  return { updated: r.UpdateTime, trains };
}
