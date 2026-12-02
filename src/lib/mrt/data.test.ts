import { describe, expect, it } from "vitest";
import { ALL_STATIONS, formatCode, KRTC_STATIONS, lineOf, lookup, neighbors, ordinalOf, sortStations, TRTC_STATIONS, transferStations } from "./data";
import { CROSS_PLATFORM, transferKind, TRTC_TRANSFERS } from "./platforms";
import { MRT_CODES_FAQ, MRT_CROSS_FAQ, MRT_PLATFORMS_FAQ } from "./faq";

const HAN = /[\u3400-\u9fff]/;

describe("站號查詢", () => {
  it("BL12 是台北車站，轉乘 R10", () => {
    const h = lookup("bl12");
    expect(h).toHaveLength(1);
    expect(h[0].station.zh).toBe("台北車站");
    expect(h[0].station.codes).toEqual(["R10", "BL12"]);
  });
  it("R10 北捷高捷各一筆；高雄不補零，R03 也找得到 R3", () => {
    expect(lookup("R10").map((h) => h.station.zh).toSorted()).toEqual(["台北車站", "美麗島"].toSorted());
    expect(lookup("R03").map((h) => h.station.zh).toSorted()).toEqual(["小港", "台北101/世貿"].toSorted());
    expect(lookup("O05").map((h) => h.station.zh).toSorted()).toEqual(["古亭", "美麗島"].toSorted());
  });
  it("站名中英文都找得到", () => {
    expect(lookup("美麗島")[0].station.codes).toEqual(["R10", "O5"]);
    expect(lookup("formosa")[0].station.zh).toBe("美麗島");
    expect(lookup("")).toEqual([]);
    expect(lookup("zzzz")).toEqual([]);
  });
  it("編號格式：北捷補兩位、高捷不補", () => {
    expect(formatCode("trtc", "R5")).toBe("R05");
    expect(formatCode("krtc", "R03")).toBe("R3");
    expect(formatCode("trtc", "R22A")).toBe("R22A");
  });
  it("前後站：台北支線不接主線、高雄 R4A 在主線上", () => {
    const g = TRTC_STATIONS.find((s) => s.zh === "新北投")!;
    expect(neighbors(g, "R22A")).toEqual({});
    const r4 = KRTC_STATIONS.find((s) => s.codes[0] === "R4")!;
    expect(neighbors(r4, "R4").next?.code).toBe("R4A");
    const bl01 = TRTC_STATIONS.find((s) => s.codes[0] === "BL01")!;
    expect(ordinalOf(bl01, "BL01")).toBe(1);
    expect(lineOf("trtc", "BL01")?.zh).toBe("板南線");
  });
  it("每個站號都對得到路線，英文名沒有漢字", () => {
    for (const s of ALL_STATIONS) {
      expect(s.en, s.zh).not.toMatch(HAN);
      expect(s.en, s.zh).not.toBe("");
      for (const c of s.codes) expect(lineOf(s.system, c), `${s.zh} ${c}`).toBeTruthy();
    }
  });
  it("資料量與官方一致：北捷 122 個站號、13 個轉乘站；高捷捷運 38 站（39 個站號）、輕軌 38 站", () => {
    expect(TRTC_STATIONS.flatMap((s) => s.codes)).toHaveLength(122);
    expect(transferStations("trtc")).toHaveLength(13);
    expect(KRTC_STATIONS.filter((s) => s.system === "krtc")).toHaveLength(38);
    expect(KRTC_STATIONS.filter((s) => s.system === "klrt")).toHaveLength(38);
    expect(transferStations("krtc").map((s) => s.zh)).toEqual(["美麗島"]);
  });
});

describe("月台與平行轉乘資料", () => {
  it("轉乘站清單跟站號表算出來的 13 站一致，站號、英文名對得上", () => {
    expect(TRTC_TRANSFERS.map((t) => t.zh).toSorted()).toEqual(transferStations("trtc").map((s) => s.zh).toSorted());
    for (const t of TRTC_TRANSFERS) {
      const st = TRTC_STATIONS.find((s) => s.zh === t.zh)!;
      expect([...st.codes].toSorted(), t.zh).toEqual([...t.codes].toSorted());
      expect(st.en, t.zh).toBe(t.en);
      t.codes.forEach((c, i) => expect(lineOf("trtc", c)?.prefix).toBe(t.lines[i].prefix));
    }
  });
  it("平行轉乘 4 站：每站 4 個月台、上下層各兩條線、站號對得上", () => {
    expect(CROSS_PLATFORM.map((c) => c.zh)).toEqual(["古亭", "中正紀念堂", "西門", "東門"]);
    for (const c of CROSS_PLATFORM) {
      expect(c.stops).toHaveLength(4);
      for (const lv of ["upper", "lower"] as const) {
        const s = c.stops.filter((x) => x.level === lv);
        expect(s.map((x) => x.line).toSorted(), `${c.zh} ${lv}`).toEqual(c.codes.map((k) => lineOf("trtc", k)!.prefix).toSorted());
      }
      expect(TRTC_TRANSFERS.find((t) => t.zh === c.zh)?.lines.every((l) => l.type === "island-stacked")).toBe(true);
    }
  });
  it("同層＝同月台、不同層＝上下樓；東門上層是迴龍／蘆洲對淡水", () => {
    const gt = CROSS_PLATFORM[0];
    expect(transferKind(gt.stops[0], gt.stops[1])).toBe("same");
    expect(transferKind(gt.stops[0], gt.stops[3])).toBe("down");
    expect(transferKind(gt.stops[3], gt.stops[0])).toBe("up");
    const dm = CROSS_PLATFORM[3];
    expect(dm.stops[0].toZh).toBe("迴龍／蘆洲");
    expect(dm.stops[1].toZh).toBe("淡水／北投");
  });
  it("英文欄位沒有漢字", () => {
    for (const c of CROSS_PLATFORM) for (const s of c.stops) expect(`${s.toEn} ${s.floorEn}`).not.toMatch(HAN);
    for (const f of [...MRT_CODES_FAQ, ...MRT_PLATFORMS_FAQ, ...MRT_CROSS_FAQ]) {
      expect(f.qEn).toBeTruthy();
      expect(`${f.qEn} ${f.aEn}`).not.toMatch(HAN);
    }
  });
});

describe("排序", () => {
  const rows = KRTC_STATIONS.filter((s) => s.system === "krtc");
  it("依站號：R3、R4、R4A、R5…（數字不是字串排序），遞減反過來", () => {
    const asc = sortStations(rows, "code", "asc", false).map((s) => s.codes[0]);
    expect(asc.slice(0, 4)).toEqual(["R3", "R4", "R4A", "R5"]);
    expect(asc.indexOf("R9")).toBeLessThan(asc.indexOf("R10"));
    expect(sortStations(rows, "code", "desc", false).map((s) => s.codes[0])).toEqual(asc.toReversed());
  });
  it("依站名：中文與英文各自排序、不改動原陣列", () => {
    const copy = [...rows];
    const zh = sortStations(rows, "name", "asc", false).map((s) => s.zh);
    expect(zh).toEqual(zh.toSorted((a, b) => a.localeCompare(b, "zh-Hant")));
    const en = sortStations(rows, "name", "desc", true).map((s) => s.en);
    expect(en).toEqual(en.toSorted((a, b) => b.localeCompare(a, "en")));
    expect(rows).toEqual(copy);
  });
});
