import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { flightHours, greatCircleKm, hm } from "@/lib/tools/flight-calc";
import { allRouteSlugs, DESTINATIONS, ORIGINS, routeInfo, routeSlug } from "@/lib/tools/popular-routes";

describe("flight-calc", () => {
  it("大圓距離：同一點是 0；已知航線在合理範圍（桃園→福岡約 1,300 公里）", () => {
    const p = { lat: 25.078, lon: 121.233 };
    expect(greatCircleKm(p, p)).toBeCloseTo(0, 5);
    const km = greatCircleKm(p, { lat: 33.586, lon: 130.451 });
    expect(km).toBeGreaterThan(1250);
    expect(km).toBeLessThan(1350);
  });
  it("hm 不會出現 60 分（2.9999 小時 → 3 小時 0 分）", () => {
    expect(hm(2.9999)).toBe("3 小時 0 分");
    expect(hm(2.1667)).toBe("2 小時 10 分");
    expect(hm(0.5)).toBe("0 小時 30 分");
    expect(flightHours(800)).toBeCloseTo(1.5, 5);
  });
});

describe("熱門航線（V3）", () => {
  it("去程＋回程 70 條、網址不重複、都解析得回來", () => {
    const slugs = allRouteSlugs();
    expect(slugs).toHaveLength(ORIGINS.length * DESTINATIONS.length * 2);
    expect(new Set(slugs).size).toBe(70);
    for (const s of slugs) expect(routeInfo(s)?.slug).toBe(s);
  });

  it("座標跟 public/data/airports.json（工具用的那份）一致", () => {
    const rows = JSON.parse(fs.readFileSync("public/data/airports.json", "utf8")).airports as [string, string, string, string, number, number][];
    const byCode = new Map(rows.map((r) => [r[0], r]));
    for (const a of [...ORIGINS, ...DESTINATIONS]) {
      const r = byCode.get(a.code);
      expect(r, `${a.code} 不在 airports.json`).toBeTruthy();
      expect([a.lat, a.lon]).toEqual([r![4], r![5]]);
    }
  });

  it("第一句就是答案：有距離、英里、飛行時間；標題帶搜尋字", () => {
    const r = routeInfo("tpe-fuk")!;
    expect(r.answer).toMatch(/^台北（桃園，TPE）到福岡（FUK）的直線距離約 1,\d{3} 公里（\d{3} 英里），飛行約 \d 小時 \d+ 分。$/);
    expect(r.title).toContain("台北（桃園）飛福岡多久");
    expect(r.description).toContain("TPE");
    expect(r.zone).toContain("快 1 小時");
    expect(r.description.startsWith(r.answer)).toBe(true);
    expect(routeSlug("KHH", "CTS")).toBe("khh-cts");
  });

  it("回程頁：福岡到台北解析得到、距離跟去程一樣；台灣到台灣、日本到日本不存在", () => {
    const go = routeInfo("tpe-fuk")!;
    const back = routeInfo("fuk-tpe")!;
    expect(back.inbound).toBe(true);
    expect(back.km).toBeCloseTo(go.km, 6);
    expect(back.title).toContain("福岡飛台北（桃園）多久");
    for (const bad of ["tpe-khh", "fuk-nrt"]) expect(routeInfo(bad)).toBeNull();
  });

  it("直飛班號只放有出處的：每個班號的航空公司查得到、方向兩邊都是台灣／日本機場", async () => {
    const { ROUTE_FLIGHTS, airlineOf } = await import("@/lib/tools/route-flights");
    for (const [key, list] of Object.entries(ROUTE_FLIGHTS)) {
      expect(routeInfo(key.toLowerCase()), key).not.toBeNull();
      expect(new Set(list.map((f) => f.code)).size, key).toBe(list.length);
      for (const f of list) expect(airlineOf(f.code), f.code).not.toBeNull();
    }
    expect(routeInfo("khh-fuk")!.flights.map((f) => f.code)).toEqual(["BR120", "CI138", "IT270"]);
    expect(routeInfo("tnn-nrt")!.flights).toHaveLength(0);
    expect(routeInfo("tnn-nrt")!.description).toContain("本站沒有這條航線的直飛班次資料");
  });

  it("小港看板有資料的航線：標題改「X飛Y時刻表」（去程寫起飛、回程寫抵達）；其他航線標題不變", () => {
    const go = routeInfo("khh-fuk")!;
    expect(go.board).toBe(true);
    expect(go.title).toMatch(/^高雄飛福岡時刻表與飛行時間：直飛班次、起飛時間、約 \d 小時 \d+ 分$/);
    expect(go.description).toContain("小港機場看板記錄的直飛班次");
    expect(routeInfo("fuk-khh")!.title).toContain("福岡飛高雄時刻表");
    expect(routeInfo("fuk-khh")!.title).toContain("抵達時間");
    expect(routeInfo("tpe-fuk")!.board).toBe(false); // 桃園只有飛行紀錄，沒有看板
    expect(routeInfo("tpe-fuk")!.title).toContain("多久");
  });

  it("不存在的航線、格式怪的網址回 null", () => {
    for (const bad of ["tpe-xxx", "TPE-FUK", "tpe", "tpe-fuk-extra", "", "../x"]) expect(routeInfo(bad)).toBeNull();
  });
});
