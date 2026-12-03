import type { Name } from "./crossing-answer";
import type { BoardRow, RunningTrain, TrainLive } from "./live-answer";

// /api/tra/live 回的 JSON 形狀（2026-12-03 從 TraLive.tsx 搬出來：結論句模板、畫面、測試共用）。只有型別，沒有程式。
export type LiveMeta = { date: string; live: boolean; dataTime: number | null; stale: boolean; scheduleStale: boolean; nowMin: number };
export type LiveTrainResp = LiveMeta & TrainLive & { train: { no: string; clsName: Name; group: string; origin: Name; dest: Name; delay?: number } };
export type LiveStationResp = LiveMeta & { station: Name; rows: BoardRow[] };
export type LiveListResp = LiveMeta & { trains: RunningTrain[] };
