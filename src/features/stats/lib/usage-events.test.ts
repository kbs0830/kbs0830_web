import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dayList, KEY_CAP, parseBatch, parseEvent, pruneOld, readUsage, recordEvents, summarize, validPath, type DayStore } from "@/features/stats/lib/usage-events";
import { dwellBucket, usagePath } from "@/features/stats/lib/usage-shared";

describe("usage-shared", () => {
  it("停留時間分五區：<10s／10–30s／30s–2m／2–10m／>10m（邊界算進下一區）", () => {
    const b = (s: number) => dwellBucket(s * 1000);
    expect([0, 9.9, 10, 29.9, 30, 119, 120, 599, 600, 3600].map(b)).toEqual([0, 0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });

  it("路徑：中文頁兩層、英文頁三層，超過的收成 slug；怪字元收成 slug", () => {
    expect(usagePath("/")).toBe("/");
    expect(usagePath("/blog/tailwind-v4-bracket-var")).toBe("/blog/tailwind-v4-bracket-var");
    expect(usagePath("/tools/airport-distance/tpe-nrt")).toBe("/tools/airport-distance/slug");
    expect(usagePath("/en/tools/jpy/extra")).toBe("/en/tools/jpy/slug");
    expect(usagePath("/blog/tags/隱私")).toBe("/blog/tags/slug");
    expect(usagePath("/blog/隱私")).toBe("/blog/slug");
    expect(usagePath("/UPPER/Case")).toBe("/slug/slug");
  });
});

describe("validPath：只收網站自己的路由形狀", () => {
  it("合法", () => {
    for (const p of ["/", "/blog", "/blog/some-post", "/en/tools/jpy", "/tools/airport-distance/slug", "/404"]) expect(validPath(p)).toBe(true);
  });
  it("不合法：後台、API、內部路徑、查詢字串、路徑穿越、太長、非字串", () => {
    for (const p of ["/admin", "/admin/usage", "/api/events", "/_next/static/x", "/go/github", "/login", "/demo/admin", "/blog?x=1", "/a/../b", "/a b", "//evil.com", "https://evil.com/", "blog", "", "/" + "a".repeat(61), "/a/b/c/d/e", 5, null, undefined, {}]) {
      expect(validPath(p), String(p)).toBe(false);
    }
  });
});

describe("parseEvent：型別與欄位白名單", () => {
  it("合法事件", () => {
    expect(parseEvent(["s", "/blog", 50])).toEqual({ t: "s", p: "/blog", step: 50 });
    expect(parseEvent(["c", "/tools", "tool-fav"])).toEqual({ t: "c", p: "/tools", name: "tool-fav" });
    expect(parseEvent(["d", "/now", 3])).toEqual({ t: "d", p: "/now", bucket: 3 });
    expect(parseEvent(["r", "/thsr/seats", "台北", "左營"])).toEqual({ t: "r", p: "/thsr/seats", from: "台北", to: "左營" });
    expect(parseEvent(["x", "/now", "TypeError: x is undefined", "/_next/static/chunks/a.js:12", "c"])).toEqual({
      t: "x", p: "/now", msg: "TypeError: x is undefined", where: "/_next/static/chunks/a.js:12", br: "c",
    });
    expect(parseEvent(["x", "/now", "Promise 被拒絕", "", "s"])).toMatchObject({ t: "x", where: "", br: "s" });
  });

  it("不合法的路徑、型別、欄位都拒絕", () => {
    const bad: unknown[] = [
      ["s", "/admin", 50], ["s", "/blog?x=1", 50], ["s", "/blog", 30], ["s", "/blog", "50"], ["s", "/blog", 50, 1],
      ["c", "/tools", "Has Space"], ["c", "/tools", "<script>"], ["c", "/tools", "a".repeat(41)], ["c", "/tools", ""],
      ["d", "/now", 5], ["d", "/now", -1], ["d", "/now", 1.5], ["d", "/now", "2"],
      ["r", "/thsr/seats", "台北", "台北"], ["r", "/thsr/seats", "a|b", "左營"], ["r", "/thsr/seats", "台北", "<b>"], ["r", "/thsr/seats", "台北"], ["r", "/thsr/seats", "x".repeat(25), "左營"],
      ["x", "/now", "msg", "/a.js:1", "z"], ["x", "/now", "msg", "C:\\evil\\a.js", "c"], ["x", "/now", "   ", "", "c"], ["x", "/now", "msg", "", "c", "extra"],
      ["z", "/now", 1], ["s"], [], "s", null, 5, {}, { t: "s" },
    ];
    for (const b of bad) expect(parseEvent(b), JSON.stringify(b)).toBeNull();
  });

  it("錯誤訊息：去控制字元與 |、網址的 ? 與 # 後面、截成 120 字", () => {
    const e = parseEvent(["x", "/now", `Failed https://kbs0830.com/api/x?token=abc#frag | line\n2 ${"z".repeat(300)}`, "", "f"]);
    expect(e?.t === "x" && e.msg.length).toBeLessThanOrEqual(120);
    const m = e?.t === "x" ? e.msg : "";
    expect(m).toContain("https://kbs0830.com/api/x");
    expect(m).not.toMatch(/token|frag|\||\n/);
  });
});

describe("parseBatch", () => {
  it("壞的事件丟掉、好的留下；不是 { e: [] }、空陣列、太多筆整批拒絕", () => {
    expect(parseBatch({ e: [["s", "/blog", 25], ["s", "/admin", 25], ["zzz"]] })).toEqual([{ t: "s", p: "/blog", step: 25 }]);
    for (const b of [null, undefined, {}, { e: "x" }, { e: [] }, [["s", "/blog", 25]], { e: Array(31).fill(["s", "/blog", 25]) }]) expect(parseBatch(b)).toBeNull();
    expect(parseBatch({ e: Array(30).fill(["s", "/blog", 25]) })).toHaveLength(30);
  });
});

describe("儲存與彙總", () => {
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "usage-events-"));
    vi.stubEnv("USAGE_EVENTS_DIR", dir);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const t = (d: string) => Date.parse(`${d}T04:00:00Z`); // 台灣中午
  const ev = (...a: unknown[]) => parseBatch({ e: a })!;

  it("每天每個 key 一個計數；錯誤合併頁面與瀏覽器、記最近一次；不存任何時間戳以外的識別資訊", () => {
    recordEvents(ev(["s", "/blog", 25], ["s", "/blog", 25], ["c", "/tools", "tool-fav"], ["d", "/blog", 2], ["r", "/thsr/seats", "台北", "左營"]), t("2026-12-04"));
    recordEvents(ev(["x", "/a", "boom", "/x.js:1", "c"], ["x", "/b", "boom", "/x.js:1", "s"], ["x", "/a", "boom", "/x.js:1", "c"]), t("2026-12-04"));
    const day = JSON.parse(fs.readFileSync(path.join(dir, "2026-12-04.json"), "utf8")) as DayStore;
    expect(day.scroll).toEqual({ "/blog|25": 2 });
    expect(day.click).toEqual({ "/tools|tool-fav": 1 });
    expect(day.dwell).toEqual({ "/blog|2": 1 });
    expect(day.route).toEqual({ "/thsr/seats|台北|左營": 1 });
    expect(day.err["/x.js:1|boom"]).toMatchObject({ n: 3, pages: { "/a": 2, "/b": 1 }, br: { c: 2, s: 1 } });
    expect(JSON.stringify(day)).not.toMatch(/ip|agent|cookie/i);
  });

  it("每類每天的 key 有上限：滿了新 key 不收，舊 key 照樣加", () => {
    const stores: DayStore = { scroll: {}, click: Object.fromEntries(Array.from({ length: KEY_CAP.click }, (_, i) => [`/p|n${i}`, 1])), dwell: {}, route: {}, err: {} };
    fs.writeFileSync(path.join(dir, "2026-12-04.json"), JSON.stringify(stores));
    recordEvents(ev(["c", "/p", "brand-new"], ["c", "/p", "n0"]), t("2026-12-04"));
    const day = JSON.parse(fs.readFileSync(path.join(dir, "2026-12-04.json"), "utf8")) as DayStore;
    expect(day.click["/p|brand-new"]).toBeUndefined();
    expect(day.click["/p|n0"]).toBe(2);
  });

  it("只留 90 天：建新的一天時刪掉更舊的檔案，不碰別的檔名", () => {
    for (const d of dayList("2026-12-04", 95)) fs.writeFileSync(path.join(dir, `${d}.json`), "{}");
    fs.writeFileSync(path.join(dir, "notes.txt"), "keep");
    fs.rmSync(path.join(dir, "2026-12-04.json")); // 今天還沒有檔案 → 這次寫入會觸發清理
    recordEvents(ev(["s", "/blog", 25]), t("2026-12-04"));
    const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json"));
    expect(files).toHaveLength(90);
    expect(files).toContain("2026-12-04.json");
    expect(files).not.toContain(`${dayList("2026-12-04", 95).at(-1)}.json`);
    expect(fs.existsSync(path.join(dir, "notes.txt"))).toBe(true);
    pruneOld("2026-12-04"); // 再跑一次沒事
  });

  it("dayList 含今天、往前 n 天；跨月正確", () => {
    expect(dayList("2026-12-02", 4)).toEqual(["2026-12-02", "2026-12-01", "2026-11-30", "2026-11-29"]);
  });

  it("summarize：漏斗比例的分母是停留事件數、停留分區、點擊／起訖由多到少、錯誤依訊息合併", () => {
    const a = JSON.parse(JSON.stringify({ scroll: { "/blog/x|25": 8, "/blog/x|50": 5, "/blog/x|75": 3, "/blog/x|100": 2 }, click: { "/tools|tool-fav": 3, "/now|theme-toggle": 9 }, dwell: { "/blog/x|0": 4, "/blog/x|3": 6 }, route: { "/thsr/seats|台北|左營": 2, "/bus|高雄|台北": 5 }, err: { "/x.js:1|boom": { n: 2, last: 100, pages: { "/a": 2 }, br: { c: 2 } } } })) as DayStore;
    const b = JSON.parse(JSON.stringify({ scroll: { "/blog/x|25": 2 }, click: { "/tools|tool-fav": 4 }, dwell: { "/blog/x|3": 2 }, route: { "/thsr/seats|台北|左營": 9 }, err: { "/x.js:1|boom": { n: 1, last: 300, pages: { "/b": 1 }, br: { s: 1 } } } })) as DayStore;
    const s = summarize([a, b]);
    expect(s.funnel).toEqual([{ path: "/blog/x", views: 12, steps: [10, 5, 3, 2] }]);
    expect(s.dwell).toEqual([{ path: "/blog/x", buckets: [4, 0, 0, 8, 0], total: 12 }]);
    expect(s.clicks).toEqual([{ path: "/now", name: "theme-toggle", n: 9 }, { path: "/tools", name: "tool-fav", n: 7 }]);
    expect(s.routes.map((r) => [r.from, r.to, r.n])).toEqual([["台北", "左營", 11], ["高雄", "台北", 5]]);
    expect(s.errors).toEqual([{ where: "/x.js:1", msg: "boom", n: 3, last: 300, pages: [["/a", 2], ["/b", 1]], browsers: [["c", 2], ["s", 1]] }]);
    expect(s.days).toBe(2);
    expect(s.withData).toBe(2);
  });

  it("summarize：沒停留資料時分母不低於到過 25% 的次數（比例不會超過 100%）；空資料不會壞", () => {
    const s = summarize([{ scroll: { "/p|25": 5, "/p|50": 1 }, click: {}, dwell: {}, route: {}, err: {} }]);
    expect(s.funnel[0].views).toBe(5);
    const empty = summarize([]);
    expect(empty).toMatchObject({ days: 0, withData: 0, funnel: [], clicks: [], errors: [], dwell: [], routes: [] });
  });

  it("readUsage：只讀近 n 天，檔案壞掉當沒有", () => {
    recordEvents(ev(["c", "/tools", "tool-fav"]), t("2026-12-04"));
    recordEvents(ev(["c", "/tools", "tool-fav"]), t("2026-11-20"));
    fs.writeFileSync(path.join(dir, "2026-12-03.json"), "not json");
    expect(readUsage(7, t("2026-12-04")).clicks[0].n).toBe(1);
    expect(readUsage(30, t("2026-12-04")).clicks[0].n).toBe(2);
  });
});
