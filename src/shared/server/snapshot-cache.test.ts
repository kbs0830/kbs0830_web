import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cachedWithSnapshot } from "@/shared/server/snapshot-cache";

// 天氣、空品共用的磁碟快照：429／逾時給舊的、重啟後未過 TTL 不重抓、OPEN_METEO_OFFLINE 不連網路

let file: string;
const F = { env: "SNAPSHOT_TEST_FILE", name: "x.json" };
let n = 0;
const key = () => `t:snap-${n++}`;
beforeEach(() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "snap-"));
  file = path.join(dir, "x.json");
  process.env.SNAPSHOT_TEST_FILE = file;
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => {
  fs.rmSync(path.dirname(file), { recursive: true, force: true });
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("cachedWithSnapshot", () => {
  it("成功寫快照；快照未過 TTL 不呼叫 loader（部署重啟）", async () => {
    const a = vi.fn().mockResolvedValue({ t: 1 });
    expect((await cachedWithSnapshot(key(), F, 60_000, a))?.value).toEqual({ t: 1 });
    const b = vi.fn().mockResolvedValue({ t: 2 });
    const r = await cachedWithSnapshot(key(), F, 60_000, b); // 新 key＝像重啟後的空記憶體
    expect(b).not.toHaveBeenCalled();
    expect(r).toMatchObject({ value: { t: 1 }, stale: false });
  });
  it("429／逾時：給過期的快照＋舊時間（stale）；沒快照回 null", async () => {
    expect(await cachedWithSnapshot(key(), F, 1000, () => Promise.reject(new Error("429")))).toBeNull();
    const at = Date.now() - 5000;
    fs.writeFileSync(file, JSON.stringify({ at, value: { t: 9 } }));
    const r = await cachedWithSnapshot(key(), F, 1000, () => Promise.reject(new DOMException("timeout", "TimeoutError")));
    expect(r).toMatchObject({ value: { t: 9 }, at, stale: true });
  });
  it("OPEN_METEO_OFFLINE=1：不呼叫 loader", async () => {
    vi.stubEnv("OPEN_METEO_OFFLINE", "1");
    const l = vi.fn();
    expect(await cachedWithSnapshot(key(), F, 1000, l)).toBeNull();
    fs.writeFileSync(file, JSON.stringify({ at: 1, value: { t: 3 } }));
    expect((await cachedWithSnapshot(key(), F, 1000, l))?.value).toEqual({ t: 3 });
    expect(l).not.toHaveBeenCalled();
  });
});
