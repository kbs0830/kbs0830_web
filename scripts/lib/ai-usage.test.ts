import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { dailyBudget, isStale, readAiUsage, STALE_MS, writeClaude, writeGemini } from "./ai-usage.js";

let dir: string;
let file: string;
beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "ai-usage-"));
  file = path.join(dir, "ai-usage.json");
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

/** readAiUsage 是 JS 模組、回傳型別是推出來的；測試只看欄位值，用寬鬆型別 */
type Loose = Record<"claude" | "gemini", Record<string, { used: number } | string | null>>;

const NOW = Date.parse("2026-12-07T00:00:00Z");

describe("ai-usage 讀寫", () => {
  it("檔案不存在或壞掉：兩邊都是 null", () => {
    expect(readAiUsage(file)).toEqual({ claude: null, gemini: null });
    fs.writeFileSync(file, "{壞掉");
    expect(readAiUsage(file)).toEqual({ claude: null, gemini: null });
  });

  it("Claude 寫入已用 %；Gemini 的剩餘 % 換算成已用 % 且不蓋掉 Claude", () => {
    writeClaude({ fiveHour: [26, "2026-12-06T20:50:00Z"], weekly: [85, "2026-12-08T06:00:00Z"] }, NOW, file);
    writeGemini(
      [
        { group: "Gemini Models", window: "Weekly Limit Remaining", remaining: 96, resetAt: "2026-12-13T17:32:41Z" },
        { group: "Gemini Models", window: "Five Hour Limit Remaining", remaining: 40, resetAt: "2026-12-07T03:00:00Z" },
        { group: "Claude and GPT models", window: "Weekly Limit Remaining", remaining: 100, resetAt: "1970-01-01T00:00:00Z" },
      ],
      NOW,
      file,
    );
    const u = readAiUsage(file) as Loose;
    expect((u.claude.weekly as { used: number }).used).toBe(85);
    expect(u.claude.fable).toBeNull();
    expect((u.gemini.weekly as { used: number }).used).toBe(4);
    expect((u.gemini.fiveHour as { used: number }).used).toBe(60);
    expect(u.gemini.updatedAt).toBe("2026-12-07T00:00:00.000Z");
  });

  it("Gemini 讀不到任何列就不覆蓋上一份；壞數字被丟掉", () => {
    writeClaude({ weekly: [10, "2026-12-08T06:00:00Z"] }, NOW, file);
    expect(writeGemini([], NOW, file)).toBeNull();
    writeClaude({ weekly: [Number.NaN, "x"] }, NOW, file);
    expect((readAiUsage(file) as Loose).claude.weekly).toBeNull();
  });
});

describe("isStale / dailyBudget", () => {
  it("30 分鐘內新、超過舊、沒時間算舊", () => {
    expect(isStale(new Date(NOW - STALE_MS + 1000).toISOString(), NOW)).toBe(false);
    expect(isStale(new Date(NOW - STALE_MS - 1000).toISOString(), NOW)).toBe(true);
    expect(isStale(null, NOW)).toBe(true);
  });
  it("到重置前每天可用：(97−已用)÷剩幾天；已過重置回 null", () => {
    expect(dailyBudget(4, "2026-12-10T00:00:00Z", 97, NOW)).toBe(31);
    expect(dailyBudget(4, "2026-12-06T00:00:00Z", 97, NOW)).toBeNull();
    expect(dailyBudget(4, null, 97, NOW)).toBeNull();
  });
});
