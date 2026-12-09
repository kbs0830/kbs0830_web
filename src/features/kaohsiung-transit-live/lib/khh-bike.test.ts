import { describe, expect, it } from "vitest";
import { BIKE_STATIONS, HOT_SPOTS, bikeHeadline, bikeState, distanceM, nearestWithBikes, nearRows, parseBikeAvail, rankByRent, spotStatuses, summarizeBikes, type BikeAvail } from "./khh-bike";

const A = (id: string, rent: number, ret: number, status: number | null = 1): BikeAvail => ({ id, rent, ret, status });
const ids = BIKE_STATIONS.slice(0, 6).map((s) => s.id);

describe("parseBikeAvail", () => {
  it("缺欄位的站不會炸：沒數字當沒資料（不是 0 輛），沒 StationID 的丟掉", () => {
    const snap = parseBikeAvail([{ StationID: "1", ServiceStatus: 1, AvailableRentBikes: 3, AvailableReturnBikes: 5, UpdateTime: "2026-12-06T18:00:00+08:00" }, { StationID: "2", ServiceStatus: 1 }, { ServiceStatus: 1 }, null, 5], 123);
    expect(snap.rows).toHaveLength(2);
    expect(snap.rows[1]).toEqual({ id: "2", rent: 0, ret: 0, status: null });
    expect(bikeState(snap.rows[1])).toBe("unknown");
    expect(snap.updatedAt).toBe(Date.parse("2026-12-06T18:00:00+08:00"));
  });
  it("不是陣列、空陣列都回空資料，更新時間用抓取時間", () => {
    expect(parseBikeAvail(undefined, 99)).toEqual({ rows: [], updatedAt: 99 });
    expect(parseBikeAvail({}, 99).rows).toEqual([]);
  });
});

describe("狀態與彙總", () => {
  it("bikeState：有車、沒車、滿了、暫停、沒資料", () => {
    expect(bikeState(A("a", 3, 4))).toBe("has");
    expect(bikeState(A("a", 0, 4))).toBe("empty");
    expect(bikeState(A("a", 3, 0))).toBe("full");
    expect(bikeState(A("a", 0, 0, 0))).toBe("stopped");
    expect(bikeState(A("a", 0, 0, 2))).toBe("stopped");
    expect(bikeState(undefined)).toBe("unknown");
  });
  it("summarizeBikes：暫停營運不算空了；滿了的站算有車；輛數只加營運中的站", () => {
    const s = summarizeBikes([A("1", 5, 5), A("2", 0, 9), A("3", 4, 0), A("4", 0, 0, 0), A("5", 9, 9, 0), A("6", 1, 1, null)]);
    expect(s).toEqual({ total: 6, hasBike: 2, empty: 1, full: 1, stopped: 2, unknown: 1, bikes: 9 });
    expect(bikeHeadline(s)).toBe("現在高雄全市 2 站有車可借（共 9 輛），1 站空了、2 站暫停營運。");
    expect(bikeHeadline(summarizeBikes([]))).toContain("暫時讀不到");
  });
});

describe("rankByRent 排序", () => {
  const rows = [A(ids[0], 5, 1), A(ids[1], 0, 9), A(ids[2], 12, 0), A(ids[3], 30, 0, 0), A(ids[4], 5, 3), A("不存在", 99, 1)];
  it("多→少：停止營運（30 輛）與站名檔沒有的站都不進排行", () => {
    const r = rankByRent(rows, true);
    expect(r.map((x) => x.rent)).toEqual([12, 5, 5, 0]);
    expect(r.some((x) => x.rent === 30 || x.id === "不存在")).toBe(false);
  });
  it("少→多：0 輛排最前；同數字結果穩定（同樣輸入兩次一樣）", () => {
    const r = rankByRent(rows, false);
    expect(r.map((x) => x.rent)).toEqual([0, 5, 5, 12]);
    expect(rankByRent(rows, false)).toEqual(r);
    expect(rankByRent(rows, true, 2)).toHaveLength(2);
  });
});

describe("離我最近", () => {
  it("distanceM：美麗島到高雄車站約 1.0～1.5 公里", () => {
    const m = distanceM(22.6313, 120.3029, 22.6379, 120.3015);
    expect(m).toBeGreaterThan(600);
    expect(m).toBeLessThan(1000);
  });
  it("只列有車的站、由近到遠、超過 3 公里（人在高雄以外）回空", () => {
    const rows = nearRows({ updatedAt: 0, rows: BIKE_STATIONS.filter((s) => s.lat !== null).slice(0, 400).map((s, i) => A(s.id, i % 3, 1, i % 7 === 0 ? 0 : 1)) });
    const here = rows[10];
    const out = nearestWithBikes(rows, here.lat, here.lon, 5);
    expect(out.length).toBeGreaterThan(0);
    expect(out.every((r) => r.status === 1 && r.rent > 0)).toBe(true);
    expect(out.map((r) => r.m)).toEqual(out.map((r) => r.m).toSorted((a, b) => a - b));
    expect(nearestWithBikes(rows, 25.04, 121.56, 5)).toEqual([]); // 台北
  });
});

describe("熱門地點（站點對應）", () => {
  it("每個熱門地點都對得到至少一個站（站名檔改了會在這裡紅）", () => {
    for (const s of spotStatuses([]))
      expect(s.stations.length, s.spot.name).toBeGreaterThan(0);
  });
  it("每個熱門地點都有理由、key 不重複、捷運站號對得到高捷站", async () => {
    expect(new Set(HOT_SPOTS.map((s) => s.key)).size).toBe(HOT_SPOTS.length);
    const { KRTC_STATIONS } = await import("@/features/mrt/lib/data");
    for (const s of HOT_SPOTS) {
      expect(s.reason.length, s.key).toBeGreaterThan(8);
      if (s.metro) expect(KRTC_STATIONS.some((k) => k.codes.includes(s.metro!)), s.key).toBe(true);
    }
  });
  it("加總只算有資料的站；整組都沒資料時 hasData=false，不假裝 0", () => {
    const first = spotStatuses([], HOT_SPOTS.slice(0, 1))[0];
    expect(first.hasData).toBe(false);
    const rows = first.stations.map((x, i) => A(x.id, i + 1, 1));
    const again = spotStatuses(rows, HOT_SPOTS.slice(0, 1))[0];
    expect(again.hasData).toBe(true);
    expect(again.rent).toBe(first.stations.reduce((n, _, i) => n + i + 1, 0));
  });
});
