import { describe, expect, it } from "vitest";
import { explorerData } from "./intercity-bus";
import { busAnswer, leadFacts, reachableFrom, summarizeOps } from "./intercity-bus-answers";
import { railFastest } from "./intercity-bus-rail";

const zh = explorerData(false);
const en = explorerData(true);

describe("國道客運結論句", () => {
  it("台中→高雄：有最便宜的票價與最快時間，數字取自資料", () => {
    const rows = zh.pairs["TXG>KHH"].routes;
    const { cheapest, fastest } = leadFacts(rows);
    const s = busAnswer(false, "台中", "高雄", rows);
    expect(fastest).not.toBeNull();
    if (cheapest) expect(s).toContain(`${cheapest.minFare} 元`);
    expect(s).toContain("台中到高雄");
    expect(s.endsWith("。")).toBe(true);
  });
  it("沒有票價的路線不硬寫價錢", () => {
    const rows = zh.pairs["TXG>KHH"].routes.map((r) => ({ ...r, fare: null, minFare: null }));
    const s = busAnswer(false, "台中", "高雄", rows);
    expect(s).not.toMatch(/\d+ 元/);
    expect(s).toContain("沒有");
  });
  it("沒有班次：照實說", () => {
    expect(busAnswer(false, "台北", "新北", [])).toContain("沒有");
    expect(busAnswer(true, "Taipei", "New Taipei", [])).toContain("No scheduled");
  });
  it("跟高鐵比時間：少或多都照差值寫，沒高鐵就不寫", () => {
    const rows = zh.pairs["TPE>TXG"].routes;
    const { fastest } = leadFacts(rows);
    const faster = busAnswer(false, "台北", "台中", rows, { min: fastest!.med - 30 });
    expect(faster).toContain("高鐵最快約");
    expect(faster).toContain("少 30 分");
    expect(busAnswer(false, "台北", "台中", rows, { min: fastest!.med + 15 })).toContain("多 15 分");
    expect(busAnswer(false, "台北", "台中", rows, null)).not.toContain("高鐵");
  });
  it("英文句子沒有漢字（沒英文名稱的業者改寫 route 號碼）", () => {
    for (const [k, p] of Object.entries(en.pairs)) {
      const s = busAnswer(true, "A", "B", p.routes, { min: 100 });
      expect(s, k).not.toMatch(/\p{Script=Han}/u);
    }
  });
  it("業者彙總：最便宜、最快、班次加總", () => {
    const rows = zh.pairs["TPE>TXG"].routes;
    const ops = summarizeOps(rows);
    expect(ops.reduce((a, o) => a + o.wd, 0)).toBe(rows.reduce((a, r) => a + r.wd, 0));
    for (const o of ops) expect(o.minMed).toBe(Math.min(...o.routes.map((r) => r.med)));
  });
  it("沒班次時給得出下一步（從台北能去哪）", () => {
    const codes = zh.cities.map((c) => c.code);
    const r = reachableFrom("TPE", zh.pairs, codes);
    expect(r).toContain("TXG");
    expect(r).not.toContain("NWT");
  });
});

describe("高鐵最快時間", () => {
  it("台北→台中比台北→高雄短；機場沒有高鐵站", () => {
    const a = railFastest("TPE", "TXG", false)!;
    const b = railFastest("TPE", "KHH", false)!;
    expect(a.min).toBeGreaterThan(30);
    expect(a.min).toBeLessThan(b.min);
    expect(b.to).toBe("左營");
    expect(railFastest("TPE", "APT", false)).toBeNull();
    expect(railFastest("TPE", "TPE", false)).toBeNull();
  });
});
