import { describe, expect, it } from "vitest";
import type { Flight } from "@/features/airports/lib/airport-board";
import type { DelayStore } from "@/features/airports/lib/airport-delays";
import { buildLookup, type LookupContext } from "./lookup";
import { findScheduled } from "./schedule";

const NOW = Date.parse("2026-12-10T03:00:00Z"); // 台灣 11:00，週四
const fl = (o: Partial<Flight>): Flight => ({
  code: "CI110", codeshares: [], airline: "中華航空", place: "福岡", placeCode: "FUK", dir: "dep", intl: true,
  sched: "07:00", changed: null, status: "已起飛", kind: "done", gate: "B3", aircraft: null, note: null, ...o,
});
const ctx = (o: Partial<LookupContext> = {}): LookupContext => ({ now: NOW, khh: [], fuk: [], delays: null, radar: () => null, ...o });
const found = (q: string, c = ctx()) => {
  const r = buildLookup(q, c);
  if (r.kind !== "found") throw new Error(`expected found, got ${r.kind}`);
  return r;
};

describe("buildLookup：輸入", () => {
  it("空白＝empty、看不懂＝invalid", () => {
    expect(buildLookup("", ctx()).kind).toBe("empty");
    expect(buildLookup("   ", ctx()).kind).toBe("empty");
    expect(buildLookup("高雄", ctx())).toMatchObject({ kind: "invalid", input: "高雄" });
    expect(buildLookup("12345", ctx()).kind).toBe("invalid");
  });
  it("各種寫法查到同一班", () => {
    for (const q of ["CI110", "ci 110", "CI-0110", "ＣＩ１１０", "CAL110"]) expect(found(q).parsed.key).toBe("CI110");
  });
});

describe("buildLookup：表定班次", () => {
  it("CI110：有航線、今天排班狀態、同航線其他班號（不含自己）", () => {
    const r = found("CI110");
    expect(r.hits[0].leg).toMatchObject({ from: "TPE", to: "FUK", airline: "CI" });
    expect(r.today[0].state).toBe("flies");
    expect(r.twToday).toEqual({ date: "2026-12-10", weekday: 3 });
    expect(r.siblings?.legs.length).toBeGreaterThan(0);
    expect(r.siblings?.legs.some((l) => l.key === "CI110")).toBe(false);
  });
  it("共掛班號：查 JL5126 找到 CI110 那班，標出共掛", () => {
    const r = found("JL5126");
    expect(r.hits[0].via).toBe("JL5126");
    expect(r.hits[0].leg.code).toBe("CI110");
  });
  it("航線不經過小港也不經過福岡：兩座看板都不看（skip），沒有雷達", () => {
    const hit = findScheduled("BR121")[0]; // AOJ-TPE
    expect(hit.leg.from).toBe("AOJ");
    const r = found("BR121", ctx({ khh: [fl({ code: "BR121" })], radar: () => ({ days: 10, hits: 3, last: "2026-12-09" }) }));
    expect(r.boards).toEqual({ khh: "skip", fuk: "skip" });
    expect(r.rows).toEqual([]);
    expect(r.radar).toBeNull();
  });
});

describe("buildLookup：今天的看板", () => {
  it("對到小港出發與福岡抵達兩列；方向與對方機場要跟表定一致", () => {
    const khhDep = fl({ code: "BR2112", dir: "dep", placeCode: "FUK" });
    const r = found("CI110", ctx({ fuk: [fl({ code: "CI110", dir: "arr", placeCode: "TPE", sched: "10:00", status: "已抵達" }), fl({ code: "CI110", dir: "dep", placeCode: "TPE" }), khhDep] }));
    // CI110 是 TPE→FUK：福岡看板只該採「抵達、來自 TPE」那列
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0]).toMatchObject({ board: "FUK" });
    expect(r.rows[0].flight.dir).toBe("arr");
    expect(r.boards).toEqual({ khh: "skip", fuk: "ok" });
  });
  it("看板抓不到＝down；今天沒對到＝ok 但 rows 空", () => {
    expect(found("CI110", ctx({ fuk: null })).boards.fuk).toBe("down");
    expect(found("CI110", ctx({ fuk: [] })).boards.fuk).toBe("ok");
  });
  it("看板上掛的共掛班號也對得到", () => {
    const r = found("CI110", ctx({ fuk: [fl({ code: "JL5126", codeshares: ["CI110"], dir: "arr", placeCode: "TPE" })] }));
    expect(r.rows).toHaveLength(1);
  });
});

describe("buildLookup：只有小港看板記錄的班號（不在台日直飛班表）", () => {
  const delays: DelayStore = {
    since: "2026-12-01",
    days: {
      "2026-12-08": { "CX449|dep|06:55": { code: "CX449", dir: "dep", place: "香港", sched: "06:55", changed: null, kind: "done" } },
      "2026-12-09": { "CX449|dep|06:55": { code: "CX449", dir: "dep", place: "香港", sched: "06:55", changed: "07:30", kind: "done" } },
    },
  };
  it("查得到：沒有表定、有歷史；英文用今天看板對到的航點名", () => {
    const r = found("cx 449", ctx({ delays, khh: [fl({ code: "CX449", place: "香港", placeCode: "HKG", dir: "dep" })] }));
    expect(r.hits).toEqual([]);
    expect(r.history?.daysSeen).toBe(2);
    expect(r.history?.observed[0]).toMatchObject({ place: "香港", sched: "06:55", n: 2 });
    expect(r.placeEn["香港"]).toBe("Hong Kong");
    expect(r.rows).toHaveLength(1);
  });
  it("雷達只在跟小港有關時才查", () => {
    const radar = () => ({ days: 20, hits: 5, last: "2026-12-09" });
    expect(found("CX449", ctx({ delays, radar })).radar).toEqual({ days: 20, hits: 5, last: "2026-12-09" });
    expect(found("BR121", ctx({ radar })).radar).toBeNull(); // 桃園⇄青森，跟小港無關
  });
});

describe("buildLookup：查不到", () => {
  it("給同一家航空公司相近的班號，回程班號（差 1）排前面", () => {
    const r = buildLookup("CI9999", ctx());
    expect(r.kind).toBe("notfound");
    if (r.kind !== "notfound") return;
    expect(r.airlineKnown).toBe(true);
    expect(r.suggestions.length).toBeGreaterThan(0);
    expect(r.suggestions.every((s) => s.key.startsWith("CI"))).toBe(true);
  });
  it("沒有這家航空公司：airlineKnown＝false、沒有建議", () => {
    const r = buildLookup("ZY123", ctx());
    expect(r).toMatchObject({ kind: "notfound", airlineKnown: false, suggestions: [], boardSuggestions: [] });
  });
  it("也建議小港看板上有的班號", () => {
    const delays: DelayStore = { since: "2026-12-01", days: { "2026-12-09": { "VN581|arr|10:00": { code: "VN581", dir: "arr", place: "河內", sched: "10:00", changed: null, kind: "done" } } } };
    const r = buildLookup("VN580", ctx({ delays }));
    expect(r).toMatchObject({ kind: "notfound", airlineKnown: true });
    if (r.kind === "notfound") expect(r.boardSuggestions[0]).toMatchObject({ key: "VN581", place: "河內" });
  });
});
