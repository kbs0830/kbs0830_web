import { describe, expect, it } from "vitest";
import type { DelayStore } from "@/features/airports/lib/airport-delays";
import { airlineName, bestWorst, headlines, isJapanPlace, MIN_SAMPLE, punctualityReport, windowText } from "@/features/khh-punctuality/lib/punctuality";

type E = DelayStore["days"][string][string];
const e = (code: string, place: string, sched: string, changed: string | null, kind: E["kind"], dir: E["dir"] = "dep"): E => ({ code, dir, place, sched, changed, kind });
const store = (days: Record<string, E[]>): DelayStore => ({
  since: Object.keys(days).toSorted()[0],
  days: Object.fromEntries(Object.entries(days).map(([d, list]) => [d, Object.fromEntries(list.map((x) => [`${x.code}|${x.dir}|${x.sched}`, x]))])),
});
const NOW = Date.parse("2026-12-12T06:00:00Z"); // 台灣 12/12 14:00

describe("punctualityReport 口徑", () => {
  const s = store({
    "2026-12-12": [
      e("BR101", "福岡", "08:00", null, "done"), // 準點
      e("BR103", "福岡", "09:00", "09:15", "done"), // 剛好 15 分：準點
      e("BR105", "福岡", "10:00", "10:16", "done"), // 16 分：延誤
      e("BR107", "福岡", "11:00", "10:50", "done"), // 提早：準點，延誤算 0
      e("BR109", "福岡", "12:00", null, "cancelled"), // 取消：進分母、不算準點
      e("BR111", "福岡", "20:00", null, "scheduled"), // 還沒飛：不算
      e("BR113", "福岡", "13:00", "13:40", "delayed"), // 預告延誤、還沒飛：不算
      e("BR115", "福岡", "13:30", null, "active"), // 登機中：不算
      e("CX401", "香港", "08:00", "08:30", "done", "arr"),
    ],
    "2026-10-01": [e("BR101", "福岡", "08:00", "09:00", "done")], // 超出時間窗：不算
  });
  const r = punctualityReport(s, NOW);
  it("15 分鐘內（含提早）準點、取消進分母，還沒結束的不算", () => {
    expect(r.fukuoka).toMatchObject({ n: 5, operated: 4, onTime: 3, late: 1, cancelled: 1, onTimePct: 60, cancelPct: 20 });
  });
  it("平均延誤：有飛的班次平均，提早算 0，取消不算", () => {
    expect(r.fukuoka.avgDelay).toBe(7.8); // (0 + 15 + 16 + 0) / 4 = 7.75 → 7.8
    expect(r.fukuoka.avgWhenLate).toBe(16);
  });
  it("時間窗外的日子不算，天數只算有班次的日子", () => {
    expect(r.days).toBe(1);
    expect(r.from).toBe("2026-12-12");
    expect(r.to).toBe("2026-12-12");
    expect(r.all.n).toBe(6);
  });
  it("日本線只含日本航點；香港不是", () => {
    expect(r.japan.n).toBe(5);
    expect(isJapanPlace("香港")).toBe(false);
    expect(isJapanPlace("福岡")).toBe(true);
    expect(r.routes.find((g) => g.label === "香港")?.japan).toBe(false);
    expect(r.routes.find((g) => g.label === "福岡")?.japan).toBe(true);
  });
  it("機場代碼表裡的日本機場自動算日本線：不在舊手動名單的（宮古、青森、神戶）也算，看板寫法有斜線或只寫城市也對得上", () => {
    for (const p of ["宮古", "青森", "神戶", "北九州", "秋田", "東京/羽田", "大阪/關西", "沖繩", "札幌", "米子", "岐阜"]) expect(isJapanPlace(p), p).toBe(true);
  });
  it("非日本航點不會被算進日本線（含名字像日本地名的台灣、韓國、中國航點）", () => {
    for (const p of ["香港", "首爾/仁川", "釜山", "濟州", "曼谷/素萬那普", "上海/浦東", "台北松山", "高雄", "南京", "福州", "金門", "花蓮", "", "/"]) expect(isJapanPlace(p), p).toBe(false);
  });
  it("新開的日本航點（舊名單沒有）出現在看板時，算進日本線與航點的 japan 標記", () => {
    const st = store({ "2026-12-12": [e("IT100", "宮古", "10:00", "10:05", "done"), e("IT101", "胡志明市", "11:00", "11:05", "done")] });
    const rep = punctualityReport(st, NOW);
    expect(rep.japan.n).toBe(1);
    expect(rep.routes.find((g) => g.label === "宮古")?.japan).toBe(true);
    expect(rep.routes.find((g) => g.label === "胡志明市")?.japan).toBe(false);
  });
  it("航空公司用班號前兩碼，名稱有對照", () => {
    expect(r.airlines.all.map((g) => g.key).toSorted()).toEqual(["BR", "CX"]);
    expect(r.airlines.japan.map((g) => g.label)).toEqual(["長榮航空"]);
    expect(airlineName("B7")).toBe("立榮航空");
    expect(airlineName("ZZ")).toBe("ZZ");
  });
});

describe("樣本不足與排名", () => {
  const many = (code: string, place: string, n: number, lateEvery: number) =>
    Array.from({ length: n }, (_, i) => e(code + String(100 + i), place, `${String(6 + (i % 12)).padStart(2, "0")}:${String(i).padStart(2, "0")}`, i % lateEvery === 0 ? "23:59" : null, "done"));
  const s = store({ "2026-12-11": [...many("IT", "大阪/關西", MIN_SAMPLE, 2), ...many("BR", "東京/成田", MIN_SAMPLE, 10), ...many("CI", "札幌", MIN_SAMPLE - 1, 1)] });
  const r = punctualityReport(s, NOW);
  it("班次不到門檻 enough＝false，不進最準／最不準", () => {
    expect(r.routes.find((g) => g.label === "札幌")?.enough).toBe(false);
    const jp = bestWorst(r.routes.filter((g) => g.japan));
    expect(jp.best?.label).toBe("東京/成田");
    expect(jp.worst?.label).toBe("大阪/關西");
  });
  it("只有一個夠格時不拿它跟自己比", () => {
    const one = bestWorst(r.routes.filter((g) => g.label === "東京/成田" || g.label === "札幌"));
    expect(one.best?.label).toBe("東京/成田");
    expect(one.worst).toBeNull();
  });
  it("預設排名是準點率高到低", () => {
    expect(r.routes.filter((g) => g.enough).map((g) => g.label)).toEqual(["東京/成田", "大阪/關西"]);
  });
});

describe("白話結論", () => {
  it("沒資料不壞", () => {
    const r = punctualityReport(null, NOW);
    expect(r.days).toBe(0);
    expect(headlines(r)).toHaveLength(1);
    expect(windowText(r).span).toBe("目前沒有資料");
  });
  it("不滿 30 天時寫出實際天數與起訖，並多一句說明；結論數字等於統計", () => {
    const s = store({
      "2026-12-10": Array.from({ length: 30 }, (_, i) => e(`BR${200 + i}`, "福岡", "08:00", i < 6 ? "09:00" : null, "done")),
      "2026-12-11": [e("BR300", "福岡", "08:00", null, "done")],
    });
    const r = punctualityReport(s, NOW);
    const w = windowText(r);
    expect(w.span).toBe("最近 2 天（12/10～12/11）");
    expect(w.partial).toContain("12/10");
    const h = headlines(r);
    expect(h[0]).toContain("最近 2 天");
    expect(h[0]).toContain("31 班");
    expect(h.some((l) => l.startsWith("日本線共 31 班"))).toBe(true);
    expect(h.some((l) => l.startsWith("飛福岡共 31 班") && l.includes("各家航空由準到不準：長榮航空 80.6%（31 班）"))).toBe(true);
  });
  it("滿 30 天不再出現「還不滿」的說明", () => {
    const days = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [new Date(Date.parse("2026-11-13") + i * 86400_000).toISOString().slice(0, 10), [e("BR101", "福岡", "08:00", null, "done")]]));
    const r = punctualityReport(store(days), NOW);
    expect(r.days).toBe(30);
    expect(windowText(r).partial).toBeNull();
  });
});
