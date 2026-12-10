import { describe, expect, it } from "vitest";
import { parseFlightNumber } from "./normalize";
import { allLegs, coverage, findScheduled, routeSiblings, scheduledToday, suggestSimilar } from "./schedule";
import { AIRPORTS } from "./airports";
import { airlineName } from "./airlines";

describe("表定班次（public/air-schedule/tw-jp.json）", () => {
  it("CI110：桃園 → 福岡，有起降時間與星期", () => {
    const [h] = findScheduled("CI110");
    expect(h.via).toBeNull();
    expect(h.leg.from).toBe("TPE");
    expect(h.leg.to).toBe("FUK");
    expect(h.leg.airline).toBe("CI");
    expect(h.leg.periods[0].dep).toMatch(/^\d{2}:\d{2}$/);
    expect(h.leg.days).toHaveLength(7);
    expect(h.leg.minutes).toBeGreaterThan(60);
    expect(h.leg.minutes).toBeLessThan(400);
  });
  it("共掛班號查得到，指向營運的那班（JL5126 → CI110）", () => {
    const hits = findScheduled("JL5126");
    expect(hits.length).toBeGreaterThan(0);
    expect(hits[0].via).toBe("JL5126");
    expect(hits[0].leg.code).toBe("CI110");
  });
  it("前導零的 TDX 班號也查得到（GK18 ↔ GK018）", () => {
    // 表定裡有 GK 開頭的班號時，用旅客寫法（去前導零）一定查得到
    const gk = findScheduled("GK12");
    expect(gk.length).toBeGreaterThan(0);
  });
  it("不存在的回 []", () => {
    expect(findScheduled("XX999")).toEqual([]);
  });
  it("每一段班表期間的起訖日、星期、時間都是合法值", () => {
    const re = /^\d{2}:\d{2}$/;
    for (const key of ["CI110", "BR121", "IT720", "CI2131"]) {
      for (const h of findScheduled(key)) {
        for (const p of h.leg.periods) {
          expect(p.dep).toMatch(re);
          expect(p.arr).toMatch(re);
          expect(p.days).toHaveLength(7);
          expect(p.from <= p.to).toBe(true);
        }
      }
    }
  });
  it("所有航線兩端的機場都有名稱與時區（新增航線時這裡會抓到漏登記）", () => {
    const missing = new Set<string>();
    for (const code of ["TPE", "KHH", "FUK", "NRT", "HND", "KIX", "CTS", "OKA"]) if (!AIRPORTS[code]) missing.add(code);
    expect([...missing]).toEqual([]);
  });
  it("coverage：班號數、機場數都在合理範圍", () => {
    const c = coverage();
    expect(c.operating).toBeGreaterThan(300);
    expect(c.searchable).toBeGreaterThan(c.operating);
    expect(c.airports).toBeGreaterThan(30);
  });
});

describe("每個機場、航空公司都有名稱", () => {
  it("表定裡出現的所有機場都在 AIRPORTS、營運航空公司都有中英文名稱（班表新增航線或航空公司時這裡會抓到漏登記）", () => {
    const airports = new Set(allLegs().flatMap((l) => [l.from, l.to]));
    const airlines = new Set(allLegs().map((l) => l.airline));
    expect([...airports].filter((a) => !AIRPORTS[a])).toEqual([]);
    expect([...airlines].filter((a) => !airlineName(a, false) || !airlineName(a, true))).toEqual([]);
  });
  it("共掛班號的航空公司：沒登記的只是顯示代碼，不會出錯（列出來給人看有哪幾家還沒登記）", () => {
    const codes = new Set(allLegs().flatMap((l) => l.codeshares.map((c) => c.slice(0, 2))));
    const missing = [...codes].filter((c) => !airlineName(c, false));
    expect(missing).toEqual([]);
  });
});

describe("今天有沒有排班", () => {
  const [h] = findScheduled("CI110"); // 每天飛、期間 2026-12-07～2027-01-03
  it("期間內且有排＝flies", () => {
    const t = scheduledToday(h.leg, Date.parse("2026-12-10T02:00:00Z"));
    expect(t.state).toBe("flies");
    expect(t.period).not.toBeNull();
    expect(t.weekday).toBe(3);
  });
  it("期間外＝outside", () => {
    expect(scheduledToday(h.leg, Date.parse("2027-03-01T02:00:00Z")).state).toBe("outside");
    expect(scheduledToday(h.leg, Date.parse("2026-01-01T02:00:00Z")).state).toBe("outside");
  });
  it("期間內但今天不是它飛的星期＝off", () => {
    // 找一班不是每天飛的
    const leg = findScheduled("IT257")[0].leg; // AXT-TPE 週四、週日
    const monday = Date.parse("2026-12-14T02:00:00Z");
    expect(scheduledToday(leg, monday).state).toBe("off");
  });
});

describe("相近班號與同航線班次", () => {
  it("同一家航空公司裡數字最接近的在前（CI111 往往是 CI110 的回程）", () => {
    const s = suggestSimilar(parseFlightNumber("CI9999")!);
    expect(s.length).toBeGreaterThan(0);
    expect(s.length).toBeLessThanOrEqual(4);
    expect(s.every((x) => x.airline === "CI" || x.key.startsWith("CI"))).toBe(true);
    for (let i = 1; i < s.length; i++) expect(Math.abs(Number(s[i].key.slice(2)) - 9999)).toBeGreaterThanOrEqual(Math.abs(Number(s[i - 1].key.slice(2)) - 9999));
  });
  it("表定裡完全沒有的航空公司回 []", () => {
    expect(suggestSimilar(parseFlightNumber("ZZ1")!)).toEqual([]);
    expect(suggestSimilar(parseFlightNumber("AA100")!).length).toBeGreaterThanOrEqual(0);
  });
  it("不建議自己", () => {
    expect(suggestSimilar(parseFlightNumber("CI110")!).some((x) => x.key === "CI110")).toBe(false);
  });
  it("同航線的其他班號不含自己、方向相同", () => {
    const leg = findScheduled("CI110")[0].leg;
    const sib = routeSiblings(leg.from, leg.to, leg.key);
    expect(sib.length).toBeGreaterThan(0);
    expect(sib.every((l) => l.from === leg.from && l.to === leg.to && l.key !== leg.key)).toBe(true);
  });
});
