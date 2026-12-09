import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Snapshot } from "./model";

vi.mock("server-only", () => ({}));

const snap = (n = 3, speed = 90): Snapshot => ({
  updatedAt: 0,
  sections: Array.from({ length: n }, (_, i) => ({ id: `S${i}`, timeSec: 60, speed: speed - i * 10, level: (i % 5 + 1) as 1 }) ),
});

let dir: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "fwh-"));
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("freeway/history", () => {
  it("壓縮格式往返：速度四捨五入、等級保留、沒資料的路段略過", async () => {
    const { recordSnapshot, decodeFile, _resetHistoryForTest } = await import("./history");
    _resetHistoryForTest();
    const t = Date.parse("2026-12-31T04:00:00Z");
    const s = snap(3, 90.4);
    expect(recordSnapshot(s, t, dir)).toBe(true);
    const files = fs.readdirSync(dir);
    expect(files).toEqual(["2026-12-31.jsonl"]); // 台灣 12:00
    const rows = decodeFile(fs.readFileSync(path.join(dir, files[0]), "utf8"));
    expect(rows).toHaveLength(1);
    expect(rows[0].t).toBe(Math.floor(t / 1000));
    expect(rows[0].sections.get("S0")).toEqual({ speed: 90, level: 1 });
    expect(rows[0].sections.get("S2")).toEqual({ speed: 70, level: 3 });
  });

  it("同一份快取（同一個抓取時間）不重複寫；新的時間才附加", async () => {
    const { recordSnapshot, _resetHistoryForTest } = await import("./history");
    _resetHistoryForTest();
    const t = Date.parse("2026-12-31T04:00:00Z");
    expect(recordSnapshot(snap(), t, dir)).toBe(true);
    expect(recordSnapshot(snap(), t, dir)).toBe(false);
    expect(recordSnapshot(snap(), t + 300_000, dir)).toBe(true);
    const lines = fs.readFileSync(path.join(dir, "2026-12-31.jsonl"), "utf8").trim().split("\n");
    expect(lines).toHaveLength(3); // 1 標頭＋2 資料
  });

  it("路段集合有變會補寫新標頭，前後兩段都能讀對", async () => {
    const { recordSnapshot, decodeFile, _resetHistoryForTest } = await import("./history");
    _resetHistoryForTest();
    const t = Date.parse("2026-12-31T04:00:00Z");
    recordSnapshot(snap(3), t, dir);
    recordSnapshot(snap(2), t + 300_000, dir);
    const rows = decodeFile(fs.readFileSync(path.join(dir, "2026-12-31.jsonl"), "utf8"));
    expect(rows.map((r) => r.sections.size)).toEqual([3, 2]);
  });

  it("重啟後（記憶體狀態清空）接續同一天檔案不重複寫標頭", async () => {
    const { recordSnapshot, _resetHistoryForTest } = await import("./history");
    _resetHistoryForTest();
    const t = Date.parse("2026-12-31T04:00:00Z");
    recordSnapshot(snap(), t, dir);
    _resetHistoryForTest();
    recordSnapshot(snap(), t + 300_000, dir);
    const text = fs.readFileSync(path.join(dir, "2026-12-31.jsonl"), "utf8");
    expect(text.match(/"ids"/g)).toHaveLength(1);
  });

  it("保留 400 天：更舊的刪掉，剛好 400 天內的留著，其他檔名不碰", async () => {
    const { pruneHistory } = await import("./history");
    const now = Date.parse("2026-12-07T04:00:00Z");
    for (const f of ["2025-10-01.jsonl", "2025-11-01.jsonl", "2025-11-02.jsonl", "2026-12-06.jsonl", "notes.txt"]) fs.writeFileSync(path.join(dir, f), "x");
    expect(pruneHistory(dir, now)).toBe(2); // 台灣 12/07 往前 400 天＝2025-11-02：之前的刪，11-02 當天留
    expect(fs.readdirSync(dir).sort()).toEqual(["2025-11-02.jsonl", "2026-12-06.jsonl", "notes.txt"].sort());
  });

  it("資料夾不存在時 prune 不丟例外", async () => {
    const { pruneHistory } = await import("./history");
    expect(pruneHistory(path.join(dir, "none"))).toBe(0);
  });
});
