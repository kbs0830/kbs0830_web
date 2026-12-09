import { describe, expect, it } from "vitest";
import { airlineOf, applySample, detail, dex, lookupRoutes, lookupTypes, flightsOf, summarize, totals } from "./radar.js";
import { twDate } from "./tw-time.js";

type Plane = { hex: string; flight?: string; seen?: number; alt?: number | string };
const T0 = Date.parse("2026-11-21T02:00:00Z"); // 台灣 10:00
const ok = (aircraft: Plane[]) => ({ reachable: true, rxConnected: true, shutdown: false, aircraft });

describe("airlineOf", () => {
  it("航空公司呼號取前三碼，其他格式回 null", () => {
    expect(airlineOf("CAL123  ")).toBe("CAL");
    expect(airlineOf("eva2195a")).toBe("EVA");
    expect(airlineOf("B18908")).toBeNull(); // 註冊號
    expect(airlineOf("")).toBeNull();
    expect(airlineOf(undefined)).toBeNull();
    expect(airlineOf("RCH")).toBeNull();
  });
});

describe("twDate", () => {
  it("用台灣時間換日", () => {
    expect(twDate(Date.parse("2026-11-20T15:59:00Z"))).toBe("2026-11-20");
    expect(twDate(Date.parse("2026-11-20T16:00:00Z"))).toBe("2026-11-21");
  });
});

describe("applySample", () => {
  it("同一架只算一次；呼號晚到會補記航空公司；60 秒前的不算現在", () => {
    let s = applySample(null, ok([{ hex: "8990F2", seen: 1 }, { hex: "abc123", flight: "EVA12", seen: 2 }, { hex: "old", seen: 200 }]), T0);
    s = applySample(s, ok([{ hex: "8990f2", flight: "CAL31", seen: 1 }]), T0 + 30_000);
    const day = s.days["2026-11-21"];
    expect(day.unique).toBe(2);
    expect(day.peak).toBe(2);
    expect(day.airlines).toEqual({ EVA: 1, CAL: 1 });
    expect(s.status.aircraftNow).toBe(1);
  });

  it("換日後重新數，前一天的識別碼不留", () => {
    let s = applySample(null, ok([{ hex: "a1", flight: "CAL1", seen: 0 }]), T0);
    s = applySample(s, ok([{ hex: "a1", flight: "CAL1", seen: 0 }]), T0 + 86400_000);
    expect(s.days["2026-11-21"].unique).toBe(1);
    expect(s.days["2026-11-22"].unique).toBe(1);
    expect(Object.keys(s.today.seen)).toEqual(["a1"]);
    expect(s.today.date).toBe("2026-11-22");
  });

  it("接收器斷線／卡在關機：不算飛機、記離線、lastOkAt 不前進", () => {
    let s = applySample(null, ok([{ hex: "a1", seen: 0 }]), T0);
    s = applySample(s, { reachable: true, rxConnected: false, shutdown: true, aircraft: [{ hex: "a2", seen: 0 }] }, T0 + 60_000);
    expect(s.days["2026-11-21"]).toMatchObject({ polls: 2, online: 1, unique: 1 });
    expect(s.status.lastOkAt).toBe(T0);
    expect(s.status.shutdown).toBe(true);
  });

  it("只留 120 天", () => {
    let s = applySample(null, ok([]), T0);
    s = applySample(s, ok([]), T0 + 121 * 86400_000);
    expect(Object.keys(s.days)).toEqual([twDate(T0 + 121 * 86400_000)]);
  });
});

describe("summarize 離線緩衝", () => {
  it("單次輪詢失敗 30 秒內仍算在線，超過才離線（直播畫面不閃「接收器離線」）", () => {
    let s = applySample(null, ok([]), T0);
    s = applySample(s, { reachable: false, rxConnected: false, shutdown: false, aircraft: [] }, T0 + 2_000);
    expect(summarize(s, T0 + 2_000).online).toBe(true);
    s = applySample(s, { reachable: false, rxConnected: false, shutdown: false, aircraft: [] }, T0 + 40_000);
    expect(summarize(s, T0 + 40_000).online).toBe(false);
  });
});

describe("summarize", () => {
  it("公開資料只有數字跟航空公司：沒有識別碼、座標、IP、金鑰", () => {
    const s = applySample(null, ok([{ hex: "8990f2", flight: "CAL31", seen: 0 }, { hex: "x9", flight: "ZZZ9", seen: 0 }]), T0);
    const out = summarize(s, T0 + 10_000);
    expect(out).toMatchObject({ configured: true, online: true, aircraftNow: 2, today: { unique: 2, peak: 2 } });
    expect(out.today?.airlines).toEqual([
      { code: "CAL", name: "中華航空", n: 1 },
      { code: "ZZZ", name: "ZZZ", n: 1 },
    ]);
    const json = JSON.stringify(out);
    expect(json).not.toMatch(/8990f2|x9|192\.168|fr24key|lat|lon/i);
  });

  it("today.unique＝收到的所有飛機、today.flights＝其中有航班呼號的（呼號晚到也補算，不重複）", () => {
    let s = applySample(null, ok([{ hex: "a1", flight: "CAL1", seen: 0 }, { hex: "a2", seen: 0 }, { hex: "a3", flight: "B18908", seen: 0 }, { hex: "a4", seen: 0 }]), T0);
    expect(summarize(s, T0 + 5_000).today).toMatchObject({ unique: 4, flights: 1 }); // 沒呼號的、註冊號當呼號的不算航班
    s = applySample(s, ok([{ hex: "a2", flight: "EVA2", seen: 0 }, { hex: "a1", flight: "CAL1", seen: 0 }]), T0 + 30_000); // a2 呼號晚到
    expect(summarize(s, T0 + 35_000).today).toMatchObject({ unique: 4, flights: 2 });
    expect(flightsOf(undefined)).toBe(0);
  });

  it("lastAircraftAt：最後一次有飛機的時間，之後 0 架也保留（TODO M11）", () => {
    let s = applySample(null, ok([{ hex: "a1", seen: 0 }]), T0);
    s = applySample(s, ok([]), T0 + 30_000);
    expect(summarize(s, T0 + 40_000)).toMatchObject({ aircraftNow: 0, lastAircraftAt: T0 });
  });

  it("資料超過 3 分鐘沒更新就算離線（server 沒在讀）", () => {
    const s = applySample(null, ok([{ hex: "a1", seen: 0 }]), T0);
    expect(summarize(s, T0 + 4 * 60_000)).toMatchObject({ online: false, aircraftNow: 0 });
  });

  it("還沒設定雷達", () => {
    expect(summarize(null, T0)).toEqual({ configured: false });
  });
});

describe("detail（/radar 頁）", () => {
  it("每小時記最多同時幾架（台灣時間），離線的那次不記", () => {
    let s = applySample(null, ok([{ hex: "a", seen: 0 }, { hex: "b", seen: 0 }]), T0); // 台灣 10 點
    s = applySample(s, ok([{ hex: "a", seen: 0 }]), T0 + 60_000);
    s = applySample(s, { reachable: false, rxConnected: false, shutdown: false, aircraft: [] }, T0 + 3600_000); // 11 點離線
    const hp = s.days["2026-11-21"].hourPeak;
    expect(hp[10]).toBe(2);
    expect(hp[11]).toBeNull();
    expect(hp).toHaveLength(24);
  });

  it("近 30 天、每小時平均、近 7 天航空公司、累計；沒資料的日子是 null", () => {
    let s = applySample(null, ok([{ hex: "a", flight: "CAL1", seen: 0 }, { hex: "b", flight: "EVA2", seen: 0 }]), T0 - 86400_000);
    s = applySample(s, ok([{ hex: "c", flight: "CAL3", seen: 0 }]), T0);
    const d = detail(s, T0 + 1000);
    if (!("daily" in d)) throw new Error("detail 沒有 daily");
    expect(d.daily).toHaveLength(30);
    expect(d.daily.at(-1)).toMatchObject({ date: "2026-11-21", unique: 1, peak: 1, uptime: 100 });
    expect(d.daily.at(-2)).toMatchObject({ date: "2026-11-20", unique: 2 });
    expect(d.daily[0].unique).toBeNull();
    expect(d.hours[10]).toBe(1.5); // 兩天 10 點：2 架、1 架
    expect(d.hours[3]).toBeNull();
    expect(d.weekAirlines).toEqual([
      { code: "CAL", name: "中華航空", n: 2 },
      { code: "EVA", name: "長榮航空", n: 1 },
    ]);
    expect(d.total).toEqual({ unique: 3, peak: 2, days: 2 });
    expect(JSON.stringify(d)).not.toMatch(/"a"|"b"|"c"|lat|lon|192\.168/);
  });

  it("舊資料（沒有 hourPeak 的日子）也不會壞", () => {
    const s = applySample(null, ok([]), T0);
    delete s.days["2026-11-21"].hourPeak;
    const d = detail(s, T0);
    if (!("hours" in d)) throw new Error("detail 沒有 hours");
    expect(d.hours.every((h: number | null) => h === null)).toBe(true);
  });
});

describe("機型（TODO D4）", () => {
  it("快取查到才算、每架只算一次；查不到的不算也不重算；公開資料沒有識別碼", () => {
    const types: Record<string, { t?: string; miss?: number; at: number }> = { a: { t: "A21N", at: T0 }, b: { miss: 1, at: T0 } };
    let s = applySample(null, ok([{ hex: "a", seen: 0 }, { hex: "b", seen: 0 }, { hex: "c", seen: 0 }]), T0, types);
    s = applySample(s, ok([{ hex: "a", seen: 0 }]), T0 + 30_000, types);
    expect(s.days["2026-11-21"].types).toEqual({ A21N: 1 });
    types.c = { t: "B738", at: T0 }; // c 晚一點才查到
    s = applySample(s, ok([]), T0 + 60_000, types);
    expect(s.days["2026-11-21"].types).toEqual({ A21N: 1, B738: 1 });
    const d = detail(s, T0 + 90_000);
    if (!("weekTypes" in d)) throw new Error("detail 沒有 weekTypes");
    expect(d.weekTypes).toEqual([
      { code: "A21N", name: "A321neo", n: 1 },
      { code: "B738", name: "737-800", n: 1 },
    ]);
    expect(JSON.stringify(d)).not.toMatch(/"a"|"b"|"c"/);
  });

  it("lookupTypes：只查沒查過的、每輪最多 4 架、網路錯誤就停、查不到的 30 天後再試", async () => {
    let s = applySample(null, ok("abcdefg".split("").map((hex) => ({ hex, seen: 0 }))), T0);
    const types: Record<string, { t?: string; miss?: number; at: number }> = { a: { t: "A333", at: T0 }, b: { miss: 1, at: T0 - 31 * 86400_000 } };
    const asked: string[] = [];
    await lookupTypes(s, types, T0, async (hex: string, now: number) => (asked.push(hex), hex === "d" ? { miss: 1, at: now } : { t: "A20N", at: now }));
    expect(asked).toEqual(["b", "c", "d", "e"]);
    expect(types.d).toMatchObject({ miss: 1 });
    asked.length = 0;
    await lookupTypes(s, types, T0, async (hex: string) => (asked.push(hex), null));
    expect(asked).toEqual(["f"]); // 第一個就失敗 → 這輪停
    s = applySample(s, ok([]), T0 + 1000, types);
    expect(s.days["2026-11-21"].types).toEqual({ A333: 1, A20N: 3 });
  });
});

describe("flightsNow（Q1：現在收到的航班）", () => {
  it("只留航班代碼、機型、四捨五入的高度；沒有識別碼；沒呼號的不列；高的排前面", () => {
    const s = applySample(
      null,
      ok([
        { hex: "8990f2", flight: "CAL31  ", seen: 0, alt: 34975 },
        { hex: "abc123", flight: "EVA12", seen: 1, alt: 3480 },
        { hex: "nocall", seen: 0, alt: 12000 },
        { hex: "gnd001", flight: "TTW705", seen: 0, alt: "ground" },
      ]),
      T0,
      { "8990f2": { t: "A359" } },
    );
    expect(s.status.flightsNow).toEqual([
      { flight: "CAL31", airline: "CAL", alt: 35000, type: "A359" },
      { flight: "EVA12", airline: "EVA", alt: 3000, type: null },
      { flight: "TTW705", airline: "TTW", alt: 0, type: null },
    ]);
    expect(JSON.stringify(s.status.flightsNow)).not.toMatch(/8990f2|abc123|lat|lon/);
  });
  it("公開 API（summarize）不含現在的航班，只有 /radar 頁的 detail 有", () => {
    const s = applySample(null, ok([{ hex: "8990f2", flight: "CAL31", seen: 0, alt: 35000 }]), T0);
    expect(JSON.stringify(summarize(s, T0))).not.toContain("CAL31");
    const d = detail(s, T0);
    if (!("flightsNow" in d)) throw new Error("detail 沒有 flightsNow");
    expect(d.flightsNow[0]).toMatchObject({ flight: "CAL31", airlineName: expect.any(String) });
  });
});

describe("dex（機體図鑑）", () => {
  it("記初見日期、累計架次，跨天保留；舊資料第一次跑時從 days 回填", () => {
    const types = { a1: { t: "A321" }, a2: { t: "B744" }, a3: { t: "A321" } };
    let s = applySample(null, ok([{ hex: "a1", seen: 0 }, { hex: "a2", seen: 0 }]), T0, types);
    s = applySample(s, ok([{ hex: "a1", seen: 0 }]), T0 + 60_000, types); // 同一天同一架不重算
    s = applySample(s, ok([{ hex: "a3", seen: 0 }]), T0 + 86400_000, types);
    expect(dex(s)).toEqual([
      { code: "A321", first: "2026-11-21", n: 2 },
      { code: "B744", first: "2026-11-21", n: 1 },
    ]);
    // 沒有 dex 的舊狀態：從 days 回填
    const old = { ...s, dex: undefined };
    const s2 = applySample(old, ok([]), T0 + 2 * 86400_000, types);
    expect(dex(s2).find((e) => e.code === "A321")).toEqual({ code: "A321", first: "2026-11-21", n: 2 });
  });
});

describe("lookupRoutes（焦點航班的航線）", () => {
  const acs = [{ flight: "CAL935 " }, { flight: "EVA145" }, { flight: "N123AB" }, { flight: "" }, { flight: "CAL935" }, { flight: "UIA9177" }];
  it("只查有正常班號、快取沒有的；同班號只問一次；每輪最多 2 個", async () => {
    const asked: string[] = [];
    const routes: Record<string, object> = {};
    const changed = await lookupRoutes(acs, routes, T0, async (cs: string, now: number) => (asked.push(cs), { at: now, o: { i: "KHH" }, d: { i: "HKG" } }));
    expect(changed).toBe(true);
    expect(asked).toEqual(["CAL935", "EVA145"]); // N123AB（註冊號）、空白不查；CAL935 只問一次；每輪 2 個
    expect(Object.keys(routes).sort()).toEqual(["CAL935", "EVA145"]);
  });
  it("快取 12 小時內不重查、查不到的 3 小時後再試、網路錯誤就停", async () => {
    const asked: string[] = [];
    const routes: Record<string, { at?: number; miss?: number; o?: object; d?: object }> = { CAL935: { at: T0 - 11 * 3600_000, o: {}, d: {} }, EVA145: { miss: 1, at: T0 - 4 * 3600_000 }, UIA9177: { miss: 1, at: T0 - 1 * 3600_000 } };
    await lookupRoutes(acs, routes, T0, async (cs: string) => (asked.push(cs), null));
    expect(asked).toEqual(["EVA145"]); // CAL935 還新鮮、UIA9177 的 miss 還沒到 3 小時；EVA145 的 miss 過期了；回 null → 停
    expect(routes.EVA145.miss).toBe(1);
    const asked2: string[] = [];
    await lookupRoutes(acs, { CAL935: { at: T0 - 13 * 3600_000, o: {}, d: {} } }, T0, async (cs: string, now: number) => (asked2.push(cs), { miss: 1, at: now }));
    expect(asked2[0]).toBe("CAL935"); // 超過 12 小時重查
  });
});

describe("totals（永不歸零的累計架次，2026-12-09）", () => {
  const DAY = 86400_000;
  const planes = (n: number, tag: string): Plane[] => Array.from({ length: n }, (_, i) => ({ hex: `${tag}${i}`, seen: 0 }));

  it("同一天、同一架不重複算：輪詢多次、重啟（存檔再讀回來）都一樣", () => {
    let s = applySample(null, ok(planes(3, "a")), T0);
    for (let i = 1; i <= 50; i++) s = applySample(s, ok(planes(3, "a")), T0 + i * 2000); // 2 秒一次
    s = JSON.parse(JSON.stringify(s)); // 重啟：從檔案讀回來
    s = applySample(s, ok([...planes(3, "a"), ...planes(1, "b")]), T0 + 120_000);
    expect(totals(s)).toMatchObject({ unique: 4, days: 1, from: "2026-11-21" });
  });

  it("跨日累加：每天各算一次，同一架隔天再來算第二次（架次）", () => {
    let s = applySample(null, ok(planes(2, "a")), T0);
    s = applySample(s, ok(planes(2, "a")), T0 + DAY);
    s = applySample(s, ok(planes(5, "c")), T0 + 2 * DAY);
    expect(totals(s)).toMatchObject({ unique: 9, peak: 5, days: 3, from: "2026-11-21" });
    const d = detail(s, T0 + 2 * DAY);
    if (!("total" in d)) throw new Error("detail 沒有 total");
    expect(d.total).toEqual({ unique: 9, peak: 5, days: 3 }); // /radar 頁同一個數字
  });

  it("超過 120 天被刪掉的日子併進 archived：累計不減、起算日不往後滑、只併一次", () => {
    let s = applySample(null, ok(planes(4, "a")), T0); // 第 0 天：4 架
    s = applySample(s, ok(planes(6, "b")), T0 + 60 * DAY); // 第 60 天：6 架
    expect(totals(s)).toMatchObject({ unique: 10, days: 2 });
    s = applySample(s, ok(planes(1, "c")), T0 + 121 * DAY); // 第 0 天過期
    expect(Object.keys(s.days)).toHaveLength(2);
    expect(s.archived).toEqual({ unique: 4, peak: 4, days: 1 });
    expect(totals(s)).toMatchObject({ unique: 11, peak: 6, days: 3, from: "2026-11-21" });
    for (let i = 1; i <= 20; i++) s = applySample(s, ok(planes(1, "c")), T0 + 121 * DAY + i * 2000);
    s = JSON.parse(JSON.stringify(s));
    s = applySample(s, ok(planes(1, "c")), T0 + 122 * DAY); // 隔天，第 0 天已經不在 days 裡，不會再被併一次
    expect(s.archived.unique).toBe(4);
    expect(totals(s)?.unique).toBe(12);
  });

  it("起始值：剛部署、舊檔沒有 archived → 就是現在 days 的加總（120 天加總），之後照樣累加", () => {
    const old = { since: "2026-11-21", status: {}, days: { "2026-11-21": { unique: 100 }, "2026-11-22": { unique: 50 } }, today: { date: "2026-11-22", seen: {} } };
    expect(totals(old)).toMatchObject({ unique: 150, days: 2, from: "2026-11-21" });
    const s = applySample(old, ok(planes(2, "a")), T0 + DAY);
    expect(s.archived).toEqual({ unique: 0, peak: 0, days: 0 });
    expect(totals(s)?.unique).toBe(152);
  });

  it("檔案壞掉的退路：archived 欄位亂寫當 0、since 不是日期退回最早一天、沒資料回 null（不會是 NaN）", () => {
    const days = { "2026-12-01": { unique: 7, peak: 2 }, "2026-12-02": { unique: 3, peak: 5 } };
    expect(totals({ since: "2026-11-21", days, archived: { unique: "x", peak: NaN, days: -5 } })).toMatchObject({ unique: 10, peak: 5, days: 2 });
    expect(totals({ since: "亂碼", days, archived: null })).toMatchObject({ unique: 10, from: "2026-12-01" });
    expect(totals({ since: "2026-11-21", days: {} })).toMatchObject({ unique: 0, from: "2026-11-21" });
    expect(totals({ days: {} })).toBeNull();
    expect(totals(null)).toBeNull();
    expect(totals({})).toBeNull();
    expect(totals({ since: "2026-11-21", days: { "2026-12-01": null } })).toMatchObject({ unique: 0, days: 1 });
  });

  it("archived 被寫壞的檔案，下一輪 applySample 照樣能跑、累計不丟", () => {
    const bad = { since: "2026-11-21", status: {}, days: { "2026-11-21": { unique: 5, peak: 1 } }, archived: "oops", today: { date: "2026-11-21", seen: {} } };
    const s = applySample(bad, ok(planes(1, "a")), T0);
    expect(totals(s)?.unique).toBe(6);
  });
});
