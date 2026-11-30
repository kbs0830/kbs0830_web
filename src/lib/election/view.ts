import { countyLabel, dsDef, indepOf, NO_LABEL, pvOf, refTotal, refView, TURNOUT_RANGE, VILLAGE_HI, VILLAGE_LABEL, villageOf, villageValue, winnerOf } from "./model";
import { agreeFill, NO_DATA_FILL, partyColor, partyShort, seqFill, shadeFill } from "./palette";
import { popAt, popMetric, snapFor, snapLabel, type PopData } from "./pop";
import type { CountyGeo, DsId, NominalNotes, PartyDs, Rec, RefData, RefRec, TownGeo, ViewBox } from "./types";

// 把「現在選了什麼」（State）＋已載入的資料（Data）變成地圖上每個單位的顏色、提示文字、圖例。
// 純函式：資料進、畫面要的東西出，不碰 React 與 DOM。

export interface State {
  ds: DsId;
  /** 公投：投票日；其他：輪次鍵 */
  cyc: string;
  /** 公投：案件鍵（"2018-11-24#10"） */
  kase: string;
  metric: string;
  flip: boolean;
  /** 進到哪個縣市的鄉鎮地圖；null＝全台縣市 */
  county: string | null;
  sel: string | null;
}

export interface Data {
  /** 縣市長、總統、立委、議員、村里長 */
  ds: PartyDs | null;
  ref: RefData | null;
  county: CountyGeo;
  town: TownGeo | null;
  /** 縣市長「名義換黨」的說明：{輪次: {縣市: 說明}}（只有縣市層級那張圖用） */
  nominal: NominalNotes;
  /** 戶籍人口結構（public/election/pop.json）；還沒載入是 null */
  pop: PopData | null;
}

/** 這一屆（或這個公投日）的投票日；人口快照就是「投票日前最後一個月底」 */
export const electionDate = (s: Pick<State, "ds" | "cyc">, ds: PartyDs | null): string | undefined => (s.ds === "R" ? s.cyc : ds?.dates[s.cyc]);

/** 這一輪、這個縣市層級的地圖上，哪些縣市只是「登記的政黨欄改變」（資料在 election-analysis 的 config/notes.json，不寫死年份） */
export const nominalOf = (data: Pick<Data, "nominal">, s: Pick<State, "ds" | "cyc" | "county">): Record<string, string> => (s.ds === "M" && !s.county ? (data.nominal[s.cyc] ?? {}) : {});

export const isRef = (s: Pick<State, "ds">) => s.ds === "R";

/** 上一輪（公投沒有「上一屆」的概念） */
export function prevCycle(d: PartyDs | null, s: State): string | null {
  if (!d || isRef(s)) return null;
  const i = d.cycles.indexOf(s.cyc);
  return i > 0 ? d.cycles[i - 1] : null;
}

export const recAt = (d: PartyDs, cyc: string, county: string | null, k: string): Rec | undefined => (county ? d.town[county]?.[cyc]?.[k] : d.nat[cyc]?.[k]);
export const refAt = (r: RefData, kase: string, county: string | null, k: string): RefRec | undefined => (county ? r.town[county]?.[kase]?.[k] : r.nat[kase]?.[k]);

export function unitName(data: Data, county: string | null, k: string): string {
  if (!county) return k;
  const tn = (data.ref?.tname ?? data.ds?.tname)?.[`${county}/${k}`];
  return tn ?? data.town?.town[county]?.t[k]?.n ?? k;
}

export interface UnitView {
  k: string;
  name: string;
  d: string;
  /** 標籤位置 */
  a: [number, number];
  /** 鄉鎮地圖：多邊形最大一塊的寬，決定要不要放標籤 */
  w: number | null;
  fill: string;
  /** 顏色淡到要用深色字 */
  weak: boolean;
  nodata: boolean;
  /** 與上一屆不同黨 */
  flip: boolean;
  /** 只是登記的政黨欄改變（不是陣營真的翻轉） */
  nominal: boolean;
  tip: string;
  showLabel: boolean;
  label: string;
}

export type Legend =
  | { kind: "parties"; items: { label: string; color: string; n: number }[]; gold: boolean }
  | { kind: "yesno"; yes: number; no: number }
  | { kind: "gradient"; title: string; lo: string; hi: string };

export interface MapView {
  vb: ViewBox;
  units: UnitView[];
  legend: Legend;
  note: string;
  nodata: number;
}

const f1 = (x: number) => x.toFixed(1);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const WEAK_K = 0.55;

export function buildMap(s: State, data: Data): MapView | null {
  const geoItems = s.county ? data.town?.town[s.county] : null;
  if (s.county && !geoItems) return null; // 鄉鎮界還沒載入
  const vb = s.county ? (geoItems as NonNullable<typeof geoItems>).vb : data.county.vb;
  const raw: Record<string, { d: string; a: [number, number]; w?: number }> = s.county ? (geoItems as NonNullable<typeof geoItems>).t : data.county.county;
  const def = dsDef(s.ds);
  const ds = data.ds;
  const parties = ds?.parties ?? [];
  const color = (p: number) => partyColor(parties[p] ?? "", ds?.colors);
  const pname = (p: number) => partyShort(parties[p] ?? "");
  const prev = prevCycle(ds, s);
  const [tLo, tHi] = TURNOUT_RANGE[s.ds];
  const counts = new Map<number, number>();
  let yes = 0;
  let no = 0;
  let nodata = 0;

  const nomMap = nominalOf(data, s);
  // 人口圖層：這一屆投票日前最後一個月底的戶籍人口；2018 年前沒有（戶政司月資料從 2018 年起）
  const aging = s.metric === "aging";
  const popSnap = aging && data.pop ? snapFor(data.pop, electionDate(s, ds)) : null;
  const pm = popMetric("aging");
  const [pLo, pHi] = pm.range;
  const units: UnitView[] = Object.entries(raw).map(([k, g]) => {
    const name = unitName(data, s.county, k);
    let fill = NO_DATA_FILL;
    let weak = false;
    let isNo = false;
    let tip = `${name}：無可比資料`;
    let flip = false;
    let nominal = false;

    if (aging) {
      const pr = popSnap && data.pop ? popAt(data.pop, popSnap, s.county, k) : undefined;
      if (!pr) isNo = true;
      else {
        const v = pm.value(pr);
        const kk = clamp01((v - pLo) / (pHi - pLo));
        fill = seqFill(kk);
        weak = kk < WEAK_K;
        tip = `${name}：65 歲以上占 ${f1(v)}%（${popSnap ? snapLabel(popSnap) : ""}）`;
      }
      if (s.flip && prev && ds) {
        const cur = recAt(ds, s.cyc, s.county, k);
        const old = recAt(ds, prev, s.county, k);
        flip = !!cur && !!old && winnerOf(cur)[1] !== winnerOf(old)[1];
        nominal = flip && k in nomMap;
      }
    } else if (isRef(s) && data.ref) {
      const rr = refAt(data.ref, s.kase, s.county, k);
      if (!rr) isNo = true;
      else {
        const v = refView(rr);
        if (s.metric === "agree") {
          fill = agreeFill(v.ag);
          weak = Math.abs(v.ag - 50) < 15;
          if (v.ag >= 50) yes++;
          else no++;
          tip = `${name}：同意 ${f1(v.ag)}% / 不同意 ${f1(100 - v.ag)}%`;
        } else if (s.metric === "turnout") {
          if (v.to == null) isNo = true;
          else {
            const kk = clamp01((v.to - tLo) / (tHi - tLo));
            fill = seqFill(kk);
            weak = kk < WEAK_K;
            tip = `${name}：投票率 ${f1(v.to)}%`;
          }
        } else if (v.th == null) isNo = true;
        else {
          const kk = clamp01(v.th / 50);
          fill = seqFill(kk);
          weak = kk < WEAK_K;
          tip = `${name}：同意票占選舉人 ${f1(v.th)}%`;
        }
      }
    } else if (ds) {
      const r = recAt(ds, s.cyc, s.county, k);
      if (!r) isNo = true;
      else {
        const w = winnerOf(r);
        if (s.metric === "party") {
          fill = shadeFill(color(w[1]), r[1]);
          weak = r[1] <= 10;
          counts.set(w[1], (counts.get(w[1]) ?? 0) + 1);
          tip = def.partyOnly ? `${name}：${pname(w[1])} ${f1(w[2])}%${s.ds === "C" ? "（議員得票）" : ""}` : `${name}：${w[0]}（${pname(w[1])}）${f1(w[2])}%`;
        } else if (s.metric === "indep") {
          const kk = clamp01(indepOf(r) / 60);
          fill = seqFill(kk);
          weak = kk < WEAK_K;
          tip = `${name}：無黨籍${s.ds === "L" ? "區域立委" : "議員"}得票 ${f1(indepOf(r))}%`;
        } else if (s.metric === "pv") {
          const q = pvOf(r);
          if (!q) isNo = true;
          else {
            fill = shadeFill(color(q[0][0][1]), q[1]);
            weak = q[1] <= 10;
            counts.set(q[0][0][1], (counts.get(q[0][0][1]) ?? 0) + 1);
            tip = `${name}：政黨票 ${pname(q[0][0][1])} ${f1(q[0][0][2])}%`;
          }
        } else if (s.ds === "V" && VILLAGE_HI[s.metric]) {
          const v = villageValue(s.metric, r);
          const kk = clamp01(v / VILLAGE_HI[s.metric]);
          fill = seqFill(kk);
          weak = kk < WEAK_K;
          tip = `${name}：${VILLAGE_LABEL[s.metric]} ${f1(v)}%（${villageOf(r)[0]} 個村里）`;
        } else if (r[2] == null) isNo = true;
        else {
          const kk = clamp01((r[2] - tLo) / (tHi - tLo));
          fill = seqFill(kk);
          weak = kk < WEAK_K;
          tip = `${name}：投票率 ${f1(r[2])}%`;
        }
        if (s.flip && prev) {
          const pr = recAt(ds, prev, s.county, k);
          flip = !!pr && winnerOf(pr)[1] !== w[1];
          nominal = flip && k in nomMap;
        }
      }
    }
    if (isNo) nodata++;
    const showLabel = !isNo && (s.county ? (g.w ?? 0) > vb[2] * 0.07 : !NO_LABEL.has(k));
    return { k, name, d: g.d, a: g.a, w: g.w ?? null, fill: isNo ? NO_DATA_FILL : fill, weak, nodata: isNo, flip, nominal, tip: isNo ? `${name}：無可比資料` : tip, showLabel, label: s.county ? name : countyLabel(k) };
  });

  const { legend, note } = describe(s, data, counts, yes, no, nodata, prev !== null, popSnap);
  return { vb, units, legend, note, nodata };
}

function describe(s: State, data: Data, counts: Map<number, number>, yes: number, no: number, nodata: number, hasPrev: boolean, popSnap: string | null): { legend: Legend; note: string } {
  const unit = s.county ? "鄉鎮市區" : "縣市";
  const [tLo, tHi] = TURNOUT_RANGE[s.ds];
  const parties = data.ds?.parties ?? [];
  let legend: Legend;
  let note = "";

  if (s.metric === "aging") {
    const [lo, hi] = popMetric("aging").range;
    legend = { kind: "gradient", title: "65 歲以上占比", lo: `${lo}%`, hi: `${hi}%` };
    note = popSnap
      ? `戶籍人口（登記在那裡的人，不是實際住在那裡的人），${snapLabel(popSnap)}＝投票日前最後一個月底；圖例由淡到濃＝65 歲以上占比由低到高。全台的占比逐年上升，所以不同年份用同一把色階，早年整體會比較淡。`
      : "戶政司的月資料從 2018 年起，這一屆（這個投票日）沒有可對照的人口資料。";
  } else if (isRef(s) && data.ref) {
    const c = data.ref.cases.find((x) => x.k === s.kase);
    const nat = data.ref.nat[s.kase];
    const [a, d, e, b] = refTotal(Object.values(nat ?? {}));
    if (s.metric === "agree") {
      legend = { kind: "yesno", yes, no };
      note = "顏色越深＝同意（或不同意）領先越多；左右各到 80%／20%。";
    } else if (s.metric === "turnout") legend = { kind: "gradient", title: "投票率", lo: `${tLo}%`, hi: `${tHi}%` };
    else {
      legend = { kind: "gradient", title: "同意票占選舉人", lo: "0%", hi: "50%" };
      note = "通過門檻因年代與案件類型而異（例如修憲複決要同意票過選舉人半數），結果以中選會公告為準。";
    }
    note = `全台：同意 ${f1((a / (a + d)) * 100)}%、不同意 ${f1((d / (a + d)) * 100)}%，投票率 ${f1((b / e) * 100)}%，同意票占選舉人 ${f1((a / e) * 100)}%，中選會公告：${c?.res === "Y" ? "通過" : "不通過"}。 ${note}`;
  } else if (s.metric === "party" || s.metric === "pv") {
    const items = [...counts.entries()]
      .toSorted((x, y) => y[1] - x[1])
      .map(([p, n]) => ({ label: partyShort(parties[p] ?? ""), color: partyColor(parties[p] ?? "", data.ds?.colors), n }));
    legend = { kind: "parties", items, gold: s.flip && hasPrev };
    note = `圖例數字＝${unit}數；顏色越深＝第一名領先第二名越多。`;
    if (s.ds === "L" && s.metric === "party") note = `區域立委：該地區所有選區的候選人得票依政黨加總；無黨籍不參與排名（占比另列）。選區不等於行政區，這是「各政黨在這個地區拿到多少區域票」。圖例數字＝${unit}數。`;
    if (s.ds === "L" && s.metric === "pv") note = `不分區政黨票（2008 年起的兩票制，另一張選票）：該地區得票最多的政黨；2008 前沒有。圖例數字＝${unit}數。`;
    if (s.ds === "C") note = `最大政黨＝議員得票最多的政黨（只計區域議員；無黨籍不是一個政黨，不參與排名，占比另列在明細）；顏色越深＝領先第二大政黨越多。圖例數字＝${unit}數。`;
    if (s.ds === "V") note = `最多里長政黨＝當選里長所屬政黨最多的政黨（無黨籍不是一個政黨，不參與排名）；顏色越深＝領先第二名的里長數占比越高。圖例數字＝${unit}數。`;
  } else if (s.ds === "V" && VILLAGE_HI[s.metric]) {
    legend = { kind: "gradient", title: VILLAGE_LABEL[s.metric], lo: "0%", hi: `${VILLAGE_HI[s.metric]}%` };
    note = "一個村里一場選舉；占比＝該地區所有村里當選人中的比例。";
  } else if (s.metric === "indep") legend = { kind: "gradient", title: s.ds === "L" ? "無黨籍區域立委得票占比" : "無黨籍議員得票占比", lo: "0%", hi: "60%" };
  else legend = { kind: "gradient", title: "投票率", lo: `${tLo}%`, hi: `${tHi}%` };

  if (nodata && s.metric === "aging") note = `灰色＝沒有人口資料。 ${note}`;
  else if (nodata) note = `灰色＝${s.ds === "M" ? "該屆邊界與現行不同（縣市合併前）或沒有資料，不比較" : s.ds === "C" ? "該屆邊界與現行不同（縣市合併前）或沒有資料" : "沒有資料"}。 ${note}`;
  const nom = Object.keys(nominalOf(data, s));
  if (s.flip && nom.length) note += ` 虛線＝只是登記的政黨欄改變（${nom.join("、")}），不代表陣營真的翻轉。`;
  return { legend, note: note.trim() };
}

/** 縣市或鄉鎮的鍵，依中文名稱排序（跳到下拉選單、列表用） */
export function sortedUnits(data: Data, county: string | null): { k: string; name: string }[] {
  const keys = county ? Object.keys(data.town?.town[county]?.t ?? {}) : Object.keys(data.county.county);
  return keys.map((k) => ({ k, name: unitName(data, county, k) })).toSorted((a, b) => a.name.localeCompare(b.name, "zh-Hant"));
}
