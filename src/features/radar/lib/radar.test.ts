import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { radarTotal } from "@/features/radar/lib/radar-api";

// 首頁雷達「總共收到 N 架次」讀的 radarTotal()（2026-12-09 改成永不歸零的累計）。用自己的暫存檔，不碰正式的 data/
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "radar-total-"));
const file = path.join(dir, "radar.json");
afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));
beforeEach(() => vi.stubEnv("RADAR_FILE", file));

const write = (o: unknown) => fs.writeFileSync(file, typeof o === "string" ? o : JSON.stringify(o));
const days = { "2026-12-01": { unique: 100 }, "2026-12-02": { unique: 40 } };

describe("radarTotal", () => {
  it("有 archived：已刪掉的日子也算，起算日用 since（不是 days 最早一天）", () => {
    write({ since: "2026-08-01", status: {}, days, archived: { unique: 5000, peak: 9, days: 90 } });
    expect(radarTotal()).toEqual({ unique: 5140, from: "2026-08-01" });
  });

  it("還沒有 archived（剛部署的舊檔）：退回 days 加總，不是 0", () => {
    write({ since: "2026-11-21", status: {}, days });
    expect(radarTotal()).toEqual({ unique: 140, from: "2026-11-21" });
  });

  it("檔案不存在、壞掉、沒有 status／days：回 null（首頁顯示說明文字，不顯示 0）", () => {
    fs.rmSync(file, { force: true });
    expect(radarTotal()).toBeNull();
    write("{ 壞掉的 json");
    expect(radarTotal()).toBeNull();
    write({ since: "2026-11-21", days });
    expect(radarTotal()).toBeNull();
    write({ since: "2026-11-21", status: {} });
    expect(radarTotal()).toBeNull();
  });

  it("archived 欄位亂寫：當 0 處理，其餘照算", () => {
    write({ since: "2026-11-21", status: {}, days, archived: { unique: "abc" } });
    expect(radarTotal()).toEqual({ unique: 140, from: "2026-11-21" });
  });
});
