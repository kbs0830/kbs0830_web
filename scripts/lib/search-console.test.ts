import { describe, expect, it } from "vitest";
import crypto from "node:crypto";
import { newlyIndexedPaths, pickSite, signJwt, summarizeInspections, topRows, totals, weekRanges } from "./search-console.js";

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
