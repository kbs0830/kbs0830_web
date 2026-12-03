import { describe, expect, it } from "vitest";
import { DELAY_MS, buildFrame, keyMatches, liveDelayMs, recordTrack, routeOf, todayBest } from "./radar-live.js";

const T0 = Date.parse("2026-11-27T04:00:00Z");
const plane = (o = {}) => ({ hex: "AB12CD", flight: "EVA145  ", lat: 22.5742513, lon: 120.438995, seen_pos: 1, alt: 1275, speed: 151, track: 273, ...o });
const ok = (aircraft: object[]) => ({ reachable: true, rxConnected: true, shutdown: false, aircraft });
const names = { airlines: { EVA: "長榮航空" }, types: { A321: "A321" } };

describe("recordTrack", () => {
  it("座標進位到 4 位、呼號整理、沒座標／位置太舊的不記", () => {
    const t = recordTrack(null, ok([plane(), plane({ hex: "x1", lat: undefined }), plane({ hex: "x2", seen_pos: 120 })]), T0);
    expect(t.samples).toHaveLength(1);
    expect(t.samples[0].ac).toHaveLength(1);
    expect(t.samples[0].ac[0]).toMatchObject({ h: "ab12cd", f: "EVA145", la: 22.5743, lo: 120.439 });
  });
  it("20 分鐘以前的取樣會丟掉；離線記空取樣", () => {
    let t = recordTrack(null, ok([plane()]), T0);
    t = recordTrack(t, { reachable: false, rxConnected: false, shutdown: false, aircraft: [] }, T0 + 30 * 60_000);
    expect(t.samples).toHaveLength(1);
    expect(t.samples[0]).toMatchObject({ ok: false, ac: [] });
  });
});

describe("buildFrame（延遲＋不外流識別碼）", () => {
  const track = () => {
    let t = recordTrack(null, ok([plane()]), T0);
    t = recordTrack(t, ok([plane({ lat: 22.58 })]), T0 + 30_000);
    return recordTrack(t, ok([plane({ lat: 22.59 })]), T0 + 60_000);
  };
  it("比 now - DELAY_MS 新的取樣不會出現", () => {
    const f = buildFrame(track(), null, names, T0 + 30_000 + DELAY_MS); // 只有前兩筆夠舊
    expect(f.samples.map((s: { t: number }) => s.t)).toEqual([T0, T0 + 30_000]);
    expect(buildFrame(track(), null, names, T0 + DELAY_MS - 1).samples).toHaveLength(0);
  });
  it("地面、1,000 ft 以下、高度不明的位置也顯示（使用者 2026-11-29 要求），座標粗化到 3 位小數", () => {
    let t = recordTrack(null, ok([plane({ hex: "low1", flight: "CAL9", alt: 500 }), plane({ hex: "gnd1", flight: "CAL8", alt: "ground" }), plane({ hex: "unk1", flight: "CAL7", alt: undefined }), plane()]), T0);
    t = recordTrack(t, ok([plane()]), T0 + 30_000);
    const f = buildFrame(t, null, names, T0 + 30_000 + DELAY_MS);
    expect(f.samples[0].p).toHaveLength(4);
    expect(f.samples[0].p.map((r: (number | null)[]) => r[3]).sort((x: number | null, y: number | null) => (x ?? -1) - (y ?? -1))).toEqual([null, 0, 500, 1275]);
    expect(f.samples[0].p[0][1]).toBe(22.574);
    expect(f.samples[0].p[0][2]).toBe(120.439);
  });
  it("輸出沒有 hex，id 同一天固定、換日會變", () => {
    const f = buildFrame(track(), { ab12cd: { t: "A321" } }, names, T0 + 60_000 + DELAY_MS);
    const json = JSON.stringify(f);
    expect(json).not.toMatch(/ab12cd/i);
    const id = f.samples[0].p[0][0];
    expect(f.samples[2].p[0][0]).toBe(id);
    expect((f.info as Record<string, unknown>)[id]).toMatchObject({ f: "EVA145", al: "EVA", an: "長榮航空", ty: "A321", tn: "A321" });
    const nextDay = buildFrame(recordTrack(null, ok([plane()]), T0 + 86400_000), null, names, T0 + 86400_000 + DELAY_MS);
    expect(nextDay.samples[0].p[0][0]).not.toBe(id);
  });
});

describe("剛剛經過", () => {
  it("已經離開畫面的才算、最多 12 班、同班號只留最新、時間在延遲之後的不出現", () => {
    let t = null as ReturnType<typeof recordTrack> | null;
    // 6 班不同航班，依序只出現在一個取樣；另一班（CAL1）一直在畫面上
    ["CAL11", "CAL12", "CAL13", "CAL14", "CAL15", "CAL16"].forEach((f, i) => {
      t = recordTrack(t, ok([plane({ hex: `h${i}`, flight: f }), plane({ hex: "stay", flight: "CAL1" })]), T0 + i * 30_000);
    });
    for (let i = 7; i < 12; i++) t = recordTrack(t, ok([plane({ hex: "stay", flight: "CAL1" })]), T0 + i * 30_000);
    const now = T0 + 11 * 30_000 + DELAY_MS;
    const f = buildFrame(t, null, names, now);
    const flights = f.recent.map((r: { f: string }) => r.f);
    expect(flights).toEqual(["CAL16", "CAL15", "CAL14", "CAL13", "CAL12", "CAL11"]); // 最新的在前、沒有 5 班的上限（最多 12 班）
    expect(flights).not.toContain("CAL1"); // 還在畫面上
    expect(JSON.stringify(f.recent)).not.toMatch(/h\d|stay/); // 沒有 hex
    // 畫面時間之後才離開的不算（還沒「發生」）
    expect(buildFrame(t, null, names, T0 + DELAY_MS).recent).toEqual([]);
  });
});

describe("上一班／今天幾班跟「剛剛經過」一致（2026-12-02 直播畫面三個數字互相矛盾）", () => {
  // T0 = 台灣 12:00。前一天 23:38 有一班 CI5868；今天 00:42 只有一架沒呼號的飛機（任何訊號都算，但不是航班）
  const lateNight = Date.parse("2026-12-01T15:38:00Z"); // 台灣 12/01 23:38
  const after = Date.parse("2026-12-01T16:42:00Z"); // 台灣 12/02 00:42
  it("沒呼號的飛機不影響 lastFlightAt、todayFlights；兩者都跟 recent 列表對得上", () => {
    let t = recordTrack(null, ok([plane({ hex: "ci5868", flight: "CAL5868" })]), lateNight);
    t = recordTrack(t, ok([]), lateNight + 30_000);
    t = recordTrack(t, ok([{ hex: "nocall", seen: 1 }]), after);
    const f = buildFrame(t, null, names, after + 90_000);
    expect(f.recent.map((r: { f: string }) => r.f)).toEqual(["CAL5868"]);
    expect(f.lastFlightAt).toBe(lateNight); // 不是 00:42
    expect(f.lastFlightAt).toBe(f.recent[0].t); // 跟列表第一筆同一個時間
    expect(f.todayFlights).toBe(0); // 今天還沒有航班
  });
  it("今天的航班算進 todayFlights，隔天歸零；hex 不外流", () => {
    let t = recordTrack(null, ok([plane({ hex: "a1", flight: "CAL1" }), plane({ hex: "a2", flight: "EVA2" }), plane({ hex: "a3", flight: "N123AB" })]), after);
    t = recordTrack(t, ok([plane({ hex: "a1", flight: "CAL1" })]), after + 30_000);
    const f = buildFrame(t, null, names, after + 120_000);
    expect(f.todayFlights).toBe(2); // N123AB 沒有正常班號不算
    expect(JSON.stringify(f)).not.toMatch(/"a1"|"a2"/);
    const next = buildFrame(recordTrack(t, ok([]), after + 86_400_000), null, names, after + 86_400_000 + 120_000);
    expect(next.todayFlights).toBe(0);
  });
});

describe("只收到部分訊號（沒座標）的班次不會憑空消失", () => {
  it("剛收到、還沒滿 1 分鐘、也不在地圖上：直接列進剛剛經過，上一班跟列表第一筆一致", () => {
    const noPos = { hex: "np1", flight: "SIA605", seen: 1, alt: 9000 };
    const t = recordTrack(null, ok([noPos]), T0);
    const f = buildFrame(t, null, names, T0 + 10_000, null, 0);
    expect(f.recent.map((r: { f: string }) => r.f)).toEqual(["SIA605"]);
    expect(f.lastFlightAt).toBe(f.recent[0].t);
  });
  it("還在地圖上（有座標）的不算經過", () => {
    const t = recordTrack(null, ok([plane({ hex: "on1", flight: "CAL1" })]), T0);
    const f = buildFrame(t, null, names, T0 + 10_000, null, 0);
    expect(f.recent).toEqual([]);
    expect(f.lastFlightAt).toBeNull();
  });
});

describe("飛機詳細資料", () => {
  it("註冊號、製造商、全名、所屬公司、國別會帶進 info；沒有的欄位不出現；hex 不外流", () => {
    const t = recordTrack(null, ok([plane()]), T0);
    const types = { ab12cd: { t: "A321", v: 2, r: "B-16201", m: "Airbus", n: "A321 211", o: "EVA Air", c: "TW" } };
    const f = buildFrame(t, types, names, T0 + DELAY_MS + 1000);
    const id = f.samples[0].p[0][0];
    expect((f.info as Record<string, unknown>)[id]).toMatchObject({ rg: "B-16201", mf: "Airbus", ft: "A321 211", ow: "EVA Air", cc: "TW" });
    expect(JSON.stringify(f)).not.toMatch(/ab12cd/i);
    const bare = buildFrame(t, { ab12cd: { t: "A321" } }, names, T0 + DELAY_MS + 1000);
    expect(Object.keys((bare.info as Record<string, object>)[id])).not.toContain("rg");
  });
  it("沒有正常航班代碼的飛機（私人機、軍機）不帶任何詳細資料", () => {
    const t = recordTrack(null, ok([plane({ hex: "pr1", flight: "N123AB" })]), T0);
    const f = buildFrame(t, { pr1: { t: "C172", v: 2, r: "N123AB", o: "John Doe", c: "US" } }, names, T0 + DELAY_MS + 1000);
    const id = f.samples[0].p[0][0];
    expect((f.info as Record<string, object>)[id]).toEqual({ f: "", al: null, an: null, ty: "C172", tn: "C172" });
    expect(JSON.stringify(f)).not.toMatch(/John Doe|N123AB/);
  });

  it("剛剛經過也不含私人機：沒有正常班號的不進清單、也不帶註冊號與所屬人", () => {
    let t = recordTrack(null, ok([plane({ hex: "pr1", flight: "N123AB", alt: 5000 }), plane({ hex: "ok1", flight: "EVA145" })]), T0);
    t = recordTrack(t, ok([]), T0 + 30_000);
    const types = { pr1: { t: "C172", v: 2, r: "N123AB", o: "John Doe", c: "US" }, ok1: { t: "A321", v: 2, r: "B-16201", o: "EVA Air", c: "TW" } };
    const f = buildFrame(t, types, names, T0 + 30_000 + DELAY_MS + 120_000);
    expect(f.recent.map((r: { f: string }) => r.f)).toEqual(["EVA145"]);
    expect(JSON.stringify(f)).not.toMatch(/John Doe|N123AB/);
  });

  it("沒解出座標、但有正常班號的飛機也列進剛剛經過（畫不到地圖上）；沒班號的不列", () => {
    const noPos = { hex: "np1", flight: "KAL123", seen: 2, alt: 9000 };
    let t = recordTrack(null, ok([noPos, { hex: "np2", seen: 1 }]), T0);
    t = recordTrack(t, ok([]), T0 + 30_000);
    const f = buildFrame(t, null, names, T0 + 30_000 + DELAY_MS + 120_000);
    expect(f.samples.every((s: { p: unknown[] }) => s.p.length === 0)).toBe(true); // 地圖上沒有
    expect(f.recent.map((r: { f: string }) => r.f)).toEqual(["KAL123"]);
  });
});

describe("routeOf／buildFrame 帶航線（焦點航班卡片）", () => {
  const routes = {
    EVA145: {
      at: 1, v: 1, fi: "BR145", cs: "EVA",
      o: { i: "KHH", c: "RCKH", n: "Kaohsiung International Airport", m: "Kaohsiung (Xiaogang)", k: "TW", la: 22.577, lo: 120.35, el: 31 },
      d: { i: "NRT", c: "RJAA", n: "Narita International Airport", m: "Tokyo", k: "JP", la: 35.765, lo: 140.386, el: 141 },
    },
    NOPE1: { miss: 1, at: 1 },
  };
  it("機場用中文名、國碼轉中文；沒有的機場退回英文城市名；查不到的班號沒有 rt", () => {
    const r = routeOf(routes, "EVA145");
    expect(r).toMatchObject({ fi: "BR145", cs: "EVA", o: { i: "KHH", n: "高雄", kn: "台灣", la: 22.577 }, d: { i: "NRT", n: "東京成田", kn: "日本", el: 141 } });
    expect(routeOf({ X1: { at: 1, o: { i: "ZZZ", m: "Somewhere" }, d: { i: "KHH" } } }, "X1")).toMatchObject({ o: { n: "Somewhere" }, d: { n: "高雄" } });
    expect(routeOf(routes, "NOPE1")).toBeNull();
    expect(routeOf(routes, "CAL1")).toBeNull();
    expect(routeOf(null, "EVA145")).toBeNull();
  });
  it("buildFrame：商用班號帶 rt、沒班號（私人機）不帶；剛剛經過也帶", () => {
    let t = recordTrack(null, ok([plane(), plane({ hex: "pr1vat", flight: "B12345" })]), T0);
    t = recordTrack(t, ok([plane()]), T0 + 30_000);
    const f = buildFrame(t, null, names, T0 + 30_000 + DELAY_MS, routes);
    type RtInfo = { rt?: { d: { i: string } } };
    const withRt = Object.values(f.info as Record<string, RtInfo>).filter((i) => i.rt);
    expect(withRt).toHaveLength(1);
    expect(withRt[0].rt?.d.i).toBe("NRT");
    const later = buildFrame(t, null, names, T0 + 30_000 + 3600_000, routes);
    expect((later.recent as { f: string; rt?: { d: { i: string } } }[]).find((r) => r.f === "EVA145")?.rt?.d.i).toBe("NRT");
    expect(buildFrame(t, null, names, T0 + 30_000 + DELAY_MS).samples.length).toBeGreaterThan(0); // routes 省略也能用
  });
});

describe("今天之最（recordBest／todayBest）", () => {
  const names2 = { airlines: { EVA: "長榮航空", CAL: "中華航空" }, types: { B77W: "777-300ER" } };
  it("連續兩筆差不多才算數：跳針的一筆、非商用班號、不合理的值不記", () => {
    let t = recordTrack(null, ok([plane({ alt: 38000, speed: 520 }), plane({ hex: "pv1", flight: "N123AB", alt: 45000, speed: 600 })]), T0);
    expect(t.best).toEqual({ date: "2026-11-27" }); // 第一筆沒有前一筆可比
    t = recordTrack(t, ok([plane({ alt: 38100, speed: 525 }), plane({ hex: "pv1", flight: "N123AB", alt: 45000, speed: 600 })]), T0 + 2000);
    expect(t.best.hi).toMatchObject({ f: "EVA145", v: 38100, h: "ab12cd" });
    expect(t.best.fast).toMatchObject({ f: "EVA145", v: 525 });
    t = recordTrack(t, ok([plane({ alt: 49000, speed: 740 })]), T0 + 4000); // 跳針：跟上一筆差太多
    expect(t.best.hi.v).toBe(38100);
    expect(t.best.fast.v).toBe(525);
  });
  it("換日重新算", () => {
    let t = recordTrack(null, ok([plane({ alt: 38000 })]), T0);
    t = recordTrack(t, ok([plane({ alt: 38000 })]), T0 + 2000);
    expect(t.best.hi.v).toBe(38000);
    t = recordTrack(t, ok([plane({ alt: 20000 })]), T0 + 86400_000);
    expect(t.best).toEqual({ date: "2026-11-28" });
  });
  it("todayBest：機型、航線最遠；輸出沒有 hex", () => {
    let t = recordTrack(null, ok([plane({ alt: 38000, speed: 520 })]), T0);
    t = recordTrack(t, ok([plane({ alt: 38000, speed: 520 })]), T0 + 2000);
    t.recent = { ab12cd: { f: "EVA145", t: T0 }, cc0001: { f: "CAL6", t: T0 } };
    const routes = {
      EVA145: { o: { i: "KHH", la: 22.577, lo: 120.35 }, d: { i: "TPE", la: 25.08, lo: 121.23 } },
      CAL6: { o: { i: "TPE", la: 25.08, lo: 121.23 }, d: { i: "LAX", la: 33.94, lo: -118.41 } },
    };
    const b = todayBest(t, { ab12cd: { t: "B77W" } }, names2, routes, T0 + 5000);
    expect(b?.hi).toEqual({ f: "EVA145", an: "長榮航空", tn: "777-300ER", v: 38000 });
    expect(b?.far).toMatchObject({ f: "CAL6", an: "中華航空", o: "TPE", d: "LAX" });
    expect(b?.far?.km).toBeGreaterThan(10_000);
    expect(JSON.stringify(b)).not.toMatch(/ab12cd|cc0001/i);
    expect(todayBest(t, null, names2, routes, T0 + 86400_000)).toBeNull(); // 隔天：昨天的不算
  });
});

describe("航線要經過地圖附近（adsbdb 給錯的航線不採用）", () => {
  const ap = (i: string, la: number, lo: number) => ({ i, la, lo });
  const routes = {
    UAL838: { fi: "UA838", o: ap("NRT", 35.765, 140.386), d: ap("SFO", 37.619, -122.375) }, // 錯資料：8,228 km、離地圖幾千 km
    HVN431: { fi: "VN431", o: ap("ICN", 37.469, 126.451), d: ap("DAD", 16.044, 108.199) }, // 偏離直線約 620 km，正常
    EVA145: { fi: "BR145", o: ap("KHH", 22.577, 120.35), d: ap("NRT", 35.765, 140.386) },
  };
  it("UAL838 擋掉、HVN431 與 KHH 出發的通過", () => {
    expect(routeOf(routes, "UAL838")).toBeNull();
    expect(routeOf(routes, "HVN431")).toMatchObject({ fi: "VN431" });
    expect(routeOf(routes, "EVA145")).toMatchObject({ fi: "BR145" });
  });
  it("今天之最：錯航線不會當最遠，班號顯示旅客班號", () => {
    let t = recordTrack(null, ok([plane({ alt: 38000, speed: 520 })]), T0);
    t = recordTrack(t, ok([plane({ alt: 38000, speed: 520 })]), T0 + 2000);
    t.recent = { a1: { f: "UAL838", t: T0 }, a2: { f: "HVN431", t: T0 }, ab12cd: { f: "EVA145", t: T0 } };
    const b = todayBest(t, null, { airlines: {}, types: {} }, routes, T0 + 5000);
    expect(b?.far?.f).toBe("VN431");
    expect(b?.hi?.f).toBe("BR145");
  });
});

describe("公開延遲與直播金鑰（2026-12-03）", () => {
  it("預設延遲 5 分鐘；RADAR_LIVE_DELAY_MIN 可調，不合法的退回預設，上限 30 分鐘", () => {
    expect(DELAY_MS).toBe(5 * 60_000);
    expect(liveDelayMs({})).toBe(5 * 60_000);
    expect(liveDelayMs({ RADAR_LIVE_DELAY_MIN: "2" })).toBe(2 * 60_000);
    expect(liveDelayMs({ RADAR_LIVE_DELAY_MIN: "0" })).toBe(0);
    expect(liveDelayMs({ RADAR_LIVE_DELAY_MIN: "abc" })).toBe(5 * 60_000);
    expect(liveDelayMs({ RADAR_LIVE_DELAY_MIN: "-1" })).toBe(5 * 60_000);
    expect(liveDelayMs({ RADAR_LIVE_DELAY_MIN: " " })).toBe(5 * 60_000);
    expect(liveDelayMs({ RADAR_LIVE_DELAY_MIN: "999" })).toBe(30 * 60_000);
  });
  it("keyMatches：對的才 true；沒帶、錯的、空字串、伺服器沒設金鑰一律 false", () => {
    expect(keyMatches("abc123", "abc123")).toBe(true);
    expect(keyMatches("abc124", "abc123")).toBe(false);
    expect(keyMatches("abc123456", "abc123")).toBe(false);
    expect(keyMatches(null, "abc123")).toBe(false);
    expect(keyMatches("", "")).toBe(false);
    expect(keyMatches("abc123", undefined)).toBe(false);
    expect(keyMatches("", "abc123")).toBe(false);
  });
  it("buildFrame：預設延遲 5 分鐘並照實回傳 delayMs；傳 0 就是即時", () => {
    let t = recordTrack(null, ok([plane()]), T0);
    t = recordTrack(t, ok([plane({ lat: 22.6 })]), T0 + 3 * 60_000);
    const now = T0 + 4 * 60_000;
    const delayed = buildFrame(t, null, names, now);
    expect(delayed.delayMs).toBe(5 * 60_000);
    expect(delayed.samples).toHaveLength(0); // now - 5 分鐘 < T0
    const live = buildFrame(t, null, names, now, null, 0);
    expect(live.delayMs).toBe(0);
    expect(live.samples.map((x: { t: number }) => x.t)).toEqual([T0, T0 + 3 * 60_000]);
  });
});
