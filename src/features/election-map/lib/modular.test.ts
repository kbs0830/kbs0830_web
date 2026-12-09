import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { DS, dsDef, metricOf, PANEL_BLOCKS, TABLE_LASTS, TABLE_LEADS, VALUES, VOCAB } from "./model";
import { PARTY_COLOR } from "./palette";
import { buildMap, nominalOf, prevCycle, recAt, type Data, type State } from "./view";
import type { CountyGeo, Meta, PartyDs, Rec } from "./types";

// 模塊化的保證：新增一屆（例：2028 總統）只要資料檔多一個輪次，網站程式不用改。
// 這裡用假的 2028 證明：輪次、上一屆、顏色、虛線註記全部從資料讀，沒有寫死年份。

const load = <T>(name: string): T => JSON.parse(readFileSync(path.join(process.cwd(), "public", "election", `${name}.json`), "utf8")) as T;
const geo = load<CountyGeo>("geo-county");
const first = Object.keys(geo.county)[0];

/** 在真實總統資料後面加一個假的 2028：每個縣市都是第二個政黨贏 */
function withFake2028(): PartyDs {
  const p = structuredClone(load<PartyDs>("p"));
  const last = p.cycles.at(-1) as string;
  p.cycles.push("2028");
  p.dates["2028"] = "2028-01-15";
  p.nat["2028"] = Object.fromEntries(Object.keys(p.nat[last]).map((k) => [k, [[["甲", 1, 60], ["乙", 0, 40]], 20, 70, 1000, 5000] as Rec]));
  return p;
}

describe("新增一屆不用改程式", () => {
  const ds = withFake2028();
  const data: Data = { ds, ref: null, county: geo, town: null, nominal: {}, pop: null };
  const s: State = { ds: "P", cyc: "2028", kase: "", metric: "party", flip: true, county: null, sel: null };

  it("上一屆是資料裡的前一輪，不是寫死的年份", () => {
    expect(prevCycle(ds, s)).toBe(ds.cycles.at(-2));
  });
  it("新的一屆讀得到、地圖每個縣市都有顏色", () => {
    expect(recAt(ds, "2028", null, first)?.[0][0][0]).toBe("甲");
    const v = buildMap(s, data);
    expect(v?.nodata).toBe(0);
    expect(v?.units.every((u) => u.fill.startsWith("color-mix"))).toBe(true);
  });
  it("名義換黨的虛線註記跟著輪次與縣市走（沒有就沒有）", () => {
    expect(nominalOf({ nominal: { "2026": { 新竹市: "x" } } }, { ds: "M", cyc: "2026", county: null })).toEqual({ 新竹市: "x" });
    expect(nominalOf({ nominal: { "2026": { 新竹市: "x" } } }, { ds: "M", cyc: "2030", county: null })).toEqual({});
    expect(nominalOf({ nominal: { "2026": { 新竹市: "x" } } }, { ds: "P", cyc: "2026", county: null })).toEqual({});
    expect(nominalOf({ nominal: { "2026": { 新竹市: "x" } } }, { ds: "M", cyc: "2026", county: "新竹市" })).toEqual({});
  });
});

// 資料契約：election-analysis 匯出的 JSON 要符合網站讀的格式。sync-election.js 複製進來後跑這個，格式不對在這裡就會擋下來。
describe("public/election 資料契約", () => {
  const meta = load<Meta>("meta");
  const partyDs = DS.filter((d) => d.kind !== "referendum");
  // 舊資料裡偶爾在單一縣市拿第一的標籤（連署＝連署參選人），不是政黨，用備用色就好
  const ONE_OFF = new Set(["連署", "民主聯盟"]);

  it("datasets.json 的每個資料集都有資料檔與 meta，反過來也是", () => {
    expect(Object.keys(meta.datasets).toSorted()).toEqual(DS.map((d) => d.id).toSorted());
    for (const d of DS) expect(meta.files[`${d.file}.json`]).toBeGreaterThan(0);
  });

  it.each(partyDs.map((d) => d.id))("%s：輪次依日期排序、每輪有日期與縣市資料、指標都存在", (id) => {
    const d = load<PartyDs>(dsDef(id).file);
    const dates = d.cycles.map((c) => d.dates[c]);
    expect(dates.every(Boolean)).toBe(true);
    expect(dates).toEqual([...dates].toSorted());
    for (const c of d.cycles) expect(Object.keys(d.nat[c] ?? {}).length).toBeGreaterThan(0);
    expect(dsDef(id).metrics.length).toBeGreaterThan(0);
    expect(meta.datasets[id].n).toBe(d.cycles.length);
    expect(meta.datasets[id].last).toBe(Number(dates.at(-1)?.slice(0, 4)));
  });

  it("每個資料集最新一屆的縣市數跟地圖一致", () => {
    for (const d of partyDs) {
      const ds = load<PartyDs>(d.file);
      expect(Object.keys(ds.nat[ds.cycles.at(-1) as string])).toHaveLength(Object.keys(geo.county).length);
    }
  });

  it("在任何縣市拿第一的政黨都有顏色（小黨用備用色；新的大黨補在 election-analysis 的 config/datasets.json）", () => {
    const missing = new Set<string>();
    for (const d of partyDs) {
      const ds = load<PartyDs>(d.file);
      for (const cy of ds.cycles) {
        for (const r of Object.values(ds.nat[cy])) {
          const name = ds.parties[r[0][0][1]];
          if (!PARTY_COLOR[name] && !ONE_OFF.has(name)) missing.add(name);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });

  it("名義換黨註記的縣市存在於縣市長資料", () => {
    const nominal = load<Record<string, Record<string, string>>>("nominal");
    const m = load<PartyDs>("m");
    for (const [cy, notes] of Object.entries(nominal)) {
      expect(m.cycles).toContain(cy);
      for (const county of Object.keys(notes)) expect(m.nat[cy][county]).toBeDefined();
    }
  });
});

// 設定驅動：datasets.json 的 ui／metrics 只能用「程式實作了的名字」，每個資料集每個指標都要能畫出來（不靠 s.ds === "X" 的分支）
describe("datasets.json 設定與程式對得上", () => {
  it("vocab 的名字跟程式實作的一模一樣", () => {
    expect([...VOCAB.panel].toSorted()).toEqual([...PANEL_BLOCKS].toSorted());
    expect([...VOCAB.tableLead].toSorted()).toEqual([...TABLE_LEADS].toSorted());
    expect([...VOCAB.tableLast].toSorted()).toEqual([...TABLE_LASTS].toSorted());
    expect([...VOCAB.value].toSorted()).toEqual(Object.keys(VALUES).toSorted());
  });

  it.each(DS.map((d) => d.id))("%s：ui 與指標只用 vocab 裡的名字", (id) => {
    const d = dsDef(id);
    for (const b of d.ui.panel ?? []) expect(VOCAB.panel).toContain(b);
    for (const r of d.ui.relation ?? []) expect(VOCAB.relation).toContain(r);
    if (d.ui.table) {
      expect(VOCAB.tableLead).toContain(d.ui.table.lead.value);
      expect(VOCAB.tableLast).toContain(d.ui.table.last.value);
    }
    if (d.kind === "referendum") return;
    for (const m of d.metrics) {
      expect(VOCAB.metricKind.concat(["aging"])).toContain(m.kind);
      if (m.kind === "share") {
        expect(VOCAB.value).toContain(m.value);
        expect(m.hi).toBeGreaterThan(0);
      }
    }
  });

  it("每個非公投資料集的每個指標：縣市層級、最新一屆都畫得出來（有顏色、有圖例，沒有 undefined／NaN）", () => {
    for (const d of DS.filter((x) => x.kind !== "referendum")) {
      const ds = load<PartyDs>(d.file);
      const cyc = ds.cycles.at(-1) as string;
      for (const m of d.metrics.filter((x) => x.kind !== "aging")) {
        const state: State = { ds: d.id, cyc, kase: "", metric: m.id, flip: true, county: null, sel: null };
        const v = buildMap(state, { ds, ref: null, county: geo, town: null, nominal: {}, pop: null });
        expect(v, `${d.id}.${m.id}`).not.toBeNull();
        expect(v?.units.length).toBeGreaterThan(0);
        for (const u of v?.units ?? []) {
          expect(u.tip).not.toMatch(/undefined|NaN|\{/);
        }
        expect(v?.legend).toBeDefined();
        expect(metricOf(d.id, m.id)?.label).toBeTruthy();
      }
    }
  });

  it("網站裡的 datasets.json 就是 election-analysis 匯出的那份（沒手改、沒忘了同步）", () => {
    const text = readFileSync(path.join(process.cwd(), "src", "features", "election-map", "data", "datasets.json"), "utf8").replaceAll(String.fromCharCode(13), "");
    expect(createHash("sha1").update(text).digest("hex")).toBe((load<Meta & { configHash: string }>("meta")).configHash);
  });
});
