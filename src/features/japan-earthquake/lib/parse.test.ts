import { describe, expect, it } from "vitest";
import fixture from "../data/fixtures/list-sample.json";
import { countByIntensity, depthText, intensityLabel, jstText, parseCoord, parseQuakeList, PREF_ZH } from "./parse";

// fixture＝2026-12-08 實際抓的 list.json 剪下 7 個地震 14 筆電文（每筆的 city 只留前 2 個）：
// 熊本 5 弱（震度速報×2 → 震源 → 震源・震度 → 震源要素更新，度分座標）、熊本 4（三種電文）、阿留申遠地地震、南海トラフ解說、三個一般的。

describe("parseCoord（ISO 6709）", () => {
  it("十進位度＋深度公尺", () => {
    expect(parseCoord("+32.4+130.5-10000/")).toEqual({ lat: 32.4, lon: 130.5, depthKm: 10 });
    expect(parseCoord("+37.8+141.7-60000/")).toEqual({ lat: 37.8, lon: 141.7, depthKm: 60 });
  });
  it("深度 +0＝很淺（ごく浅い）", () => {
    expect(parseCoord("+36.5+137.9+0/")).toEqual({ lat: 36.5, lon: 137.9, depthKm: 0 });
    expect(depthText(0)).toBe("很淺");
    expect(depthText(10)).toBe("約 10 公里");
    expect(depthText(null)).toBeNull();
  });
  it("度分格式（震源要素更新）：+3218.4 是 32 度 18.4 分", () => {
    expect(parseCoord("+3218.4+13026.5-10000/")).toEqual({ lat: 32.31, lon: 130.44, depthKm: 10 });
  });
  it("遠地地震沒有深度；空字串、亂碼回 null", () => {
    expect(parseCoord("+51.6+177.0/")).toEqual({ lat: 51.6, lon: 177, depthKm: null });
    expect(parseCoord("")).toBeNull();
    expect(parseCoord("abc")).toBeNull();
    expect(parseCoord(undefined)).toBeNull();
  });
});

describe("parseQuakeList", () => {
  const { quakes, notices } = parseQuakeList(fixture);

  it("同一個地震的電文合併成一筆，遠地地震與南海トラフ解說不進清單", () => {
    expect(quakes.map((q) => q.id)).toEqual(["20261208170103", "20261208124408", "20261207203611", "20261203130150", "20261119022225"]);
    expect(notices).toEqual([]); // 定期的「関連解説情報」不是臨時情報
  });

  it("最新的在前；震央、規模、深度、最大震度、各縣", () => {
    const [latest] = quakes;
    expect(latest).toMatchObject({ at: "2026-12-08T17:01:00+09:00", place: "熊本県天草・芦北地方", lat: 32.4, lon: 130.5, depthKm: 10, mag: 2.5, maxInt: "1" });
    expect(latest.prefs).toEqual([{ code: "43", name: "熊本縣", maxInt: "1" }]);
  });

  it("震度 5 弱：震源要素更新的度分座標蓋過先前的，震度留著；各縣大的在前", () => {
    const q = quakes.find((x) => x.id === "20261119022225")!;
    expect(q).toMatchObject({ place: "熊本県天草・芦北地方", lat: 32.31, lon: 130.44, depthKm: 10, mag: 5.7, maxInt: "5-" });
    expect(q.prefs[0]).toEqual({ code: "43", name: "熊本縣", maxInt: "5-" });
    const ranks = q.prefs.map((p) => ["1", "2", "3", "4", "5-"].indexOf(p.maxInt));
    expect(ranks).toEqual(ranks.toSorted((a, b) => b - a));
  });

  it("只有震度速報（還沒有震央）也列出，place 是 null", () => {
    const sokuhou = fixture.filter((x) => x.eid === "20261203130150" && x.ttl === "震度速報");
    const [q] = parseQuakeList(sokuhou).quakes;
    expect(q).toMatchObject({ id: "20261203130150", place: null, lat: null, mag: null, maxInt: "4" });
    // 電文裡是 43:4、42:3、45:3 → 大的在前、同震度照代碼
    expect(q.prefs).toEqual([
      { code: "43", name: "熊本縣", maxInt: "4" },
      { code: "42", name: "長崎縣", maxInt: "3" },
      { code: "45", name: "宮崎縣", maxInt: "3" },
    ]);
  });

  it("臨時情報照抄標題；規模不明、壞資料不會讓整份失敗", () => {
    const r = parseQuakeList([
      { eid: "1", ctt: "20260101000000", rdt: "2026-01-01T00:00:00+09:00", ttl: "南海トラフ地震臨時情報", at: "2026-01-01T00:00:00+09:00", anm: "", cod: "", mag: "", maxi: "", int: [] },
      { eid: "2", ctt: "20260101000100", ttl: "震源・震度情報", at: "2026-01-01T00:01:00+09:00", anm: "テスト", cod: "+35.0+135.0-10000/", mag: "Ｍ不明", maxi: "3", int: [{ code: "99", maxi: "3" }, { code: "27", maxi: "9" }, { code: "26", maxi: "3" }] },
      { eid: "3", ttl: "震源・震度情報", at: "不是日期", maxi: "1" },
      null,
      "亂碼",
    ]);
    expect(r.notices).toEqual([{ title: "南海トラフ地震臨時情報", at: "2026-01-01T00:00:00+09:00" }]);
    expect(r.quakes).toHaveLength(1);
    expect(r.quakes[0]).toMatchObject({ mag: null, maxInt: "3", prefs: [{ code: "26", name: "京都府", maxInt: "3" }] });
  });

  it("不是陣列就丟例外（當成抓取失敗，給上次的資料）", () => {
    expect(() => parseQuakeList({ error: "x" })).toThrow();
    expect(() => parseQuakeList("<html>")).toThrow();
  });
});

describe("顯示用的小函式", () => {
  it("震度寫法", () => {
    expect(["1", "4", "5-", "5+", "6-", "6+", "7"].map((i) => intensityLabel(i as "1"))).toEqual(["1", "4", "5 弱", "5 強", "6 弱", "6 強", "7"]);
  });
  it("日本時間直接從字串切（不經過時區換算）", () => {
    expect(jstText("2026-12-08T07:01:00+09:00")).toBe("12/8 07:01");
  });
  it("最近 7 天各震度次數", () => {
    const { quakes } = parseQuakeList(fixture);
    const now = Date.parse("2026-12-08T18:00:00+09:00");
    const c = Object.fromEntries(countByIntensity(quakes, now).map((x) => [x.int, x.n]));
    expect(c).toMatchObject({ "1": 2, "2": 1, "4": 1, "5-": 0 }); // 12/3 的 4 在 7 天內，11/19 的 5 弱不在
  });
  it("47 都道府縣", () => {
    expect(Object.keys(PREF_ZH)).toHaveLength(47);
  });
});
