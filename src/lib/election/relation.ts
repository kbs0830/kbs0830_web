import { refView, winnerOf } from "./model";
import { partyColor } from "./palette";
import { popAt, popMetric, snapFor, type PopMetricId } from "./pop";
import { electionDate, recAt, refAt, unitName, type Data, type State } from "./view";

// 「人口與結果的關係」散布圖的資料：每個鄉鎮市區一個點，橫軸是人口指標（65 歲以上占比等），縱軸是選舉結果。
// 純函式，不碰 DOM；單元測試在 relation.test.ts。

export type YId = "turnout" | "dpp" | "kmt" | "agree";
export const Y_LABEL: Record<YId, string> = { turnout: "投票率", dpp: "民進黨得票率", kmt: "國民黨得票率", agree: "同意率" };
const PARTY_OF: Partial<Record<YId, string>> = { dpp: "民主進步黨", kmt: "中國國民黨" };

/** 這個資料集可以拿來當縱軸的指標。村里長的政黨欄是「當選里長數」不是得票，所以只放投票率。 */
export function yCandidates(ds: State["ds"]): YId[] {
  if (ds === "R") return ["turnout", "agree"];
  if (ds === "V") return ["turnout"];
  return ["turnout", "dpp", "kmt"];
}

export interface Pt {
  /** "縣市/鄉鎮鍵" */
  id: string;
  name: string;
  x: number;
  y: number;
  /** 戶籍人口（點的大小） */
  pop: number;
  /** 第一名政黨的顏色（公投：同意較多＝綠、不同意較多＝褐） */
  color: string;
}

export interface Built {
  /** 用的人口快照月；null＝這一屆沒有人口資料（2018 年前） */
  snap: string | null;
  points: Pt[];
}

/** 一個鄉鎮在這一屆的縱軸值；缺資料（沒這個政黨、沒投票率）回 null */
function yValue(s: State, data: Data, county: string, k: string, y: YId): { v: number; color: string } | null {
  if (s.ds === "R") {
    const rr = data.ref ? refAt(data.ref, s.kase, county, k) : undefined;
    if (!rr) return null;
    const v = refView(rr);
    const val = y === "agree" ? v.ag : v.to;
    return val == null ? null : { v: val, color: v.ag >= 50 ? "var(--election-yes)" : "var(--election-no)" };
  }
  const ds = data.ds;
  const r = ds ? recAt(ds, s.cyc, county, k) : undefined;
  if (!ds || !r) return null;
  const color = partyColor(ds.parties[winnerOf(r)[1]] ?? "", ds.colors);
  if (y === "turnout") return r[2] == null ? null : { v: r[2], color };
  const want = PARTY_OF[y];
  // 記錄只留前三名；這個政黨不在前三名就沒有數字（不補 0，補了會把相關係數拉歪）
  const c = r[0].find((x) => ds.parties[x[1]] === want);
  return c ? { v: c[2], color } : null;
}

/** 目前這一屆（縣市層級選了某縣市就只畫那個縣市的鄉鎮，否則全台）的散布點 */
export function buildPoints(s: State, data: Data, x: PopMetricId, y: YId): Built {
  const pop = data.pop;
  if (!pop) return { snap: null, points: [] };
  const snap = snapFor(pop, electionDate(s, data.ds));
  if (!snap) return { snap: null, points: [] };
  const xm = popMetric(x);
  const points: Pt[] = [];
  for (const county of s.county ? [s.county] : Object.keys(pop.town)) {
    for (const k of Object.keys(pop.town[county] ?? {})) {
      const pr = popAt(pop, snap, county, k);
      const yy = yValue(s, data, county, k, y);
      if (!pr || !yy) continue;
      points.push({ id: `${county}/${k}`, name: `${county}${unitName(data, county, k)}`, x: xm.value(pr), y: yy.v, pop: pr[0], color: yy.color });
    }
  }
  return { snap, points };
}

/** 至少幾個點才畫：全台 368 個鄉鎮市區要 20 個以上；只看一個縣市時鄉鎮本來就少，5 個以上 */
export const minPoints = (s: Pick<State, "county">) => (s.county ? 5 : 20);

/** 這一屆能畫的縱軸（點數夠才算），順序同 yCandidates */
export function availableY(s: State, data: Data, x: PopMetricId): YId[] {
  return yCandidates(s.ds).filter((y) => buildPoints(s, data, x, y).points.length >= minPoints(s));
}
