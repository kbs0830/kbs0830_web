// @vitest-environment node
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// server-only 在 vitest 底下不能 import：換成空模組
vi.mock("server-only", () => ({}));

// 全部用假資料（暫存資料夾），不碰 data/credentials/ 裡的真檔案
let dir: string;
const entry = (over: Record<string, unknown> = {}) => ({
  id: "demo-cert", publicId: "abcd234567", name: "範例證照", category: "檢定", issuer: "範例機構", date: "2024-01-02",
  certNo: "SECRET-NO-123", level: "丙級", publicOk: "yes", notes: "備註裡有同學姓名", source: { type: "drive", url: "https://example.com/secret" },
  files: [{ path: "files/a.jpg", label: "正面", preview: "previews/a.webp" }], ...over,
});
const writeList = (entries: unknown[]) => fs.writeFileSync(path.join(dir, "credentials.json"), JSON.stringify({ version: 1, entries }));
const load = async () => await import("./public-credentials");

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "cred-pub-"));
  vi.stubEnv("CREDENTIALS_DIR", dir);
});
afterEach(() => {
  vi.unstubAllEnvs();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("verifyUrl", () => {
  const id = "0123456789abcdef0123456789abcdef";
  const withSource = async (source: unknown) => {
    writeList([entry({ source })]);
    const { readPublicCredentials } = await load();
    return readPublicCredentials()[0].verifyUrl;
  };

  it("verify＋academy.claude.com＋/verify/<hex> 會輸出重組後的網址", async () => {
    expect(await withSource({ type: "verify", url: `https://academy.claude.com/verify/${id}` })).toBe(`https://academy.claude.com/verify/${id}`);
  });

  it("帶 query／hash 的輸出會被丟掉，不含 query", async () => {
    const v = await withSource({ type: "verify", url: `https://academy.claude.com/verify/${id}?token=SECRET&x=1#frag` });
    expect(v).toBe(`https://academy.claude.com/verify/${id}`);
    expect(v).not.toMatch(/[?#]|SECRET/);
  });

  it.each([
    ["drive", { type: "drive", url: `https://academy.claude.com/verify/${id}` }],
    ["gmail", { type: "gmail", url: "https://mail.google.com/mail/u/0/#inbox/abc" }],
    ["drive 網址", { type: "drive", url: "https://drive.google.com/file/d/xyz" }],
    ["http", { type: "verify", url: `http://academy.claude.com/verify/${id}` }],
    ["其他 host", { type: "verify", url: `https://evil.example.com/verify/${id}` }],
    ["子網域冒充", { type: "verify", url: `https://academy.claude.com.evil.com/verify/${id}` }],
    ["帶帳密", { type: "verify", url: `https://academy.claude.com@evil.com/verify/${id}` }],
    ["路徑不符", { type: "verify", url: "https://academy.claude.com/certificates/abc" }],
    ["id 太短", { type: "verify", url: "https://academy.claude.com/verify/abc123" }],
    ["id 非 hex", { type: "verify", url: "https://academy.claude.com/verify/" + "g".repeat(32) }],
    ["多一層路徑", { type: "verify", url: `https://academy.claude.com/verify/${id}/x` }],
    ["壞網址", { type: "verify", url: "not a url" }],
    ["沒有 source", undefined],
  ])("%s → null", async (_n, source) => {
    expect(await withSource(source)).toBeNull();
  });
});

describe("readPublicCredentials", () => {
  it("沒有清單檔或壞掉 → 空陣列，不丟例外", async () => {
    const { readPublicCredentials } = await load();
    expect(readPublicCredentials()).toEqual([]);
    fs.writeFileSync(path.join(dir, "credentials.json"), "{壞掉");
    expect(readPublicCredentials()).toEqual([]);
  });

  it("只回傳 名稱、日期、發證單位（＋分類、隨機 ID）：證號、等級、備註、來源、檔案一個都不會出現", async () => {
    writeList([entry()]);
    const { readPublicCredentials } = await load();
    const [c] = readPublicCredentials();
    expect(Object.keys(c).sort()).toEqual(["category", "date", "dateEnd", "hours", "issuer", "name", "publicId", "verifyUrl"]);
    const json = JSON.stringify(readPublicCredentials());
    for (const secret of ["SECRET-NO-123", "丙級", "同學姓名", "example.com", "a.jpg", "demo-cert"]) expect(json).not.toContain(secret);
  });

  it("只列 publicOk 是 yes 而且有合格 publicId 的；ask、no、沒 ID、ID 格式不對、重複 ID 都不列", async () => {
    writeList([
      entry({ publicId: "aaaaaaaaa2", name: "要列" }),
      entry({ publicId: "bbbbbbbbb2", publicOk: "ask", name: "ask" }),
      entry({ publicId: "ccccccccc2", publicOk: "no", name: "no" }),
      entry({ publicId: undefined, name: "沒 ID" }),
      entry({ publicId: "短", name: "ID 太短" }),
      entry({ publicId: "DDDDDDDDD2", name: "大寫不合" }),
      entry({ publicId: "aaaaaaaaa2", name: "重複 ID" }),
      entry({ publicId: "eeeeeeeee2", date: "亂寫", name: "日期壞" }),
      entry({ publicId: "ffffffff22", name: "" }),
      null,
      "字串",
    ]);
    const { readPublicCredentials } = await load();
    expect(readPublicCredentials().map((c) => c.name)).toEqual(["要列"]);
  });

  it("依日期新→舊；dateEnd 要晚於 date 才收", async () => {
    writeList([
      entry({ publicId: "aaaaaaaaa2", name: "舊", date: "2022-03-06" }),
      entry({ publicId: "bbbbbbbbb2", name: "新", date: "2024-06-03" }),
      entry({ publicId: "ccccccccc2", name: "跨天", date: "2022-04-20", dateEnd: "2022-04-23" }),
      entry({ publicId: "ddddddddd2", name: "壞結束日", date: "2023-01-01", dateEnd: "2022-01-01" }),
    ]);
    const { readPublicCredentials } = await load();
    const list = readPublicCredentials();
    expect(list.map((c) => c.name)).toEqual(["新", "壞結束日", "跨天", "舊"]);
    expect(list.find((c) => c.name === "跨天")?.dateEnd).toBe("2022-04-23");
    expect(list.find((c) => c.name === "壞結束日")?.dateEnd).toBeNull();
  });
});

describe("訓練時數", () => {
  it("1～9999 的整數才收；字串、小數、0、負數、太大都當沒有", async () => {
    writeList([
      entry({ publicId: "aaaaaaaaa2", name: "54", hours: 54 }),
      entry({ publicId: "bbbbbbbbb2", name: "字串", hours: "54" }),
      entry({ publicId: "ccccccccc2", name: "小數", hours: 2.5 }),
      entry({ publicId: "ddddddddd2", name: "零", hours: 0 }),
      entry({ publicId: "eeeeeeeee2", name: "負", hours: -3 }),
      entry({ publicId: "fffffffff2", name: "太大", hours: 10000 }),
      entry({ publicId: "ggggggggg2", name: "沒寫" }),
    ]);
    const { readPublicCredentials } = await load();
    const byName = Object.fromEntries(readPublicCredentials().map((c) => [c.name, c.hours]));
    expect(byName).toEqual({ "54": 54, 字串: null, 小數: null, 零: null, 負: null, 太大: null, 沒寫: null });
  });
});

describe("findPublicCredential", () => {
  it("用隨機 ID 找得到；證照 id、ask 的、格式不對的都找不到", async () => {
    writeList([entry({ publicId: "aaaaaaaaa2" }), entry({ id: "other", publicId: "bbbbbbbbb2", publicOk: "ask" })]);
    const { findPublicCredential } = await load();
    expect(findPublicCredential("aaaaaaaaa2")?.name).toBe("範例證照");
    expect(findPublicCredential("demo-cert")).toBeNull();
    expect(findPublicCredential("bbbbbbbbb2")).toBeNull();
    expect(findPublicCredential("../../etc")).toBeNull();
    expect(findPublicCredential("")).toBeNull();
  });
});

describe("formatPublicDate", () => {
  it("單日、同月跨天、跨月", async () => {
    const { formatPublicDate } = await load();
    expect(formatPublicDate({ date: "2022-03-06", dateEnd: null })).toBe("2022-03-06");
    expect(formatPublicDate({ date: "2022-04-20", dateEnd: "2022-04-23" })).toBe("2022-04-20 ～ 04-23");
    expect(formatPublicDate({ date: "2022-04-30", dateEnd: "2022-05-02" })).toBe("2022-04-30 ～ 2022-05-02");
  });
});
