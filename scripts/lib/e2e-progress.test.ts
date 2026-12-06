import { afterEach, describe, expect, it, vi } from "vitest";
import { createProgressTracker, parseProgressLine, remainingMs } from "./e2e-progress.js";

describe("parseProgressLine：line reporter 的 [n/N]", () => {
  it("一般的一行（前面帶清行的 ANSI 碼）", () => {
    expect(parseProgressLine("\x1b[1A\x1b[2K[130/604] [chromium] › e2e/foo.spec.ts:12:3 › 標題")).toEqual({ done: 130, total: 604 });
  });
  it("重試的那行（[n/N] (retries)）也認得；重試讓 n 超過 N 時夾在 N", () => {
    expect(parseProgressLine("[12/40] (retries) [chromium] › e2e/a.spec.ts")).toEqual({ done: 12, total: 40 });
    expect(parseProgressLine("[41/40] (retries) x")).toEqual({ done: 40, total: 40 });
  });
  it("不是進度的行：標題裡的 [1/2]、總數 0、失敗訊息", () => {
    expect(parseProgressLine("  1) [chromium] › e2e/a.spec.ts › 分頁 [1/2]")).toBeNull();
    expect(parseProgressLine("[0/0]")).toBeNull();
    expect(parseProgressLine("Running 604 tests using 5 workers")).toBeNull();
    expect(parseProgressLine("")).toBeNull();
  });
});

describe("createProgressTracker：節流後回報", () => {
  afterEach(() => vi.useRealTimers());

  it("輸出切在行中間也解析得到；同一個數字不重複回報", () => {
    let t = 0;
    const got: unknown[] = [];
    const tr = createProgressTracker({ onUpdate: (p) => got.push(p), throttleMs: 0, now: () => t });
    tr.feed("\x1b[2K[1/3");
    expect(got).toEqual([]);
    t = 10;
    tr.feed("] a\n[1/3] a 又印一次\n");
    expect(got).toEqual([{ done: 1, total: 3, at: 10 }]);
    t = 20;
    tr.feed(Buffer.from("[2/3] b\r\n"));
    expect(got).toEqual([{ done: 1, total: 3, at: 10 }, { done: 2, total: 3, at: 20 }]);
  });

  it("5 秒內只送一次，期間最後一筆用計時器補送；flush 送出還沒送的", () => {
    vi.useFakeTimers();
    let t = 1000;
    const got: { done: number }[] = [];
    const tr = createProgressTracker({ onUpdate: (p) => got.push(p), throttleMs: 5000, now: () => t });
    tr.feed("[1/10] a\n");
    expect(got.map((p) => p.done)).toEqual([1]);
    t = 2000;
    tr.feed("[2/10] b\n[3/10] c\n");
    expect(got.map((p) => p.done)).toEqual([1]); // 節流中
    t = 6000;
    vi.advanceTimersByTime(4000);
    expect(got.map((p) => p.done)).toEqual([1, 3]); // 補送最新的那筆，中間的 2 跳過
    t = 7000;
    tr.feed("[4/10] d\n");
    expect(got.map((p) => p.done)).toEqual([1, 3]);
    tr.flush();
    expect(got.map((p) => p.done)).toEqual([1, 3, 4]);
    tr.flush(); // 沒有新的就不送
    expect(got).toHaveLength(3);
  });

  it("latest() 看得到最新進度；非進度的行不影響", () => {
    const tr = createProgressTracker({ onUpdate: () => {}, throttleMs: 0 });
    expect(tr.latest()).toBeNull();
    tr.feed("tick\n[5/9] x\n");
    expect(tr.latest()).toMatchObject({ done: 5, total: 9 });
  });
});

describe("remainingMs：每項平均 × 剩下項數", () => {
  it("這一輪做了 130 項花 260 秒（每項 2 秒），剩 474 項 ≈ 948 秒，再扣掉做到第 130 項之後又過的時間", () => {
    const startedAt = 0;
    const p = { done: 130, total: 604, at: 260_000 };
    expect(remainingMs(p, startedAt, 260_000)).toBe(948_000);
    expect(remainingMs(p, startedAt, 270_000)).toBe(938_000);
  });
  it("才剛開始（不到 3 項）用歷史的每項時間；沒有歷史回 null", () => {
    const p = { done: 1, total: 100, at: 30_000 };
    expect(remainingMs(p, 0, 30_000, { perItemMs: 1500 })).toBe(148_500);
    expect(remainingMs(p, 0, 30_000)).toBeNull();
  });
  it("全部做完是 0、超過估計也不會變負數；沒有進度回 null", () => {
    expect(remainingMs({ done: 10, total: 10, at: 50_000 }, 0, 60_000)).toBe(0);
    expect(remainingMs({ done: 5, total: 10, at: 10_000 }, 0, 999_000)).toBe(0);
    expect(remainingMs(null, 0, 1)).toBeNull();
  });
});
