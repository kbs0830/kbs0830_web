import { describe, expect, it } from "vitest";
import { addCsv, binOf, decodeDay, encodeDay, gantryKm, pairSpeeds, readTar, sectionSpeeds, BINS, type GantryInfo, type PairAcc } from "./downsample";
import { allDates, dayKey, dayLabel, HOLIDAYS, holidayDates } from "./holidays";

const G = new Map<string, GantryInfo>([
  ["01F0005S", { road: "國道1號", dir: "S", km: 0.5 }],
  ["01F0017S", { road: "國道1號", dir: "S", km: 1.7 }],
  ["01F0029S", { road: "國道1號", dir: "S", km: 2.9 }],
  ["03F0006S", { road: "國道3號", dir: "S", km: 0.6 }],
]);

describe("gantryKm／binOf", () => {
  it("門架編號裡的里程", () => {
    expect(gantryKm("01F0017N")).toBe(1.7);
    expect(gantryKm("03F4259N")).toBe(425.9);
    expect(gantryKm("05FR113S")).toBeNull();
  });
  it("時段 → 30 分鐘格", () => {
    expect(binOf("2026/02/18 00:00")).toBe(0);
    expect(binOf("2026/02/18 08:25")).toBe(16);
    expect(binOf("2026/02/18 08:30")).toBe(17);
    expect(binOf("2026/02/18 23:55")).toBe(47);
    expect(binOf("壞掉")).toBe(-1);
  });
});

describe("addCsv＋pairSpeeds", () => {
  it("只收小客車、主線，車輛數加權平均", () => {
    const acc: PairAcc = new Map();
    addCsv(
      acc,
      [
        "2026/02/18 08:00,01F0005S,01F0017S,31,100,30",
        "2026/02/18 08:05,01F0005S,01F0017S,31,40,10", // 同一格：(100×30＋40×10)／40＝85
        "2026/02/18 08:00,01F0005S,01F0017S,32,10,99", // 小貨車不收
        "2026/02/18 08:00,03F0006S,01F0017S,31,50,50", // 跨路（系統交流道）不收
        "2026/02/18 08:00,01F0017S,01F0029S,31,0,0", // 沒車
        "2026/02/18 08:00,01F0017S,01F0029S,31,250,40", // 車速離群
        "2026/02/18 03:00,01F0017S,01F0029S,31,4,2", // 半夜一兩台車
        "",
      ].join("\n"),
      G,
    );
    const v = pairSpeeds(acc);
    expect(v.get("01F0005S>01F0017S")![16]).toBe(85);
    expect(v.get("01F0005S>01F0017S")![0]).toBeNull();
    expect(v.has("03F0006S>01F0017S")).toBe(false);
    // 03:00 那格只有 2 輛，不到下限 → null；08:00 的 250 km/h 丟掉
    expect(v.get("01F0017S>01F0029S")!.every((x) => x === null)).toBe(true);
  });
});

describe("sectionSpeeds", () => {
  const pairs = new Map<string, (number | null)[]>([
    ["01F0005S>01F0017S", Array.from({ length: BINS }, (_, i) => (i === 0 ? null : 100))],
    ["01F0017S>01F0029S", Array.from({ length: BINS }, () => 50)],
  ]);
  it("跨兩個配對的路段用總長÷總時間合併", () => {
    // 1.1～2.3：前一對重疊 0.6 公里、100 km/h；後一對 0.6 公里、50 km/h → 1.2 ÷ (0.006＋0.012)＝66.67
    const out = sectionSpeeds(pairs, G, [{ id: "A", road: "國道1號", dir: "S", lo: 1.1, hi: 2.3 }]);
    expect(out.get("A")![1]).toBeCloseTo(66.67, 1);
    // 第 0 格前一對沒資料，剩下的 0.6 公里剛好是路段一半 → 照算 50
    expect(out.get("A")![0]).toBe(50);
  });
  it("覆蓋不到一半是 null；別條路、別方向不算；完全沒重疊的路段不出現", () => {
    const out = sectionSpeeds(pairs, G, [
      { id: "B", road: "國道1號", dir: "S", lo: 2.5, hi: 4.0 }, // 只重疊 0.4／1.5
      { id: "C", road: "國道1號", dir: "N", lo: 1.0, hi: 2.0 },
      { id: "D", road: "國道1號", dir: "S", lo: 10, hi: 12 },
    ]);
    expect(out.get("B")![5]).toBeNull();
    expect(out.has("C")).toBe(false);
    expect(out.has("D")).toBe(false);
  });
});

describe("encodeDay／decodeDay", () => {
  it("5 km/h 一格、沒資料是 _，來回一致", () => {
    const s = encodeDay([0, 3, 47.4, 100, 160, 999, null]);
    expect(s).toBe("019DPP_");
    expect(decodeDay(s)).toEqual([0, 5, 45, 100, 160, 160, null]);
  });
});

describe("readTar", () => {
  it("讀出一般檔案、跳過目錄", () => {
    const block = (name: string, body: string, type: string) => {
      const h = new Uint8Array(512);
      const enc = new TextEncoder();
      h.set(enc.encode(name), 0);
      h.set(enc.encode(body.length.toString(8).padStart(11, "0")), 124);
      h.set(enc.encode(type), 156);
      const data = new Uint8Array(Math.ceil(body.length / 512) * 512);
      data.set(enc.encode(body));
      return [h, data];
    };
    const parts = [...block("20260218/", "", "5"), ...block("20260218/08/a.csv", "x,y\n", "0"), new Uint8Array(1024)];
    const buf = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let o = 0;
    for (const p of parts) {
      buf.set(p, o);
      o += p.length;
    }
    const files = [...readTar(buf)].map(([n, d]) => [n, new TextDecoder().decode(d)]);
    expect(files).toEqual([["20260218/08/a.csv", "x,y\n"]]);
  });
});

describe("holidays", () => {
  it("66 天、每個連假多抓前一天、2021 與 2024 的 228 不收", () => {
    expect(allDates()).toHaveLength(66);
    expect(holidayDates(HOLIDAYS.cny.years[4])[0]).toBe("2026-02-13");
    expect(HOLIDAYS.cny.years.some((y) => y.year === 2021)).toBe(false);
    expect(HOLIDAYS["228"].years.map((y) => y.year)).toEqual([2022, 2023, 2025, 2026]);
  });
  it("春節用農曆對齊、228 用第 N 天", () => {
    const y26 = HOLIDAYS.cny.years[4];
    expect(dayKey("cny", y26, "2026-02-18")).toBe(2);
    expect(dayLabel("cny", 2)).toBe("初二");
    expect(dayLabel("cny", -1)).toBe("小年夜");
    expect(dayLabel("cny", -3)).toBe("除夕前 3 天");
    const t = HOLIDAYS["228"].years[3];
    expect(dayKey("228", t, "2026-02-26")).toBe(0);
    expect(dayLabel("228", 0)).toBe("前一天");
    expect(dayLabel("228", dayKey("228", t, "2026-03-01"))).toBe("第 3 天");
  });
});
