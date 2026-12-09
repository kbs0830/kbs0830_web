import { describe, expect, it } from "vitest";
import sectionsFile from "../data/sections.json";
import { CITY_PAIRS, cityTimes, corridorBar, dirLabel, headline, joinRows, landmarkKm, parseLive, roadDirLabel, roadShort, sortRows, sumRoute, type LiveSection, type Section } from "./model";

const REAL = (sectionsFile as { sections: Section[] }).sections;

const sec = (id: string, lo: number, hi: number, o: Partial<Section> = {}): Section => ({ id, road: "國道1號", dir: "S", lo, hi, len: hi - lo, from: `${lo}`, to: `${hi}`, limit: 100, ...o });
const liveMap = (xs: LiveSection[]) => new Map(xs.map((x) => [x.id, x]));
const L = (id: string, speed: number, level: LiveSection["level"], timeSec = 60): LiveSection => ({ id, speed, level, timeSec });

describe("parseLive", () => {
  const item = (o: Record<string, unknown>) => ({ SectionID: "0001", TravelTime: 59, TravelSpeed: 62, CongestionLevel: "2", ...o });
  it("字串等級、時間欄位轉成數字，取來源時間", () => {
    const s = parseLive({ SrcUpdateTime: "2026-12-06T18:37:00+08:00", LiveTraffics: [item({})] });
    expect(s.sections).toEqual([{ id: "0001", timeSec: 59, speed: 62, level: 2 }]);
    expect(s.updatedAt).toBe(Date.parse("2026-12-06T18:37:00+08:00"));
  });
  it("缺欄位、無資料（等級 -1）、速度 0 的單筆跳過，不炸", () => {
    const s = parseLive({
      LiveTraffics: [item({}), item({ SectionID: "0002", CongestionLevel: "-1", TravelSpeed: -1 }), item({ SectionID: "0003", TravelTime: undefined }), item({ SectionID: "0004", TravelSpeed: 0 }), null, item({ SectionID: undefined }), item({ SectionID: "0005", CongestionLevel: "9" })],
    }, 123);
    expect(s.sections.map((x) => x.id)).toEqual(["0001"]);
    expect(s.updatedAt).toBe(123); // 沒給來源時間 → 抓取時間
  });
  it("整份壞掉丟例外（不要回空資料蓋掉上一次的快取）", () => {
    expect(() => parseLive(null)).toThrow();
    expect(() => parseLive({})).toThrow();
    expect(() => parseLive({ LiveTraffics: [] })).toThrow();
    expect(() => parseLive({ LiveTraffics: [{ SectionID: "x" }] })).toThrow();
  });
});

describe("壅塞排行", () => {
  const rows = [
    { id: "b", speed: 30, timeSec: 100 },
    { id: "a", speed: 30, timeSec: 50 },
    { id: "c", speed: 90, timeSec: 10 },
    { id: "d", speed: 15, timeSec: 800 },
  ];
  it("慢→快、快→慢，同速依 id 穩定", () => {
    expect(sortRows(rows, "speed", "asc").map((r) => r.id)).toEqual(["d", "a", "b", "c"]);
    expect(sortRows(rows, "speed", "desc").map((r) => r.id)).toEqual(["c", "a", "b", "d"]);
  });
  it("依通過時間排序", () => {
    expect(sortRows(rows, "time", "desc").map((r) => r.id)).toEqual(["d", "b", "a", "c"]);
  });
  it("不改動原陣列；空陣列不炸", () => {
    const copy = [...rows];
    sortRows(rows, "speed", "asc");
    expect(rows).toEqual(copy);
    expect(sortRows([], "speed", "asc")).toEqual([]);
  });
});

describe("headline", () => {
  const statics = [sec("1", 0, 5), sec("2", 5, 10, { dir: "N" }), sec("3", 10, 12)];
  const snap = { updatedAt: 0, sections: [L("1", 25, 4), L("2", 15, 5), L("3", 90, 1), L("999", 5, 5)] };
  it("最慢一段、壅塞段數（等級 4、5）；靜態資料沒有的 id 不算", () => {
    const h = headline(joinRows(snap, statics));
    expect(h.total).toBe(3);
    expect(h.congested).toBe(2);
    expect(h.worst?.id).toBe("2");
  });
  it("沒有資料時 worst 是 null", () => {
    expect(headline([])).toEqual({ congested: 0, total: 0, worst: null });
  });
});

describe("路名標籤", () => {
  it("國道簡稱與方向", () => {
    expect(roadShort("國道1號")).toBe("國1");
    expect(roadShort("國道3甲")).toBe("國道3甲"); // 沒有「號」就照舊，不亂改
    expect(roadShort("國道1號汐止五股高架道路")).toBe("國1 汐止五股高架");
    expect(roadShort("臺76線")).toBe("臺76線");
    expect(roadDirLabel("國道3號", "N")).toBe("國3 北上");
    expect(dirLabel("X")).toBe("X");
  });
});

describe("城市間行車時間", () => {
  // 三段相接：0～10、10～20、20～30，各 100 秒
  const statics = [sec("a", 0, 10, { to: "台北" }), sec("b", 10, 20, { from: "台北", to: "新竹" }), sec("c", 20, 30, { from: "新竹" })];
  const all = liveMap([L("a", 100, 1, 100), L("b", 100, 1, 100), L("c", 100, 1, 100)]);
  it("把路段旅行時間加總，並算平均時速與照速限的時間", () => {
    const r = sumRoute(statics, all, "國道1號", "S", 0, 30)!;
    expect(r.nowSec).toBe(300);
    expect(r.km).toBe(30);
    expect(r.limitSec).toBeCloseTo(1080); // 30 km／100 km/h
    expect(r.avgSpeed).toBeCloseTo(360);
  });
  it("中間缺一段即時資料 → null，不硬算", () => {
    expect(sumRoute(statics, liveMap([L("a", 1, 1), L("c", 1, 1)]), "國道1號", "S", 0, 30)).toBeNull();
  });
  it("里程有缺口、或起訖對不上路段邊界 → null", () => {
    expect(sumRoute([statics[0], statics[2]], all, "國道1號", "S", 0, 30)).toBeNull();
    expect(sumRoute(statics, all, "國道1號", "S", 0, 25)).toBeNull();
    expect(sumRoute(statics, all, "國道1號", "S", 5, 30)).toBeNull();
    expect(sumRoute([], all, "國道1號", "S", 0, 30)).toBeNull();
    expect(sumRoute(statics, all, "國道1號", "S", 30, 0)).toBeNull();
  });
  it("任何一段沒有速限 → 不給照速限的時間，但現在的時間照算", () => {
    const r = sumRoute([statics[0], { ...statics[1], limit: null }], liveMap([L("a", 1, 1, 10), L("b", 1, 1, 20)]), "國道1號", "S", 0, 20)!;
    expect(r.limitSec).toBeNull();
    expect(r.nowSec).toBe(30);
  });
  it("交流道名稱不唯一或找不到 → 沒有里程", () => {
    expect(landmarkKm(statics, "國道1號", "台北")).toBe(10);
    expect(landmarkKm(statics, "國道1號", "不存在")).toBeNull();
    expect(landmarkKm([...statics, sec("d", 40, 50, { to: "台北" })], "國道1號", "台北")).toBeNull();
  });
  it("cityTimes：缺名稱的城市整組不出現，空資料不炸", () => {
    expect(cityTimes([], new Map())).toEqual([]);
    // 只有台北、新竹兩個地標 → 只剩「台北→新竹」一組（南下；北上這個假資料沒有）
    const r = cityTimes(statics, all);
    expect(r.map((x) => `${x.from}${x.to}${x.dir}`)).toEqual(["台北新竹S"]);
  });
});

describe("真實路段檔", () => {
  // 每段時速 60 → 旅行時間 = 長度／60 小時；用來確認國 1 的真資料能連成台北～高雄
  const live = liveMap(REAL.map((s) => L(s.id, 60, 2, (s.len / 60) * 3600)));
  it("國 1 五個城市都找得到里程", () => {
    for (const c of ["台北", "新竹", "台中", "嘉義", "高雄"]) expect(landmarkKm(REAL, "國道1號", c), c).not.toBeNull();
  });
  it("每個組合南下、北上都算得出來，台北→高雄約 340 公里", () => {
    const r = cityTimes(REAL, live);
    expect(r).toHaveLength(CITY_PAIRS.length * 2);
    const tpe = r.find((x) => x.from === "台北" && x.to === "高雄" && x.dir === "S")!;
    expect(tpe.km).toBeGreaterThan(330);
    expect(tpe.km).toBeLessThan(350);
    expect(tpe.nowSec / 3600).toBeCloseTo(tpe.km / 60, 1);
    expect(tpe.limitSec).not.toBeNull();
  });
  it("拿掉國 1 中間一段的即時資料 → 跨過它的組合消失，其他照常", () => {
    const mid = REAL.find((s) => s.road === "國道1號" && s.dir === "S" && s.lo > 180 && s.lo < 200)!;
    const r = cityTimes(REAL, new Map([...live].filter(([id]) => id !== mid.id)));
    expect(r.find((x) => x.from === "台北" && x.to === "高雄" && x.dir === "S")).toBeUndefined();
    expect(r.find((x) => x.from === "台北" && x.to === "新竹" && x.dir === "S")).toBeDefined();
  });
  it("壅塞條：國 1、國 3 南下北上都有，寬度等於路段長度，地標由北到南", () => {
    for (const road of ["國道1號", "國道3號"]) {
      for (const dir of ["S", "N"]) {
        const bar = corridorBar(REAL, live, road, dir)!;
        expect(bar.segs.length).toBeGreaterThan(50);
        expect(bar.segs.every((s) => s.level === 2)).toBe(true);
        expect(bar.ticks.length).toBeGreaterThanOrEqual(4);
        const pos = bar.ticks.map((t) => t.pos);
        expect(pos).toEqual(pos.toSorted((a, b) => a - b));
        expect(pos.every((p) => p >= 0 && p <= 100)).toBe(true);
      }
    }
  });
  it("壅塞條：沒有即時資料的段 level 是 null，不算壅塞；沒有這條路回 null", () => {
    const bar = corridorBar(REAL, new Map(), "國道1號", "S")!;
    expect(bar.segs.every((s) => s.level === null && s.speed === null)).toBe(true);
    expect(bar.congested).toBe(0);
    expect(corridorBar(REAL, live, "不存在", "S")).toBeNull();
  });
});
