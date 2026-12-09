import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import fixture from "../data/fixtures/list-sample.json";
import { getQuakeFeed, QUAKE_TTL_MS, QUAKE_URL, type QuakeSnapshot } from "./source";

// 快照與 3 分鐘間隔（使用者：外部 API 不要太頻繁）。fetch 換成假的、DATA_DIR 指到暫存資料夾，不打氣象廳。

let dir: string;
const file = () => path.join(dir, "jma-quake.json");
const read = () => JSON.parse(fs.readFileSync(file(), "utf8")) as QuakeSnapshot;
const ok = () => new Response(JSON.stringify(fixture), { status: 200 });

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "jma-quake-"));
  vi.stubEnv("DATA_DIR", dir);
  vi.stubEnv("JMA_QUAKE_FILE", "");
  vi.stubEnv("JMA_QUAKE_OFFLINE", "");
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("getQuakeFeed", () => {
  it("第一次去抓、存快照；3 分鐘內再問不連網路", async () => {
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal("fetch", fetchMock);
    const t0 = 1_800_000_000_000;
    const a = await getQuakeFeed(t0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe(QUAKE_URL);
    expect(a.quakes).toHaveLength(5);
    expect(a).toMatchObject({ at: t0, stale: false });
    expect(read()).toMatchObject({ v: 1, checkedAt: t0, at: t0, failed: false });

    await getQuakeFeed(t0 + QUAKE_TTL_MS - 1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await getQuakeFeed(t0 + QUAKE_TTL_MS);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("很多人同時打開只抓一次", async () => {
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal("fetch", fetchMock);
    await Promise.all([getQuakeFeed(1), getQuakeFeed(1), getQuakeFeed(1)]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("氣象廳掛掉：給上一份、標 stale；失敗後 3 分鐘內也不重試", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ok()));
    const t0 = 1_800_000_000_000;
    await getQuakeFeed(t0);
    const down = vi.fn(async () => new Response("Service Unavailable", { status: 503 }));
    vi.stubGlobal("fetch", down);
    const b = await getQuakeFeed(t0 + QUAKE_TTL_MS);
    expect(down).toHaveBeenCalledTimes(1);
    expect(b).toMatchObject({ at: t0, stale: true });
    expect(b.quakes).toHaveLength(5);
    await getQuakeFeed(t0 + QUAKE_TTL_MS + 60_000);
    expect(down).toHaveBeenCalledTimes(1);
  });

  it("從來沒抓到過又失敗：沒有資料（頁面顯示後備畫面）；回傳格式不對也算失敗", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("<html>維護中</html>", { status: 200 })));
    const f = await getQuakeFeed(5);
    expect(f).toEqual({ quakes: [], notices: [], at: null, stale: true });
    expect(read()).toMatchObject({ at: 0, failed: true, checkedAt: 5 });
  });

  it("E2E 寫的假快照（checkedAt＝現在）直接用，不連網路", async () => {
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal("fetch", fetchMock);
    const now = 2_000_000_000_000;
    fs.writeFileSync(file(), JSON.stringify({ v: 1, checkedAt: now, at: now - 1000, failed: false, quakes: [], notices: [{ title: "南海トラフ地震臨時情報", at: "2026-01-01T00:00:00+09:00" }] }));
    const f = await getQuakeFeed(now + 1000);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(f.notices).toHaveLength(1);
  });

  it("測試站（JMA_QUAKE_OFFLINE=1）：快照再舊也不連網路，沒有快照就是沒資料", async () => {
    vi.stubEnv("JMA_QUAKE_OFFLINE", "1");
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal("fetch", fetchMock);
    expect(await getQuakeFeed(1)).toEqual({ quakes: [], notices: [], at: null, stale: false });
    fs.writeFileSync(file(), JSON.stringify({ v: 1, checkedAt: 1, at: 1, failed: false, quakes: [], notices: [] }));
    expect(await getQuakeFeed(10 * QUAKE_TTL_MS)).toMatchObject({ at: 1, stale: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("快照壞掉當作沒有，重新抓", async () => {
    fs.writeFileSync(file(), "{壞掉");
    const fetchMock = vi.fn(async () => ok());
    vi.stubGlobal("fetch", fetchMock);
    const f = await getQuakeFeed(10);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(f.quakes.length).toBeGreaterThan(0);
  });
});
