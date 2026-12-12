import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import cwaTracks from "@/features/typhoon-flights/data/fixtures/cwa-tracks-cempaka-2026-12-12.json";
import cwaCalm from "@/features/typhoon-flights/data/fixtures/cwa-warnings-calm-2026-12-12.json";
import jmaTarget from "@/features/typhoon-flights/data/fixtures/jma-target-tc-2024-09-01.json";
import jmaSpec from "@/features/typhoon-flights/data/fixtures/jma-specifications-synthetic.json";

// 抓取層：fetch 換成假的，不打任何外部服務。重點：沒設授權碼降級、授權碼只在標頭、失敗給上次資料、3 分鐘內不重抓。
vi.mock("@/features/airports/lib/airport-board", () => ({ getBoards: vi.fn(async () => ({ khh: { value: [], at: 1, stale: false }, fuk: null })) }));

const KEY = "test-key-not-real";
let calls: { url: string; auth: string | null }[] = [];
let jmaDown = false;
let cwaDown = false;

function fakeFetch() {
  return vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, auth: new Headers(init?.headers).get("Authorization") });
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200 });
    if (url.includes("jma.go.jp")) {
      if (jmaDown) return new Response("down", { status: 503 });
      return url.endsWith("targetTc.json") ? json(jmaTarget) : json(jmaSpec);
    }
    if (cwaDown) return new Response("down", { status: 503 });
    return url.includes("W-C0034-005") ? json(cwaTracks) : json(cwaCalm);
  });
}

async function load() {
  vi.resetModules();
  (globalThis as { __kbsLiveCache?: unknown }).__kbsLiveCache = undefined;
  return (await import("@/features/typhoon-flights/lib/source")).getPageData;
}

let dir: string;
beforeEach(() => {
  calls = [];
  jmaDown = false;
  cwaDown = false;
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "typhoon-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("TYPHOON_OFFLINE", "");
  vi.stubGlobal("fetch", fakeFetch());
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("getPageData", () => {
  it("沒設 CWA_API_KEY：不連氣象署、status no-key；氣象廳與看板照常", async () => {
    vi.stubEnv("CWA_API_KEY", "");
    const getPageData = await load();
    const d = await getPageData(1_000);
    expect(d.cwa.status).toBe("no-key");
    expect(calls.some((c) => c.url.includes("cwa.gov.tw"))).toBe(false);
    expect(d.jma.ok).toBe(true);
    expect(d.jma.value).toHaveLength(2); // 假的 targetTc 兩筆
    expect(d.board.ok).toBe(true);
  });
  it("有授權碼：只放 Authorization 標頭、網址沒有金鑰；兩個資料集都抓", async () => {
    vi.stubEnv("CWA_API_KEY", KEY);
    const getPageData = await load();
    const d = await getPageData(1_000);
    const cwa = calls.filter((c) => c.url.includes("cwa.gov.tw"));
    expect(cwa).toHaveLength(2);
    expect(cwa.every((c) => c.auth === KEY && !c.url.includes(KEY))).toBe(true);
    expect(d.cwa.status).toBe("ok");
    expect(d.cwa.typhoons[0].name).toBe("查帕卡");
    expect(d.cwa.counties.length).toBeGreaterThan(15);
  });
  it("3 分鐘內再問不連網路", async () => {
    vi.stubEnv("CWA_API_KEY", KEY);
    const getPageData = await load();
    await getPageData();
    const n = calls.length;
    await getPageData();
    expect(calls.length).toBe(n);
  });
  it("氣象廳掛掉：從來沒成功過 → ok false；氣象署掛掉 → failed（不當成沒有警報）", async () => {
    vi.stubEnv("CWA_API_KEY", KEY);
    jmaDown = true;
    cwaDown = true;
    const getPageData = await load();
    const d = await getPageData();
    expect(d.jma.ok).toBe(false);
    expect(d.cwa.status).toBe("failed");
  });
  it("授權碼不會出現在錯誤訊息／log", async () => {
    vi.stubEnv("CWA_API_KEY", KEY);
    cwaDown = true;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const getPageData = await load();
    await getPageData();
    expect(warn.mock.calls.flat().join(" ")).not.toContain(KEY);
  });
  it("測試站模式（TYPHOON_OFFLINE=1）：不連網路，讀暫存 fixture 檔", async () => {
    vi.stubEnv("TYPHOON_OFFLINE", "1");
    fs.writeFileSync(path.join(dir, "typhoon-fixture.json"), JSON.stringify({ jma: { ok: true, at: 5, stale: false, value: [] } }));
    const getPageData = await load();
    const d = await getPageData(9);
    expect(calls).toHaveLength(0);
    expect(d).toMatchObject({ now: 9, jma: { at: 5 }, cwa: { status: "no-key" }, board: { ok: false } });
  });
});
