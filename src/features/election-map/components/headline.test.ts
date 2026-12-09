import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { winnerOf } from "@/features/election-map/lib/model";
import { partyShort } from "@/features/election-map/lib/palette";
import type { Data, State } from "@/features/election-map/lib/view";
import type { CountyGeo, PartyDs, RefData } from "@/features/election-map/lib/types";
import { flipSentence, headline } from "./headline";

// 一句結論的數字要跟資料本身對得上（用真的資料檔，不寫死年份或黨名）
const load = <T>(name: string): T => JSON.parse(readFileSync(path.join(process.cwd(), "public", "election", `${name}.json`), "utf8")) as T;
const geo = load<CountyGeo>("geo-county");
const m = load<PartyDs>("m");
const base = (over: Partial<State>): State => ({ ds: "M", cyc: m.cycles.at(-1)!, kase: "", metric: "party", flip: false, county: null, sel: null, ...over });
const dataOf = (ds: PartyDs | null, ref: RefData | null = null): Data => ({ ds, ref, county: geo, town: null, nominal: {}, pop: null });

describe("選舉地圖的一句結論", () => {
  it("縣市長最新一屆：各黨縣市數加起來＝有資料的縣市數，跟資料逐一數的一樣", () => {
    const s = base({});
    const h = headline(s, dataOf(m))!;
    const want = new Map<string, number>();
    for (const k of Object.keys(geo.county)) {
      const r = m.nat[s.cyc]?.[k];
      if (!r) continue;
      const p = partyShort(m.parties[winnerOf(r)[1]] ?? "");
      want.set(p, (want.get(p) ?? 0) + 1);
    }
    expect(Object.fromEntries(h.parts.map((x) => [x.party, x.n]))).toEqual(Object.fromEntries(want));
    expect(h.parts.reduce((a, x) => a + x.n, 0) + h.nodata).toBe(Object.keys(geo.county).length);
    expect(h.lead).toContain(`${s.cyc} 縣市長`);
    expect(h.lead).toContain("當選");
    // 由多到少
    expect(h.parts.map((x) => x.n)).toEqual(h.parts.map((x) => x.n).toSorted((a, b) => b - a));
    expect(h.prev).toBe(m.cycles.at(-2));
  });

  it("換黨清單：每一筆的前後政黨都不同，句子寫出上一屆", () => {
    const h = headline(base({}), dataOf(m))!;
    for (const f of h.flips) expect(f.from).not.toBe(f.to);
    const sent = flipSentence(h, "縣市")!;
    expect(sent).toContain(`跟 ${h.prev} 比`);
  });

  it("第一屆沒有上一屆：沒有換黨那半句", () => {
    const h = headline(base({ cyc: m.cycles[0] }), dataOf(m))!;
    expect(h.prev).toBeNull();
    expect(flipSentence(h, "縣市")).toBeNull();
  });

  it("公投：同意較多＋不同意較多＋沒資料＝全部縣市，寫出通過與否", () => {
    const ref = load<RefData>("ref");
    const c = ref.cases.at(-1)!;
    const h = headline(base({ ds: "R", cyc: c.date, kase: c.k, metric: "agree" }), dataOf(null, ref))!;
    const nums = [...h.lead.matchAll(/(\d+) 個縣市同意較多、(\d+) 個不同意較多/g)][0];
    expect(Number(nums[1]) + Number(nums[2]) + h.nodata).toBe(Object.keys(geo.county).length);
    expect(h.lead).toMatch(/中選會公告(通過|不通過)/);
  });

  it("資料還沒到：回 null，不畫半句", () => {
    expect(headline(base({}), dataOf(null))).toBeNull();
  });
});
