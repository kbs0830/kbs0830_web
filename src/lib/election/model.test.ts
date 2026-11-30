import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { countyLabel, historyRows, QUICK_PICKS, refEvents, refTotal, refView, summarize, villageValue, yearFrac, type HistRow } from "./model";
import { agreeFill, partyColor, partyShort, shadeFill } from "./palette";
import type { PartyDs, RefData, Rec } from "./types";

const load = <T>(name: string): T => JSON.parse(readFileSync(path.join(process.cwd(), "public", "election", `${name}.json`), "utf8")) as T;
const row = (c: string, d: string, p: number, m = 5): HistRow => ({ c, d, w: "某人", p, pct: 50, m, to: null, mv: 100 });

describe("summarize（連續執政、換黨）", () => {
  it("少於 2 屆沒有摘要", () => {
    expect(summarize([row("2022", "2022-11-26", 0)])).toBeNull();
  });
  it("結尾同一政黨連續 3 屆：terms=3、since 是那一段的第一屆", () => {
    const s = summarize([row("2005", "2005-12-03", 1), row("2009", "2009-12-05", 0), row("2014", "2014-11-29", 0), row("2018", "2018-11-24", 0)]);
    expect(s).toMatchObject({ terms: 3, since: "2009", flips: 1, runs: 2, prev: null });
    expect(s?.years).toBeCloseTo(8.98, 1);
  });
  it("最新一屆剛換黨：terms=1，prev 是前一段的政黨與屆數", () => {
    const s = summarize([row("2005", "2005-12-03", 1), row("2009", "2009-12-05", 1), row("2014", "2014-11-29", 1), row("2018", "2018-11-24", 0)]);
    expect(s).toMatchObject({ terms: 1, since: "2018", flips: 1, runs: 2, prev: { party: 1, terms: 3 } });
  });
  it("來回換黨：每次不同都算一次", () => {
    const s = summarize([row("a", "2001-12-01", 0), row("b", "2005-12-03", 1), row("c", "2009-12-05", 0), row("d", "2014-11-29", 1)]);
    expect(s).toMatchObject({ terms: 1, flips: 3, runs: 4 });
  });
});

describe("公投", () => {
  it("同一年兩個投票日標月份，其餘只標年", () => {
    const mk = (date: string, no: number) => ({ k: `${date}#${no}`, date, no, type: "N", res: "N" as const, topic: "x" });
    const ev = refEvents([mk("2008-03-22", 6), mk("2008-01-12", 3), mk("2008-03-22", 5), mk("2018-11-24", 10)]);
    expect(ev.map((e) => e.label)).toEqual(["2008·1月", "2008·3月", "2018"]);
    expect(ev[1].cases.map((c) => c.no)).toEqual([5, 6]);
  });
  it("refView：同意率、投票率、同意票占選舉人", () => {
    const v = refView([75, 25, 400, 200]);
    expect(v.ag).toBe(75);
    expect(v.to).toBe(50);
    expect(v.th).toBe(18.75);
  });
  it("refTotal 加總四欄", () => {
    expect(refTotal([[1, 2, 3, 4], [10, 20, 30, 40]])).toEqual([11, 22, 33, 44]);
  });
});

describe("其他小函式", () => {
  it("countyLabel：同名的縣與市要保留全名", () => {
    expect(countyLabel("台北市")).toBe("台北");
    expect(countyLabel("新竹縣")).toBe("新竹縣");
    expect(countyLabel("嘉義市")).toBe("嘉義");
  });
  it("快速選擇列只放小區塊與離島", () => {
    expect(QUICK_PICKS).toContain("台北市");
    expect(QUICK_PICKS).toContain("連江縣");
  });
  it("yearFrac：2026-07-02 約 2026.5", () => {
    expect(yearFrac("2026-07-02")).toBeCloseTo(2026.5, 1);
  });
  it("villageValue：政黨籍占比＝100－無黨籍占比；女性、無競爭看村里數", () => {
    const r = [[], 0, null, 0, 10, [10, 20, 3, 4, 0], 80] as unknown as Rec;
    expect(villageValue("affil", r)).toBe(20);
    expect(villageValue("female", r)).toBe(30);
    expect(villageValue("unopp", r)).toBe(40);
  });
  it("palette：色階用 color-mix 跟 --surface 混（深色模式才會跟著變）", () => {
    expect(shadeFill("#1d4e9e", 30)).toBe("color-mix(in srgb, #1d4e9e 100%, var(--surface))");
    expect(shadeFill("#1d4e9e", 0)).toBe("color-mix(in srgb, #1d4e9e 45%, var(--surface))");
    expect(agreeFill(50)).toContain("var(--election-yes) 25%");
    expect(agreeFill(5)).toContain("var(--election-no) 100%");
    expect(partyShort("中國國民黨")).toBe("國民黨");
    expect(partyColor("沒看過的黨")).toBe("#b9a98a");
    expect(partyColor("沒看過的黨", { 沒看過的黨: "#123456" })).toBe("#123456");
  });
});

// 跟 Python 專案 analysis.py 算出來的數字對照（2026-11-29）：台北市縣市長歷屆
describe("真實資料（public/election）", () => {
  const m = load<PartyDs>("m");
  const get = (county: string) => historyRows(m.cycles, m.dates, (c) => m.nat[c]?.[county]);
  it("縣市長 2026 有 22 個縣市", () => {
    expect(Object.keys(m.nat["2026"])).toHaveLength(22);
  });
  it("台北市：國民黨連續 2 屆（自 2022），歷來換黨 2 次", () => {
    const s = summarize(get("台北市"));
    expect(s).toMatchObject({ terms: 2, since: "2022", flips: 2 });
    expect(m.parties[get("台北市").at(-1)?.p ?? 0]).toBe("中國國民黨");
  });
  it("屏東縣：民進黨連續 8 屆（自 1997/98）沒換過", () => {
    const s = summarize(get("屏東縣"));
    expect(s).toMatchObject({ terms: 8, since: "1997/98", flips: 0 });
  });
  it("台中、台南、高雄 2010 年合併前不比較（沒有資料）", () => {
    expect(m.nat["1997/98"]["台中市"]).toBeUndefined();
    expect(m.nat["2009/10"]["台中市"]).toBeDefined();
  });
  it("公投：全國加總與官方一致（2018 案 10 通過、2025 核三不通過）；每一案通過的同意都多於不同意", () => {
    const ref = load<RefData>("ref");
    expect(ref.cases.length).toBeGreaterThanOrEqual(22); // 之後新增的公投案不用改這裡
    const v10 = refView(refTotal(Object.values(ref.nat["2018-11-24#10"])));
    expect(v10.agree).toBe(7658008);
    expect(ref.cases.find((c) => c.k === "2018-11-24#10")?.res).toBe("Y");
    expect(refView(refTotal(Object.values(ref.nat["2025-08-23#21"]))).agree).toBe(4341432);
    // 每一案（含之後新增的）：通過的案子同意一定多於不同意，同意票占選舉人比例不會是零（門檻因年代不同，不在這裡重算）
    for (const c of ref.cases) {
      const v = refView(refTotal(Object.values(ref.nat[c.k])));
      if (c.res === "Y") expect(v.agree, c.k).toBeGreaterThan(v.disagree);
      expect(v.electors, c.k).toBeGreaterThan(0);
    }
  });
});
