import { describe, expect, it } from "vitest";
import raw from "@/features/japan-stays/data/stays.json";
import { allMonths, baseMonth, breaks, delta, fmtCount, fmtPct, fmtPp, fmtShare, history, level, ranking, shiftYm, stat, stats, topByCount, type MonthRec, type Stays } from "./model";

const S = raw as Stays;

// 47 個縣都 0，只改前 3 個：方便手算
function rec(over: Partial<MonthRec> & { tw3: number[]; t3: number[] }): MonthRec {
  const z = () => Array<number | null>(47).fill(0);
  const t = z();
  const tw = z();
  over.t3.forEach((v, i) => (t[i] = v));
  over.tw3.forEach((v, i) => (tw[i] = v));
  return { src: "x", b: over.b ?? "room20", t, tw, e: over.e };
}

describe("月份計算", () => {
  it("shiftYm 跨年", () => {
    expect(shiftYm("2026-01", -1)).toBe("2025-12");
    expect(shiftYm("2025-12", 1)).toBe("2026-01");
    expect(shiftYm("2026-09", -12)).toBe("2025-09");
  });
  it("比較基準：去年同月、2019 同月", () => {
    expect(baseMonth("2026-09", "lastYear")).toBe("2025-09");
    expect(baseMonth("2026-02", "y2019")).toBe("2019-02");
  });
  it("allMonths：新→舊、頭尾都在", () => {
    const m = allMonths({ start: "2025-11", latest: "2026-02" });
    expect(m).toEqual(["2026-02", "2026-01", "2025-12", "2025-11"]);
  });
});

describe("占比、排行、誤差大", () => {
  const r = rec({ t3: [1000, 200, 50], tw3: [100, 100, 40], e: { tw: [2] } });
  it("占比＝台灣 ÷ 外國人合計；合計 0 時是 null", () => {
    expect(stat(r, "tw", 0).share).toBeCloseTo(0.1);
    expect(stat(r, "tw", 1).share).toBeCloseTo(0.5);
    expect(stat(r, "tw", 10).share).toBeNull();
    expect(stat(r, "tw", 2).err).toBe(true);
  });
  it("排行預設不列誤差大，開關打開才列；低→高反過來", () => {
    const list = stats(r, "tw");
    expect(ranking(list, "share", "desc", false)[0].i).toBe(1);
    expect(ranking(list, "share", "desc", true)[0].i).toBe(2); // 0.8 但誤差大
    expect(ranking(list, "share", "desc", false).some((x) => x.i === 2)).toBe(false);
    // 人數同為 100：同數照代碼，低→高時排在最後的是代碼大的那個
    expect(ranking(list, "count", "asc", false).at(-1)?.i).toBe(1);
  });
  it("topByCount：人數多的在前、同數照代碼", () => {
    expect(topByCount(r, "tw", 2).map((x) => x.i)).toEqual([0, 1]);
  });
  it("分級：五分位切點、level 0～4", () => {
    const br = breaks([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(br).toEqual([3, 5, 7, 9]);
    expect(level(1, br)).toBe(0);
    expect(level(10, br)).toBe(4);
    expect(breaks([])).toEqual([]);
  });
});

describe("跟去年、2019 比", () => {
  const s = {
    data: {
      "2026-01": rec({ t3: [1000], tw3: [300], b: "room20" }),
      "2025-01": rec({ t3: [1000], tw3: [200], b: "emp10" }),
    },
  };
  it("百分點、人數變化、統計範圍不同要標", () => {
    const d = delta(s, "2026-01", "tw", 0, "lastYear");
    expect(d.pp).toBeCloseTo(10);
    expect(d.pct).toBeCloseTo(0.5);
    expect(d.basisChanged).toBe(true);
    expect(delta(s, "2026-01", "tw", 0, "y2019").pp).toBeNull();
  });
  it("history 舊→新，沒有的月份是 null", () => {
    const h = history(s, "tw", 0, "2026-01", 13);
    expect(h[0].ym).toBe("2025-01");
    expect(h[0].st?.count).toBe(200);
    expect(h[1].st).toBeNull();
    expect(h.at(-1)?.ym).toBe("2026-01");
  });
});

describe("格式", () => {
  it("人泊、比例、變化", () => {
    expect(fmtCount(139980)).toBe("14.0 萬");
    expect(fmtCount(1619760)).toBe("162 萬");
    expect(fmtCount(980)).toBe("980");
    expect(fmtShare(0.2443)).toBe("24.4%");
    expect(fmtPp(-1.25)).toBe("−1.3 個百分點");
    expect(fmtPct(0.318)).toBe("+32%");
    expect(fmtCount(null)).toBe("—");
  });
});

describe("真資料（data/stays.json）", () => {
  it("2015-01 起每個月都有、沒有缺月；47 縣、四欄都在", () => {
    expect(S.start).toBe("2015-01");
    expect(S.prefs).toHaveLength(47);
    for (const ym of allMonths(S)) {
      const r = S.data[ym];
      expect(r ?? S.missing[ym], ym).toBeTruthy();
      if (!r) continue;
      expect(r.t, ym).toHaveLength(47);
      expect(r.tw, ym).toHaveLength(47);
      expect(r.kr, ym).toHaveLength(47);
      expect(r.hk, ym).toHaveLength(47);
    }
  });
  it("調查範圍：2025-12 以前 emp10、2026-01 起 room20", () => {
    expect(S.data["2025-12"].b).toBe("emp10");
    expect(S.data["2026-01"].b).toBe("room20");
  });
  it("跟觀光廳原表對得上（2026-09 福岡台湾 139,980；全國台湾 1,619,760；熊本台湾標 *）", () => {
    const r = S.data["2026-09"];
    expect(r.tw[39]).toBe(139980);
    expect(r.t[39]).toBe(572980);
    expect(r.jp?.tw).toBe(1619760);
    expect(r.e?.tw).toContain(42);
    expect(S.data["2025-09"].tw[39]).toBe(106200);
  });
  it("47 縣加總跟全國那一列差不到 2%（四捨五入的差）", () => {
    for (const ym of ["2016-08", "2019-09", "2024-03", S.latest]) {
      const r = S.data[ym];
      const sum = r.tw.reduce<number>((a, v) => a + (v ?? 0), 0);
      expect(Math.abs(sum / (r.jp?.tw ?? 1) - 1), ym).toBeLessThan(0.02);
    }
  });
});
