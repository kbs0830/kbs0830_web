import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __closeDb, addDone, listDone, recentEvents } from "@/features/admin/lib/db";


describe("done_log", () => {
  beforeEach(() => vi.stubEnv("ADMIN_DB_FILE", ":memory:"));
  afterEach(() => { __closeDb(); vi.unstubAllEnvs(); });

  it("新增的放最前面、預設日期是台灣今天、操作有紀錄", () => {
    addDone("舊的", "a", "2026-11-01", 1000);
    addDone("新的", "b", null, Date.UTC(2026, 10, 26, 17, 0)); // UTC 17:00 ＝ 台灣 11/27 01:00
    const rows = listDone();
    expect(rows.map((r) => r.title)).toEqual(["新的", "舊的"]);
    expect(rows[0].day).toBe("2026-11-27");
    expect(recentEvents().map((e) => e.action)).toEqual(["done.add", "done.add"]);
  });
});
