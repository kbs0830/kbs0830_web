import type { RouteEvent } from "./route-events";

// 台日直飛航線變化：client 與 server 都能用的小東西（不 import 機場名稱表、航空公司表，免得拖進瀏覽器的 bundle）

export type ChangeKind = "start" | "stop" | "increase" | "decrease";
export type Counts = Record<ChangeKind, number>;
/** 給畫面用的事件：server 先把中文名稱與白話句子算好 */
export type EventView = RouteEvent & { text: string; twName: string; jpName: string };

export const KIND_ORDER: ChangeKind[] = ["start", "stop", "increase", "decrease"];
export const KIND_LABEL: Record<ChangeKind, string> = { start: "新開", stop: "停飛", increase: "加班", decrease: "減班" };
/** 每種變化的圖示符號（圖上也有文字，符號只是輔助） */
export const KIND_MARK: Record<ChangeKind, string> = { start: "＋", stop: "－", increase: "▲", decrease: "▼" };

export const countKinds = (events: readonly { kind: ChangeKind }[]): Counts => {
  const c: Counts = { start: 0, stop: 0, increase: 0, decrease: 0 };
  for (const e of events) c[e.kind]++;
  return c;
};

/** 2026-12-28 → 12/28 */
export const mdOf = (iso: string): string => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;

/** 週一 → 當週週日（用 UTC 算，不受瀏覽器時區影響） */
export function weekEnd(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 6);
  return d.toISOString().slice(0, 10);
}

/** 「12/28～1/3」 */
export const weekRange = (iso: string): string => `${mdOf(iso)}～${mdOf(weekEnd(iso))}`;
