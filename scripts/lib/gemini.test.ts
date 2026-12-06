import { describe, expect, it } from "vitest";
import { buildPrompt, dailyBudget, findSecret, geminiQuotaOk, parseUsage } from "./gemini";

// 2026-12-07 agy 1.5.25 的實際輸出
const SAMPLE = [
  "Gemini Models\tWeekly Limit Remaining\t98%\t2026-12-13T17:32:41Z",
  "Gemini Models\tFive Hour Limit Remaining\t3%\t2026-12-06T22:32:41Z",
  "Claude and GPT models\tWeekly Limit Remaining\t100%\t1970-01-01T00:00:00Z",
  "",
].join("\r\n");

describe("parseUsage／geminiQuotaOk", () => {
  it("讀出每一行的剩餘百分比", () => {
    const rows = parseUsage(SAMPLE);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toEqual({ group: "Gemini Models", window: "Weekly Limit Remaining", remaining: 98, resetAt: "2026-12-13T17:32:41Z" });
  });
  it("5 小時只剩 3% → 不送，理由寫出哪一項", () => {
    const r = geminiQuotaOk(parseUsage(SAMPLE));
    expect(r.ok).toBe(false);
    expect(r.reason).toContain("Five Hour");
  });
  it("都夠 → 可以送；讀不到 Gemini 那幾行 → 不送", () => {
    expect(geminiQuotaOk(parseUsage(SAMPLE.replace("\t3%", "\t60%"))).ok).toBe(true);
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
  it("有截圖：只准 view_file 看列出的那幾張，其他工具一樣不准", () => {
    const p = buildPrompt("看版面", "", ["1-a.png", "2-b.png"]);
    expect(p.startsWith("只准用 view_file 看工作資料夾裡的這幾張圖：1-a.png、2-b.png")).toBe(true);
    expect(p).toContain("不要執行指令");
    expect(p).not.toContain("內容開始");
  });
});

describe("dailyBudget", () => {
  it("剩 97%、還有 6 天 → 用到 97%（留 3%）平均每天約 15.6%", () => {
    const now = Date.parse("2026-12-07T17:32:41Z");
    expect(dailyBudget(97, "2026-12-13T17:32:41Z", now)).toEqual({ days: 6, perDay: 15.6 });
  });
  it("已經到 3% 以下 → 每天 0", () => {
    expect(dailyBudget(2, "2026-12-13T17:32:41Z", Date.parse("2026-12-12T00:00:00Z")).perDay).toBe(0);
  });
});
