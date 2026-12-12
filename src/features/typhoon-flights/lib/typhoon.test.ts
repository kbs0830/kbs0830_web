import { describe, expect, it } from "vitest";
import { parseKhh, type Flight } from "@/features/airports/lib/airport-board";
import { isJapan, levelOf, summarizeBoard } from "@/features/typhoon-flights/lib/board";
import { CWA_ACTIVE_MAX_AGE_MS, cwaIntensity, isCwaActive, parseCwaTracks, parseCwaWarnings, typhoonHazards } from "@/features/typhoon-flights/lib/cwa";
import { fromTargetOnly, parseSpecifications, parseTargetTc } from "@/features/typhoon-flights/lib/jma";
import { buildVerdict, type PageData } from "@/features/typhoon-flights/lib/verdict";
import cwaTracks from "@/features/typhoon-flights/data/fixtures/cwa-tracks-cempaka-2026-12-12.json";
import cwaCalm from "@/features/typhoon-flights/data/fixtures/cwa-warnings-calm-2026-12-12.json";
import cwaTy from "@/features/typhoon-flights/data/fixtures/cwa-warnings-typhoon-synthetic.json";
import jmaTarget from "@/features/typhoon-flights/data/fixtures/jma-target-tc-2024-09-01.json";
import jmaSpec from "@/features/typhoon-flights/data/fixtures/jma-specifications-synthetic.json";
import khhDep from "@/features/typhoon-flights/data/fixtures/khh-intdep-2026-12-12.json";
import khhArr from "@/features/typhoon-flights/data/fixtures/khh-intarr-2026-12-12.json";
import khhTy from "@/features/typhoon-flights/data/fixtures/khh-typhoon-day-synthetic.json";

// fixture 的來源（data/fixtures）：
//   真實：cwa-tracks-cempaka（氣象署 W-C0034-005，2026-12-12 抓；內容是 11 月就結束的「查帕卡」，剛好測「資料集留著舊颱風」）、
//         cwa-warnings-calm（W-C0033-001，同日）、jma-target-tc（氣象廳 targetTc.json，2024-09-01 的存檔：T2411 與一個熱帶低氣壓）、
//         khh-intdep／intarr（高雄機場國際線看板，2026-12-12 平常日）
//   自己組的（檔名有 synthetic）：jma-specifications（氣象廳活動中才有、事後抓不到）、cwa-warnings-typhoon、khh-typhoon-day（把平常日的班次改成大量取消）

const board = (dep: unknown[], arr: unknown[]): Flight[] => [
  ...parseKhh(dep as Parameters<typeof parseKhh>[0], "dep", true),
  ...parseKhh(arr as Parameters<typeof parseKhh>[0], "arr", true),
];
const calmBoard = () => board(khhDep, khhArr);
const typhoonBoard = () => board(khhTy.INTDEP, khhTy.INTARR);

const feed = <T,>(value: T, ok = true) => ({ ok, at: 1, stale: false, value });
const baseData = (over: Partial<PageData> = {}): PageData => ({
  now: Date.parse("2026-12-12T12:00:00+08:00"),
  jma: feed([]),
  cwa: { status: "no-key", at: null, stale: false, typhoons: [], counties: [] },
  board: feed(calmBoard()),
  ...over,
});

describe("氣象廳 targetTc／specifications", () => {
  it("2024-09-01 的真實清單：一個颱風（T2411）＋一個熱帶低氣壓", () => {
    const list = parseTargetTc(jmaTarget);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ id: "TC2413", typhoonNumber: "2411", category: "TS" });
    expect(fromTargetOnly(list[0])).toMatchObject({ source: "jma", kind: "typhoon", number: "11", lat: null, distanceKm: null });
    expect(fromTargetOnly(list[1])).toMatchObject({ kind: "td", number: null });
  });
  it("沒有颱風是 []；不是陣列（維護頁）要丟例外，不能當成沒有颱風", () => {
    expect(parseTargetTc([])).toEqual([]);
    expect(() => parseTargetTc("<html>維護中</html>")).toThrow();
    expect(() => parseTargetTc({ error: 1 })).toThrow();
  });
  it("specifications：位置、氣壓、風速、距小港的直線距離", () => {
    const t = parseSpecifications(jmaSpec, { id: "TC2418", typhoonNumber: "2418", category: "TY", issue: null });
    expect(t).toMatchObject({ number: "18", name: "KRATHON", lat: 21.4, lon: 125, pressureHpa: 935, windMs: 50, gustMs: 70, intensity: "非常に強い" });
    expect(t.movement).toBe("西北西　時速 15 公里");
    // 21.4N 125.0E 到小港約 480 公里（用 haversine 另外算過）
    expect(t.distanceKm).toBeGreaterThan(450);
    expect(t.distanceKm).toBeLessThan(520);
  });
  it("specifications 格式讀不懂：不丟例外，只是沒有位置", () => {
    const t = parseSpecifications({ nope: true }, { id: "TC2418", typhoonNumber: "2418", category: "TY", issue: "2024-10-01T15:45:00+09:00" });
    expect(t).toMatchObject({ kind: "typhoon", lat: null, distanceKm: null, at: "2024-10-01T15:45:00+09:00" });
  });
});

describe("氣象署 W-C0034-005／W-C0033-001", () => {
  it("真實回應：查帕卡（颱風），最新實況是 11/11、離小港很遠", () => {
    const [t] = parseCwaTracks(cwaTracks);
    expect(t).toMatchObject({ source: "cwa", name: "查帕卡", nameEn: "CEMPAKA", number: "31", kind: "typhoon", at: "2026-11-11T14:00:00+08:00", pressureHpa: 975, windMs: 30, gustMs: 38 });
    expect(t.intensity).toBe("輕度颱風");
    expect(t.movement).toBe("以每小時69公里速度，向東北東進行");
    expect(t.distanceKm).toBeGreaterThan(2500);
  });
  it("資料集留著 31 天前結束的颱風：12/12 不算現在；實況後 1 小時才算", () => {
    const [t] = parseCwaTracks(cwaTracks);
    expect(isCwaActive(t, Date.parse("2026-12-12T12:00:00+08:00"))).toBe(false);
    expect(isCwaActive(t, Date.parse("2026-11-11T15:00:00+08:00"))).toBe(true);
    expect(isCwaActive(t, Date.parse("2026-11-11T14:00:00+08:00") + CWA_ACTIVE_MAX_AGE_MS + 1)).toBe(false);
  });
  it("強度換算照氣象署分級", () => {
    expect([16, 17.2, 32.7, 51, null].map(cwaIntensity)).toEqual([null, "輕度颱風", "中度颱風", "強烈颱風", null]);
  });
  it("沒有氣旋：records 在、清單空 → []；沒有 records → 丟例外", () => {
    expect(parseCwaTracks({ success: "true", records: { dataid: "C0034-005", TropicalCyclones: "" } })).toEqual([]);
    expect(() => parseCwaTracks({ success: "false" })).toThrow();
  });
  it("警特報：12/12 真實回應只有強風特報，沒有颱風；格式不對要丟例外", () => {
    const counties = parseCwaWarnings(cwaCalm);
    expect(counties.length).toBeGreaterThan(15);
    expect(counties.flatMap(typhoonHazards)).toEqual([]);
    expect(counties.find((c) => c.county === "新北市")?.hazards[0]).toMatchObject({ phenomena: "陸上強風", significance: "特報" });
    expect(() => parseCwaWarnings({ records: {} })).toThrow();
  });
  it("警特報：自己組的颱風警報會被抓到（高雄市、屏東縣）", () => {
    const hit = parseCwaWarnings(cwaTy).filter((c) => typhoonHazards(c).length);
    expect(hit.map((c) => c.county).toSorted()).toEqual(["屏東縣", "高雄市"].toSorted());
  });
});

describe("小港看板統計", () => {
  it("日本機場用代碼判斷（福岡、大阪、沖繩算；首爾、曼谷不算）", () => {
    const f = (placeCode: string) => ({ intl: true, placeCode }) as Flight;
    expect([f("FUK"), f("KIX"), f("OKA"), f("ICN"), f("BKK")].map(isJapan)).toEqual([true, true, true, false, false]);
  });
  it("平常日（真實看板）：有零星取消／延誤但不是大面積；福岡航線列得出來", () => {
    const s = summarizeBoard(calmBoard());
    expect(s.total).toBe(khhDep.length + khhArr.length);
    expect(s.cancelled).toBe(4);
    expect(s.level).toBe("some");
    expect(s.cancelledPct).toBeLessThan(5);
    expect(s.fuk.dep.length + s.fuk.arr.length).toBe(s.fuk.total);
    expect(s.fuk.total).toBeGreaterThan(0);
    expect(s.japan.cities.some((c) => c.code === "FUK")).toBe(true);
    expect(s.japan.cities.every((c) => isJapan({ intl: true, placeCode: c.code } as Flight))).toBe(true);
  });
  it("停飛日（自己組的）：大面積取消", () => {
    const s = summarizeBoard(typhoonBoard());
    expect(s.level).toBe("heavy");
    expect(s.cancelledPct).toBeGreaterThan(50);
    expect(s.fuk.cancelled).toBeGreaterThan(0);
  });
  it("分級門檻", () => {
    expect([levelOf({ total: 100, cancelled: 0, delayed: 4 }), levelOf({ total: 100, cancelled: 1, delayed: 0 }), levelOf({ total: 100, cancelled: 0, delayed: 5 }), levelOf({ total: 100, cancelled: 9, delayed: 0 }), levelOf({ total: 100, cancelled: 15, delayed: 0 }), levelOf({ total: 0, cancelled: 0, delayed: 0 })]).toEqual([
      "normal", "some", "some", "some", "heavy", "normal",
    ]);
  });
});

describe("一句話結論", () => {
  it("淡季平常日：沒有颱風、零星取消 → calm，白話寫「沒有颱風」「不代表停飛」", () => {
    const d = baseData({ cwa: { status: "ok", at: 1, stale: false, typhoons: parseCwaTracks(cwaTracks), counties: parseCwaWarnings(cwaCalm) } });
    const v = buildVerdict(d);
    expect(v.tone).toBe("calm");
    expect(v.active).toEqual([]); // 資料集裡還有查帕卡，但已經結束
    expect(v.title).toContain("現在沒有颱風");
    expect(v.title).toContain("取消 4 班");
    expect(v.lines.join("")).toContain("日本氣象廳與台灣氣象署都沒有追蹤中的颱風");
    expect(v.lines.join("")).toContain("不代表停飛");
  });
  it("沒設授權碼：只寫氣象廳；仍然正常顯示", () => {
    const v = buildVerdict(baseData());
    expect(v.lines.join("")).toContain("日本氣象廳目前沒有追蹤中的颱風");
    expect(v.lines.join("")).not.toContain("氣象署都沒有");
  });
  it("有颱風、看板還正常 → watch；寫出離小港多遠", () => {
    const t = parseSpecifications(jmaSpec, { id: "TC2418", typhoonNumber: "2418", category: "TY", issue: null });
    const clean = board(khhDep.map((r) => ({ ...r, airFlyStatus: "準時" })), khhArr.map((r) => ({ ...r, airFlyStatus: "準時" })));
    const v = buildVerdict(baseData({ jma: feed([t]), board: feed(clean) }));
    expect(v.tone).toBe("watch");
    expect(v.title).toBe("有颱風在活動，小港目前航班還照常");
    expect(v.lines[0]).toMatch(/18 號KRATHON（中心離小港約 \d+ 公里）/);
  });
  it("颱風停飛日（自己組的看板）→ alert，數字寫在標題", () => {
    const t = parseSpecifications(jmaSpec, { id: "TC2418", typhoonNumber: "2418", category: "TY", issue: null });
    const s = summarizeBoard(typhoonBoard());
    const v = buildVerdict(baseData({ jma: feed([t]), board: feed(typhoonBoard()), cwa: { status: "ok", at: 1, stale: false, typhoons: [], counties: parseCwaWarnings(cwaTy) } }));
    expect(v.tone).toBe("alert");
    expect(v.title).toContain(`已取消 ${s.cancelled} 班`);
    expect(v.lines.join("")).toContain("氣象署對高雄市發布了「海上陸上颱風警報」");
  });
  it("氣象署對高雄市發警報、看板還沒大量取消 → alert", () => {
    const v = buildVerdict(baseData({ cwa: { status: "ok", at: 1, stale: false, typhoons: [], counties: parseCwaWarnings(cwaTy) } }));
    expect(v.tone).toBe("alert");
    expect(v.title).toContain("氣象署已對高雄市發布颱風警報");
  });
  it("看板連不到：unknown，不亂說班數；颱風來源都連不到：不說「沒有颱風」", () => {
    const a = buildVerdict(baseData({ board: feed([], false) }));
    expect(a.tone).toBe("unknown");
    expect(a.title).toContain("看板暫時讀不到");
    const b = buildVerdict(baseData({ jma: feed([], false) }));
    expect(b.tone).toBe("unknown");
    expect(b.lines.join("")).toContain("不判斷有沒有颱風");
    expect(b.title).not.toContain("沒有颱風");
  });
  it("氣象署失敗（有 key 但抓不到）：不說氣象署沒有颱風", () => {
    const v = buildVerdict(baseData({ cwa: { status: "failed", at: null, stale: true, typhoons: [], counties: [] } }));
    expect(v.lines.join("")).not.toContain("氣象署都沒有");
  });
});
