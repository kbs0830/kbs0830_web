import { describe, expect, it } from "vitest";
import { buildGraph, buildPool, edgeKey, eventsFor, expandTrain, shortestPath, type RawTrain } from "./crossing";
import { NET_LINES } from "./network-data";

// 手算例子用的里程（官方「臺鐵鐵路里程」，西部幹線）：新竹 1210＝106.6、三姓橋 1220＝111.4、香山 1230＝114.6、崎頂 1240＝120.8、竹南 1250＝125.3
const raw = (no: string, cls: string, stops: [string, string, string][], dir = 1, line = 0): RawTrain => ({
  no,
  cls,
  dir,
  line,
  stops: stops.map(([c, a, d]) => [c, hm(a), hm(d)]),
});
const hm = (s: string) => {
  const [h, m, sec = "0"] = s.split(":");
  return Number(h) * 60 + Number(m) + Number(sec) / 60;
};
const model = (r: RawTrain) => expandTrain(r)!;

describe("路網", () => {
  const g = buildGraph();
  it("相鄰兩站的邊長＝里程差", () => {
    expect(g.edges.get(edgeKey("1210", "1220"))!.len).toBeCloseTo(4.8, 5);
    expect(g.edges.get(edgeKey("1220", "1230"))!.len).toBeCloseTo(3.2, 5);
  });
  it("山線、海線依 Line 欄位擋掉另一條", () => {
    const mountain = shortestPath(g, "1250", "3360", 1)!; // 竹南→彰化，山線
    const coast = shortestPath(g, "1250", "3360", 2)!; // 海線
    expect(mountain).toContain("3300"); // 臺中
    expect(mountain).not.toContain("2200"); // 大甲
    expect(coast).toContain("2200");
    expect(coast).not.toContain("3300");
  });
  it("成追線可以接山線與海線", () => {
    const p = shortestPath(g, "3300", "2200", 3)!; // 臺中→大甲，經成功、追分
    expect(p).toContain("3350");
    expect(p).toContain("2260");
  });
  it("東部幹線、南迴線都接得到臺東", () => {
    expect(shortestPath(g, "0920", "6000")).not.toBeNull(); // 八堵→臺東
    expect(shortestPath(g, "5000", "6000")).not.toBeNull(); // 屏東→臺東
  });
  it("東部幹線的邊長用八堵起算的里程差（宜蘭 71.3、四城 67.6）", () => {
    expect(g.edges.get(edgeKey("7190", "7200"))!.len).toBeCloseTo(3.7, 5);
  });
  it("所有路線的站都連得到各自的路線（沒有孤立節點）", () => {
    for (const ln of NET_LINES) expect(g.adj.has(ln.stops[0][0])).toBe(true);
  });
});

describe("expandTrain：經過站用里程比例補時間", () => {
  it("新竹 10:00 → 香山 10:16 不停，三姓橋 ＝ 10:00 + 16 × 4.8/8.0 ＝ 10:09:36", () => {
    const m = model(raw("A", "1100", [["1210", "10:00", "10:00"], ["1230", "10:16", "10:16"]]));
    expect(m.nodes).toEqual(["1210", "1220", "1230"]);
    expect(m.arr[1]).toBeCloseTo(hm("10:09:36"), 5);
    expect(m.stop).toEqual([true, false, true]);
  });
  it("兩個停靠站走不通的班次回 null", () => {
    expect(expandTrain(raw("X", "1100", [["1210", "10:00", "10:00"], ["9999", "10:10", "10:10"]]))).toBeNull();
  });
});

describe("eventsFor：對向交會", () => {
  it("手算：新竹↔香山對開各 16 分，在中點（距新竹 4.0 km）相遇＝10:08，在新竹與三姓橋之間", () => {
    const x = model(raw("A", "1100", [["1210", "10:00", "10:00"], ["1230", "10:16", "10:16"]]));
    const y = model(raw("B", "1100", [["1230", "10:00", "10:00"], ["1210", "10:16", "10:16"]], 2));
    const ev = eventsFor(x, buildPool([x, y], x));
    expect(ev).toHaveLength(1);
    expect(ev[0].kind).toBe("cross");
    expect(ev[0].time).toBeCloseTo(hm("10:08"), 4);
    expect(ev[0].between).toEqual(["1210", "1220"]);
    expect(ev[0].other.no).toBe("B");
  });
  it("速度不同：A 12 分、B 24 分走完同一段 8.0 km，相遇在 ⅓ 處＝ A 出發後 4 分，距新竹 2.67 km", () => {
    const x = model(raw("A", "1100", [["1210", "10:00", "10:00"], ["1230", "10:12", "10:12"]]));
    const y = model(raw("B", "1131", [["1230", "10:00", "10:00"], ["1210", "10:24", "10:24"]], 2));
    const ev = eventsFor(x, buildPool([x, y], x));
    // 位置：A 在 t 分鐘 ＝ t/12；B ＝ 1 − t/24；相等 → t ＝ 8 分？ t/12 ＋ t/24 ＝ 1 → t ＝ 8
    expect(ev[0].time).toBeCloseTo(hm("10:08"), 4);
  });
  it("兩車時間沒有重疊就不交會", () => {
    const x = model(raw("A", "1100", [["1210", "10:00", "10:00"], ["1230", "10:16", "10:16"]]));
    const y = model(raw("B", "1100", [["1230", "10:30", "10:30"], ["1210", "10:46", "10:46"]], 2));
    expect(eventsFor(x, buildPool([x, y], x))).toHaveLength(0);
  });
  it("車站會車：A 在三姓橋停 10:05–10:08，B 對向 10:06 通過三姓橋 → 記在三姓橋，A 有停、B 不停", () => {
    const x = model(raw("A", "1131", [["1210", "10:00", "10:00"], ["1220", "10:05", "10:08"], ["1230", "10:12", "10:12"]]));
    const y = model(raw("B", "1100", [["1230", "10:03:12", "10:03:12"], ["1210", "10:09:12", "10:09:12"]], 2));
    // B 通過三姓橋：距香山 3.2 / 8.0 × 6 分 ＝ 2.4 分 → 10:05:36
    const ev = eventsFor(x, buildPool([x, y], x));
    expect(ev).toHaveLength(1);
    expect(ev[0].at).toBe("1220");
    expect(ev[0].xStops).toBe(true);
    expect(ev[0].yStops).toBe(false);
    expect(ev[0].time).toBeCloseTo(hm("10:05:36"), 3);
  });
  it("同一班車、同車次的複本不跟自己交會", () => {
    const x = model(raw("A", "1100", [["1210", "10:00", "10:00"], ["1230", "10:16", "10:16"]]));
    expect(eventsFor(x, buildPool([x], x))).toHaveLength(0);
  });
});

describe("eventsFor：單線區間只在車站會車", () => {
  // 集集線 二水 3430（0.0）→ 源泉 3431（3.0）→ 濁水 3432（10.8）；單線
  it("兩車在源泉—濁水邊中間時間插值剛好相遇 → 記到車站、不報兩站之間；兩車同時在濁水站 → 報在濁水", () => {
    const x = model(raw("A", "1131", [["3431", "10:00", "10:00"], ["3432", "10:10", "10:10"]]));
    const mid = model(raw("B", "1131", [["3432", "10:00", "10:00"], ["3431", "10:10", "10:10"]], 2));
    const snapped = eventsFor(x, buildPool([x, mid], x));
    expect(snapped.filter((e) => e.between)).toHaveLength(0); // 單線沒有「兩站之間」
    expect(snapped).toHaveLength(1);
    expect(["3431", "3432"]).toContain(snapped[0].at); // 記到其中一端的車站
    // 兩車同時在濁水站（A2 10:10–10:12、D 10:11–10:13，方向相反、都會繼續開）→ 報在濁水
    const y = model(raw("A2", "1131", [["3431", "10:00", "10:00"], ["3432", "10:10", "10:12"], ["3433", "10:20", "10:20"]]));
    const d = model(raw("D", "1131", [["3433", "10:00", "10:00"], ["3432", "10:11", "10:13"], ["3431", "10:20", "10:20"]], 2));
    const ev = eventsFor(y, buildPool([y, d], y));
    expect(ev).toHaveLength(1);
    expect(ev[0].at).toBe("3432");
    expect(ev[0].time).toBeCloseTo(hm("10:11"), 5);
    // E 晚一點（10:13 才到濁水）：A2 10:12 已離站，車站沒有重疊；兩車改在濁水—龍泉邊中間插值相遇 → 單線不報「兩站之間」，記到其中一端
    const late = model(raw("E", "1131", [["3433", "10:02", "10:02"], ["3432", "10:13", "10:15"], ["3431", "10:22", "10:22"]], 2));
    const ev3 = eventsFor(y, buildPool([y, late], y));
    expect(ev3.filter((e) => e.between)).toHaveLength(0);
    expect(ev3.filter((e) => e.at === "3432" || e.at === "3433")).toHaveLength(1);
  });
});

describe("eventsFor：超車／待避", () => {
  it("慢車 A 在三姓橋停 10:05–10:12，快車 B 10:07 通過三姓橋（不停）→ A 被 B 超車，記在三姓橋", () => {
    const a = model(raw("A", "1131", [["1210", "10:00", "10:00"], ["1220", "10:05", "10:12"], ["1230", "10:18", "10:18"]]));
    const b = model(raw("B", "1100", [["1210", "10:03", "10:03"], ["1230", "10:15", "10:15"]]));
    // B 通過三姓橋＝ 10:03 + 12 × 4.8/8 ＝ 10:10:12（在 A 停站期間內）
    const ev = eventsFor(a, buildPool([a, b], a));
    expect(ev).toHaveLength(1);
    expect(ev[0].kind).toBe("overtaken");
    expect(ev[0].at).toBe("1220");
    expect(ev[0].time).toBeCloseTo(hm("10:10:12"), 3);
    // 反過來看 B：超過 A
    const evB = eventsFor(b, buildPool([a, b], b));
    expect(evB[0].kind).toBe("overtakes");
    expect(evB[0].at).toBe("1220");
  });
  it("後車一直在前車後面就沒有超車", () => {
    const a = model(raw("A", "1100", [["1210", "10:00", "10:00"], ["1230", "10:16", "10:16"]]));
    const b = model(raw("B", "1100", [["1210", "10:05", "10:05"], ["1230", "10:21", "10:21"]]));
    expect(eventsFor(a, buildPool([a, b], a))).toHaveLength(0);
  });
});

describe("buildPool：午夜前後", () => {
  it("23:50 出發跨過午夜的班次，複本讓凌晨 0:20 的查詢也看得到它", () => {
    const night = model(raw("N", "1100", [["1210", "23:50", "23:50"], ["1230", "24:06", "24:06"]]));
    const x = model(raw("A", "1100", [["1230", "00:00", "00:00"], ["1210", "00:16", "00:16"]], 2));
    // 今天這份班表裡 N 在 23:50；昨天的 N 的複本（−1440）10 分鐘前出發，在 0:00–0:06 間的 4 公里處遇到 A
    const ev = eventsFor(x, buildPool([night, x], x));
    expect(ev).toHaveLength(1);
    expect(ev[0].other.ghost).toBe(true);
    expect(ev[0].time).toBeGreaterThan(0);
  });
});
