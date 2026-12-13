import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
const cmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
import { pruneOldDays } from "./timetable-source";

let dir = "";
afterEach(() => {
  if (dir) fs.rmSync(dir, { recursive: true, force: true });
});

describe("pruneOldDays（台鐵每日班表備份保留期）", () => {
  it("只刪今天以前的 tra-day-YYYY-MM-DD.json，今天、未來、其他檔不動", () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "tra-prune-"));
    const names = ["tra-day-2026-12-01.json", "tra-day-2026-12-12.json", "tra-day-2026-12-13.json", "tra-day-2027-01-30.json", "tra-day-2026-12-01.json.123.tmp", "radar.json"];
    for (const n of names) fs.writeFileSync(path.join(dir, n), "{}");
    expect(pruneOldDays(dir, "2026-12-13").toSorted(cmp)).toEqual(["tra-day-2026-12-01.json", "tra-day-2026-12-12.json"]);
    expect(fs.readdirSync(dir).toSorted(cmp)).toEqual(["radar.json", "tra-day-2026-12-01.json.123.tmp", "tra-day-2026-12-13.json", "tra-day-2027-01-30.json"]);
  });

  it("資料夾不存在不丟例外", () => {
    expect(pruneOldDays(path.join(os.tmpdir(), "no-such-dir-tra-prune"), "2026-12-13")).toEqual([]);
  });
});
