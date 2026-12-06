import { describe, expect, it } from "vitest";
import { buildPrompt, findSecret, geminiQuotaOk, parseUsage } from "./gemini";

// 2026-12-07 agy 1.5.25 的實際輸出
const SAMPLE = [
  "Gemini Models\tWeekly Limit Remaining\t98%\t2026-12-13T17:32:41Z",
  "Gemini Models\tFive Hour Limit Remaining\t4%\t2026-12-06T22:32:41Z",
  "Claude and GPT models\tWeekly Limit Remaining\t100%\t1970-01-01T00:00:00Z",
  "",
].join("\r\n");

describe("parseUsage／geminiQuotaOk", () => {
  it("讀出每一行的剩餘百分比", () => {
    const rows = parseUsage(SAMPLE);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual({ group: "Gemini Models", window: "Weekly Limit Remaining", remaining: 98, resetAt: "2026-12-13T17:32:41Z" });
  });
  it("5 小時只剩 4% → 不送，理由寫出哪一項", () => {
    const r = geminiQuotaOk(parseUsage(SAMPLE));
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("Five Hour");
  });
  it("都夠 → 可以送；讀不到 Gemini 那幾行 → 不送", () => {
    expect(geminiQuotaOk(parseUsage(SAMPLE.replace("\t4%", "\t60%"))).ok).toBe(true);
    expect(geminiQuotaOk(parseUsage("Fetching…")).ok).toBe(false);
  });
});

describe("findSecret", () => {
  it("擋 .env 形式的金鑰、私鑰、fr24key、各家 token", () => {
    expect(findSecret("TDX_CLIENT_SECRET=abcdef123456")).not.toBeNull();
    expect(findSecret("-----BEGIN OPENSSH PRIVATE KEY-----")).not.toBeNull();
    expect(findSecret('{"fr24key":"x"}')).not.toBeNull();
    expect(findSecret("ghp_" + "a".repeat(36))).not.toBeNull();
  });
  it("一般文字、提到 token 這個字不擋", () => {
    expect(findSecret("消費税の計算です。token 數量 13,999")).toBeNull();
    expect(findSecret("PASSWORD 欄位要隱藏")).toBeNull();
  });
});

describe("buildPrompt", () => {
  it("開頭叫它不要用工具，內容包在分隔線裡", () => {
    const p = buildPrompt("校對", "本文");
    expect(p.startsWith("不要使用任何工具")).toBe(true);
    expect(p).toContain("===== 內容開始 =====\n本文\n===== 內容結束 =====");
  });
});
