import type { Model } from "./crossing";

// 台鐵即時誤點（TDX v3/Rail/TRA/TrainLiveBoard）的解析，以及把誤點套進表定時刻（2026-12-03）。純函式。
// TrainLiveBoard 一次回全線所有在跑的車：車次、目前所在（或剛離開）的車站代碼、狀態、誤點分鐘。
//   TrainStationStatus：0 進站中、1 在站上、2 已離站（StationID 是最後經過的站）。
// 推算方法：從那一站起，這班車之後每一站的到離站時間都加上目前誤點分鐘（假設誤點不再縮短也不再擴大，這是推算）；
// 已經過的站維持表定。誤點縮短（趕點）、臨時改點、不停靠站的提前通過都沒有反映。

export interface LiveTrain {
  no: string;
  /** 目前所在（或剛離開）的站，車站代碼 */
  station: string;
  /** 0 進站中、1 在站上、2 已離站 */
  status: 0 | 1 | 2;
  /** 誤點分鐘（≥0） */
  delay: number;
  /** 這筆資料的時間（ms） */
  at: number;
}
export interface LiveBoard {
  byNo: Map<string, LiveTrain>;
  /** TDX 的 UpdateTime（ms） */
  updatedAt: number;
  /** 來源更新間隔（秒） */
  interval: number;
}

interface RawBoard {
  UpdateTime?: string;
  SrcUpdateTime?: string;
  SrcUpdateInterval?: number;
  TrainLiveBoards?: { TrainNo?: string; StationID?: string; TrainStationStatus?: number; DelayTime?: number; UpdateTime?: string }[];
}

export function parseLiveBoard(json: unknown): LiveBoard {
  const root = json as RawBoard | null;
  if (!root || !Array.isArray(root.TrainLiveBoards)) throw new Error("TrainLiveBoard 格式不對");
  const updatedAt = Date.parse(root.SrcUpdateTime ?? root.UpdateTime ?? "");
  if (Number.isNaN(updatedAt)) throw new Error("TrainLiveBoard 沒有更新時間");
  const byNo = new Map<string, LiveTrain>();
  for (const t of root.TrainLiveBoards) {
    if (!t.TrainNo || !t.StationID) continue;
    const no = t.TrainNo.replace(/^0+(?=\d)/, "");
    const status = t.TrainStationStatus === 0 || t.TrainStationStatus === 1 ? t.TrainStationStatus : 2;
    const at = Date.parse(t.UpdateTime ?? "");
    byNo.set(no, { no, station: t.StationID, status, delay: Math.max(0, Number(t.DelayTime) || 0), at: Number.isNaN(at) ? updatedAt : at });
  }
  return { byNo, updatedAt, interval: root.SrcUpdateInterval ?? 60 };
}

/** 即時資料太舊（超過這麼久沒更新）就不採用，照表定 */
export const LIVE_MAX_AGE_MS = 10 * 60_000;

/** 這班車在即時看板的位置對應到 model 的第幾站；找不到（信號站、不同路線）回 -1 */
export function liveIndex(m: Model, l: LiveTrain): number {
  return m.nodes.indexOf(l.station);
}

/** 把誤點套進一班車：從目前那站起往後都加上 delay。nowMin＝今天 0 點起的分鐘，用來擋「車次一樣但不是這一趟」（午夜前後） */
export function applyDelay(m: Model, l: LiveTrain, nowMin: number): Model | null {
  const k = liveIndex(m, l);
  if (k < 0) return null;
  // 這一趟必須在跑：表定時間跟現在差太多（例如昨晚那班的看板資料對上今天凌晨同車次）就不套
  if (nowMin < m.start - 30 - l.delay || nowMin > m.end + l.delay + 30) return null;
  const d = l.delay;
  const arr = m.arr.map((t, i) => (i >= k ? t + d : t));
  const dep = m.dep.map((t, i) => (i >= k ? t + d : t));
  return { ...m, arr, dep, start: dep[0], end: arr.at(-1)!, delay: d };
}

/** 全部班次套上即時誤點。回傳新的 models 與套用了幾班（沒在看板上的車照表定） */
export function applyLive(models: readonly Model[], board: LiveBoard, nowMin: number): { models: Model[]; applied: number } {
  let applied = 0;
  const out = models.map((m) => {
    const l = board.byNo.get(m.no);
    if (!l) return m;
    const a = applyDelay(m, l, nowMin);
    if (!a) return m;
    applied++;
    return a;
  });
  return { models: out, applied };
}
