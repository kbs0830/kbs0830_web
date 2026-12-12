import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { dailyFile, dailyTarget, fetchDay, newlyIndexedPaths, pendingDays, pickSite, saveDaily, saveIndexHistory, savedDays, signJwt, summarizeInspections, topRows, totals, weekRanges } from "./search-console.js";

describe("signJwt", () => {
  it("用服務帳號私鑰簽出驗得過的 RS256 JWT，scope 只有唯讀", () => {
    const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
    const key = {
      client_email: "test@example.iam.gserviceaccount.com",
      private_key: privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
    };
    const jwt = signJwt(key, 1_700_000_000);
    const [h, c, s] = jwt.split(".");
    expect(crypto.verify("RSA-SHA256", Buffer.from(`${h}.${c}`), publicKey, Buffer.from(s, "base64url"))).toBe(true);
    const claim = JSON.parse(Buffer.from(c, "base64url").toString());
    expect(claim).toMatchObject({
      iss: key.client_email,
      scope: "https://www.googleapis.com/auth/webmasters.readonly",
      aud: "https://oauth2.googleapis.com/token",
      iat: 1_700_000_000,
      exp: 1_700_003_600,
    });
    // 重新提交 sitemap 才要寫入權限，要明講
    const w = JSON.parse(Buffer.from(signJwt(key, 1_700_000_000, "https://www.googleapis.com/auth/webmasters").split(".")[1], "base64url").toString());
    expect(w.scope).toBe("https://www.googleapis.com/auth/webmasters");
  });
});

describe("pickSite", () => {
  it("網域資源優先，其次網址前置字元；沒驗證的不算", () => {
    expect(
      pickSite([
        { siteUrl: "https://kbs0830.com/", permissionLevel: "siteFullUser" },
        { siteUrl: "sc-domain:kbs0830.com", permissionLevel: "siteRestrictedUser" },
      ]),
    ).toBe("sc-domain:kbs0830.com");
    expect(pickSite([{ siteUrl: "https://kbs0830.com/", permissionLevel: "siteOwner" }])).toBe("https://kbs0830.com/");
    expect(pickSite([{ siteUrl: "sc-domain:kbs0830.com", permissionLevel: "siteUnverifiedUser" }])).toBeNull();
    expect(pickSite([{ siteUrl: "https://example.com/", permissionLevel: "siteOwner" }])).toBeNull();
    expect(pickSite(undefined)).toBeNull();
  });
});

describe("weekRanges", () => {
  it("本週＝3 天前往回 7 天，前一週緊接在前面、不重疊", () => {
    const w = weekRanges(new Date("2026-11-16T01:00:00Z"));
    expect(w.cur).toEqual({ startDate: "2026-11-07", endDate: "2026-11-13" });
    expect(w.prev).toEqual({ startDate: "2026-10-31", endDate: "2026-11-06" });
  });
  it("跨月、跨年都對", () => {
    expect(weekRanges(new Date("2027-01-02T00:00:00Z")).cur).toEqual({ startDate: "2026-12-24", endDate: "2026-12-30" });
  });
});

describe("totals", () => {
  it("沒有資料（新站常見）時是 0，不是 undefined", () => {
    expect(totals({})).toEqual({ clicks: 0, impressions: 0, ctr: 0, position: 0 });
    expect(totals({ rows: [{ clicks: 3, impressions: 40, ctr: 0.075, position: 8.2 }] }).impressions).toBe(40);
  });
});

describe("summarizeInspections", () => {
  it("數已收錄的、各狀態翻成中文、列出沒收錄的路徑", () => {
    const r = summarizeInspections([
      { url: "https://kbs0830.com/", verdict: "PASS", coverageState: "Submitted and indexed" },
      { url: "https://kbs0830.com/blog", verdict: "PASS", coverageState: "Submitted and indexed" },
      { url: "https://kbs0830.com/stats", verdict: "NEUTRAL", coverageState: "Crawled - currently not indexed" },
      { url: "https://kbs0830.com/uses", verdict: "NEUTRAL", coverageState: "Some new state" },
      { url: "https://kbs0830.com/now", error: "429 quota" },
    ]);
    expect(r.total).toBe(5);
    expect(r.indexed).toBe(2);
    expect(r.states).toEqual({
      已提交並建立索引: 2,
      "已檢索 - 尚未建立索引": 1,
      "Some new state": 1,
      查詢失敗: 1,
    });
    expect(r.notIndexed).toEqual(["/stats", "/uses", "/now"]);
  });
});

describe("topRows", () => {
  it("照曝光排（同曝光再比點擊），只取前 n 個", () => {
    const rows = [
      { keys: ["/"], clicks: 2, impressions: 6 },
      { keys: ["/a"], clicks: 0, impressions: 1 },
      { keys: ["/b"], clicks: 0, impressions: 5 },
      { keys: ["/c"], clicks: 1, impressions: 5 },
    ];
    expect(topRows({ rows }, 3).map((r: { key: string }) => r.key)).toEqual(["/", "/c", "/b"]);
    expect(topRows({})).toEqual([]);
  });
});

describe("newlyIndexedPaths", () => {
  const page = (path: string, indexed: boolean) => ({ path, indexed });
  it("現在已收錄、上次沒有的才算新收錄，順序照這次的頁面", () => {
    const before = [page("/a", true), page("/b", false), page("/c", true)];
    const now = [page("/d", true), page("/a", true), page("/b", true), page("/c", false)];
    expect(newlyIndexedPaths(before, now)).toEqual(["/d", "/b"]);
  });
  it("上次沒有任何已收錄頁（第一次跑、讀不到檔）回空，不把整站當新收錄", () => {
    expect(newlyIndexedPaths([], [page("/a", true)])).toEqual([]);
    expect(newlyIndexedPaths([page("/a", false)], [page("/a", true)])).toEqual([]);
  });
});

describe("每日存檔", () => {
  const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "gsc-daily-"));
  // 2026-12-05 12:00 台灣時間
  const NOW = Date.UTC(2026, 11, 5, 4, 0, 0);

  it("目標日＝台灣日期的前 3 天（台灣已經隔天、UTC 還在前一天也算台灣的）", () => {
    expect(dailyTarget(NOW)).toBe("2026-12-02");
    // UTC 12/04 17:00 ＝ 台灣 12/05 01:00 → 前 3 天是 12/02（不是 12/01）
    expect(dailyTarget(Date.UTC(2026, 11, 4, 17, 0, 0))).toBe("2026-12-02");
    expect(dailyTarget(Date.UTC(2026, 11, 4, 15, 59, 0))).toBe("2026-12-01");
  });

  it("檔名是 <YYYY-MM-DD>.json，只認這種檔名", () => {
    const dir = tmp();
    expect(path.basename(dailyFile(dir, "2026-12-02"))).toBe("2026-12-02.json");
    fs.writeFileSync(path.join(dir, "2026-12-01.json"), "{}");
    fs.writeFileSync(path.join(dir, "notes.json"), "{}");
    fs.writeFileSync(path.join(dir, "2026-12-02.json.tmp"), "{}");
    expect([...savedDays(dir)]).toEqual(["2026-12-01"]);
    expect(savedDays(path.join(dir, "不存在")).size).toBe(0);
  });

  it("pendingDays：由新到舊、已存在的跳過、第一天是目標日、共 480 天", () => {
    const all = pendingDays(new Set(), NOW);
    expect(all).toHaveLength(480);
    expect(all[0]).toBe("2026-12-02");
    expect(all[1]).toBe("2026-12-01");
    expect(pendingDays(new Set(["2026-12-02", "2026-11-30"]), NOW).slice(0, 2)).toEqual(["2026-12-01", "2026-11-29"]);
    expect(pendingDays(new Set(all), NOW)).toEqual([]);
  });

  it("saveDaily：已存在就跳過、不覆蓋；中途失敗就停，下一輪接著抓", async () => {
    const dir = tmp();
    fs.writeFileSync(path.join(dir, "2026-12-02.json"), '{"keep":true}');
    const calls: string[] = [];
    const ok = async (_q: unknown, date: string) => (calls.push(date), { date });
    const r1 = await saveDaily({ dir, q: null as never, now: NOW, limit: 2, fetchDayFn: ok as never });
    expect(r1).toMatchObject({ saved: 2 });
    expect(calls).toEqual(["2026-12-01", "2026-11-30"]); // 12/02 已存在，沒抓
    expect(fs.readFileSync(path.join(dir, "2026-12-02.json"), "utf8")).toBe('{"keep":true}');

    calls.length = 0;
    const failOnSecond = async (_q: unknown, date: string) => {
      if (calls.length === 1) throw new Error("429 quota");
      calls.push(date);
      return { date };
    };
    const r2 = await saveDaily({ dir, q: null as never, now: NOW, limit: 5, fetchDayFn: failOnSecond as never });
    expect(r2.saved).toBe(1);
    expect(r2.failed).toContain("2026-11-28");
    expect(fs.existsSync(path.join(dir, "2026-11-29.json"))).toBe(true);
    expect(fs.existsSync(path.join(dir, "2026-11-28.json"))).toBe(false);
    expect(fs.readdirSync(dir).some((f) => f.endsWith(".tmp"))).toBe(false);
  });

  it("fetchDay：八種維度組合、頁面去掉網域、沒資料也回完整結構", async () => {
    const seen: unknown[] = [];
    const q = async (range: unknown, extra: { dimensions: string[]; dataState: string }) => {
      seen.push([range, extra.dimensions, extra.dataState]);
      if (extra.dimensions[0] === "date") return { rows: [{ keys: ["2026-12-01"], clicks: 3, impressions: 40, ctr: 0.075, position: 8.123 }] };
      if (extra.dimensions[0] === "page" && extra.dimensions.length === 1) return { rows: [{ keys: ["https://kbs0830.com/blog"], clicks: 1, impressions: 9, ctr: 0.1111111, position: 5.55555 }] };
      if (extra.dimensions.join() === "query,country") return { rows: [{ keys: ["train times", "usa"], clicks: 0, impressions: 116, ctr: 0, position: 12.3456 }] };
      if (extra.dimensions.join() === "page,country") return { rows: [{ keys: ["https://kbs0830.com/tools/intercity-bus", "twn"], clicks: 2, impressions: 10, ctr: 0.2, position: 3 }] };
      return {};
    };
    const d = await fetchDay(q as never, "2026-12-01");
    expect(d.date).toBe("2026-12-01");
    expect(d.total).toMatchObject({ clicks: 3, impressions: 40 });
    expect(d.page[0]).toEqual({ keys: ["/blog"], clicks: 1, impressions: 9, ctr: 0.1111, position: 5.56 });
    expect(d.query).toEqual([]);
    expect(d.pageQuery).toEqual([]);
    expect(seen.map((x) => (x as unknown[][])[1])).toEqual([["date"], ["page"], ["query"], ["page", "query"], ["country"], ["device"], ["query", "country"], ["page", "country"]]);
    expect(d.queryCountry).toEqual([{ keys: ["train times", "usa"], clicks: 0, impressions: 116, ctr: 0, position: 12.35 }]);
    expect(d.pageCountry[0].keys).toEqual(["/tools/intercity-bus", "twn"]);
    expect((seen[0] as unknown[])[0]).toEqual({ startDate: "2026-12-01", endDate: "2026-12-01" });
    expect((seen[0] as unknown[])[2]).toBe("final");
  });

  it("saveIndexHistory：存成 <台灣日期>.json", () => {
    const dir = path.join(tmp(), "search-index-history");
    const f = saveIndexHistory(dir, { a: 1 }, NOW);
    expect(path.basename(f)).toBe("2026-12-05.json");
    expect(JSON.parse(fs.readFileSync(f, "utf8"))).toEqual({ a: 1 });
  });
});
