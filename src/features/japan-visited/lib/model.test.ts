import { describe, expect, it } from "vitest";
import { cleanName, decode, empty, encode, N, suggestions, summarize, tierOf, twPopularity, twView, type Level } from "./model";

const pop = twPopularity(
  // 一個月：縣 i 的台灣人泊＝ 47 - i（北海道最多、沖繩最少）
  [Array.from({ length: N }, (_, i) => N - i)],
  "測試",
);
const with_ = (pairs: [string, Level][]) => {
  const v = empty();
  pairs.forEach(([code, lv]) => (v[Number(code) - 1] = lv));
  return v;
};

describe("網址編碼", () => {
  it("全部沒去過＝空字串，全部住過＝16 個字元", () => {
    expect(encode(empty())).toBe("");
    const all = Array.from({ length: N }, () => 3 as Level);
    expect(encode(all)).toHaveLength(16);
    expect(decode(encode(all))).toEqual(all);
  });

  it("隨機狀態來回一致；尾巴的「沒去過」會省略", () => {
    for (let t = 0; t < 200; t++) {
      const v = Array.from({ length: N }, () => Math.floor(Math.random() * 4) as Level);
      expect(decode(encode(v))).toEqual(v);
    }
    expect(encode(with_([["01", 3]]))).toBe("w");
    expect(decode("w")).toEqual(with_([["01", 3]]));
  });

  it("壞掉的網址回 null，不當成全部沒去過", () => {
    expect(decode(null)).toBeNull();
    expect(decode("abc*")).toBeNull();
    expect(decode("A".repeat(17))).toBeNull();
    // 第 16 個字元只放得下第 46、47 縣（最後一位必須是 0）
    expect(decode("A".repeat(15) + "B")).toBeNull();
    expect(decode("A".repeat(15) + "E")).not.toBeNull();
    expect(decode("")).toEqual(empty());
  });
});

describe("踏破率、分數、稱號、制霸", () => {
  it("住過 3、玩過 2、路過 1；有去過就算踏破", () => {
    const s = summarize(with_([["40", 3], ["13", 2], ["27", 1]]));
    expect(s.visited).toBe(3);
    expect(s.score).toBe(6);
    expect(s.rate).toBeCloseTo(3 / 47);
    expect(s.tier.title).toBe("日本初心者");
    expect(s.next?.min).toBe(4);
  });

  it("稱號門檻", () => {
    expect(tierOf(0).title).toBe("日本旅行準備中");
    expect(tierOf(10).title).toBe("日本通");
    expect(tierOf(46).title).toBe("全國制霸候補");
    expect(tierOf(47).title).toBe("日本全國制霸");
  });

  it("八地方加起來是 47 縣；九州・沖繩 8 縣全去＝九州・沖繩制霸", () => {
    const s = summarize(empty());
    expect(s.regions.reduce((a, r) => a + r.total, 0)).toBe(47);
    const ky = summarize(with_(["40", "41", "42", "43", "44", "45", "46", "47"].map((c) => [c, 1] as [string, Level])));
    expect(ky.conquered).toEqual(["九州・沖繩制霸"]);
    expect(ky.regions.find((r) => r.region.key === "kyushu")?.rate).toBe(1);
  });
});

describe("台灣人視角", () => {
  it("比例加起來是 1、排名 1～47", () => {
    expect(pop.share.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 3);
    expect(pop.rank[0]).toBe(1);
    expect(pop.rank[46]).toBe(47);
  });

  it("覆蓋率＝去過的縣的比例加總；路線照平均排名", () => {
    const v = with_([["01", 2], ["02", 2], ["03", 2]]);
    const t = twView(v, pop);
    expect(t.coverage).toBeCloseTo(pop.share[0] + pop.share[1] + pop.share[2], 4);
    expect(t.hot).toBe(3);
    expect(t.style?.name).toBe("王道派");
    expect(twView(with_([["45", 1], ["46", 1], ["47", 1]]), pop).style?.name).toBe("秘境派");
    expect(twView(with_([["01", 1]]), pop).style).toBeNull();
  });

  it("下一站：先補差一點就制霸的地方，再補熱門縣；不推已經去過的", () => {
    // 四國去了 3 縣（36～38），差高知（39）
    const v = with_([["36", 2], ["37", 2], ["38", 2], ["01", 3]]);
    const s = suggestions(v, pop);
    expect(s[0]).toEqual({ code: "39", why: "去了就四國制霸" });
    expect(s).toHaveLength(3);
    expect(s.map((x) => x.code)).not.toContain("01");
    expect(new Set(s.map((x) => x.code)).size).toBe(3);
  });
});

describe("暱稱", () => {
  it("去掉控制字元與角括號、最多 12 字", () => {
    expect(cleanName("  小明<script>  ")).toBe("小明script");
    expect(cleanName("一二三四五六七八九十壹貳參")).toHaveLength(12);
    expect(cleanName(null)).toBe("");
  });
});
