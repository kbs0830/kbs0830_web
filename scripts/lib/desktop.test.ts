import { describe, expect, it } from "vitest";
import { summarizeFrames } from "./desktop.mjs";

// 桌機的「螢幕實際送出的影格」（2026-12-01）：從 Chrome trace 的 PipelineReporter 算，對應手機讀的 SurfaceFlinger。
// 真的 trace 長這樣（Chrome 158，2026-12-01 在桌機錄的）：每一格 vsync 一個 frame_sequence，通常有兩筆（主執行緒那份＋合成器 fork 的那份），
// 各自一對 b／e 事件，state 寫在 b 的 args.frame_reporter 裡。這裡用同樣形狀的假事件。

const PID = 100;
const PERIOD = 8_333; // 120Hz，微秒
let nextId = 0;

type State = "ALL" | "PARTIAL" | "DROPPED" | "NONE";
const STATE: Record<State, string> = { ALL: "STATE_PRESENTED_ALL", PARTIAL: "STATE_PRESENTED_PARTIAL", DROPPED: "STATE_DROPPED", NONE: "STATE_NO_UPDATE_DESIRED" };

/** 第 seq 格的一筆結算。smooth：Chrome 判定這格沒畫到會不會影響順暢度；lateUs：比 vsync 晚多久才結束 */
function reporter(seq: number, state: State, { smooth = state === "DROPPED", pid = PID, lateUs = PERIOD } = {}) {
  const id = { local: `0x${(++nextId).toString(16)}` };
  const base = { name: "PipelineReporter", cat: "cc,benchmark,disabled-by-default-devtools.timeline.frame", pid, tid: 1, id2: id };
  return [
    { ...base, ph: "b", ts: seq * PERIOD, args: { frame_reporter: { state: STATE[state], affects_smoothness: smooth, frame_source: 1, frame_sequence: seq } } },
    { ...base, ph: "e", ts: seq * PERIOD + lateUs, args: {} },
  ];
}
/** 一格：合成器那份＋主執行緒那份 */
const frame = (seq: number, a: State, b?: State) => [...reporter(seq, a), ...(b ? reporter(seq, b) : [])];
const frames = (from: number, to: number, a: State, b?: State) => Array.from({ length: to - from + 1 }, (_, i) => frame(from + i, a, b)).flat();

describe("summarizeFrames：桌機螢幕影格", () => {
  it("每一格都畫出來：fps＝更新率、沒有掉格", () => {
    const r = summarizeFrames(frames(1, 120, "ALL", "ALL"), PID);
    expect(r).toMatchObject({ frames: 120, fps: 120, janky: 0, stalls: 0, refreshHz: 120 });
    expect(r.maxMs).toBe(8); // 沒有掉格時回報一個 vsync 的長度
  });

  it("同一格有兩筆：一筆「沒東西要更新」、一筆畫出來 → 算畫出來（不是掉格）", () => {
    const r = summarizeFrames(frames(1, 60, "NONE", "ALL"), PID);
    expect(r).toMatchObject({ frames: 60, janky: 0 });
  });

  it("主執行緒那份沒趕上、合成器那份先畫出來（PARTIAL）→ 算畫出來", () => {
    const r = summarizeFrames([...frames(1, 10, "ALL", "ALL"), ...frames(11, 20, "ALL", "PARTIAL"), ...frames(21, 30, "ALL", "ALL")], PID);
    expect(r).toMatchObject({ frames: 30, janky: 0, stalls: 0 });
  });

  it("連掉 9 格：掉格數 9、最長間隔＝掉格前那格到下一格畫出來、超過 50ms 算一次停頓", () => {
    const r = summarizeFrames([...frames(1, 30, "ALL", "ALL"), ...frames(31, 39, "DROPPED"), ...frames(40, 70, "ALL", "ALL")], PID);
    expect(r.frames).toBe(61);
    expect(r.janky).toBe(9);
    expect(r.maxMs).toBe(83); // 第 30 格畫出來 → 第 40 格畫出來：10 個 vsync
    expect(r.stalls).toBe(1);
  });

  it("掉 2 格（約 25ms）：有掉格，但不到 50ms 不算停頓", () => {
    const r = summarizeFrames([...frames(1, 30, "ALL"), ...frames(31, 32, "DROPPED"), ...frames(33, 60, "ALL")], PID);
    expect(r).toMatchObject({ janky: 2, maxMs: 25, stalls: 0 });
  });

  it("畫面本來就沒在動的那段時間不算卡頓（按鈕按下去之前、動畫播完之後）", () => {
    // 動畫 20 格 → 靜止 120 格（1 秒）→ 動畫 20 格
    const r = summarizeFrames([...frames(1, 20, "ALL"), ...frames(21, 140, "NONE"), ...frames(141, 160, "ALL")], PID);
    expect(r).toMatchObject({ frames: 40, janky: 0, stalls: 0, maxMs: 8 });
  });

  it("靜止之後才掉格：間隔從靜止結束算起，不把靜止的那一秒算進去", () => {
    const r = summarizeFrames([...frames(1, 20, "ALL"), ...frames(21, 140, "NONE"), ...frames(141, 143, "DROPPED"), ...frames(144, 160, "ALL")], PID);
    expect(r.janky).toBe(3);
    expect(r.maxMs).toBe(33); // 第 140 格（靜止的最後一格）→ 第 144 格畫出來：4 個 vsync
    expect(r.stalls).toBe(0);
  });

  it("Chrome 判定不影響順暢度的 DROPPED 不算掉格", () => {
    const r = summarizeFrames([...frames(1, 10, "ALL"), ...reporter(11, "DROPPED", { smooth: false }), ...frames(12, 20, "ALL")], PID);
    expect(r.janky).toBe(0);
  });

  it("只看這一頁的 renderer：別的 process（瀏覽器視窗自己的合成器、其他分頁）的事件不算", () => {
    const other = Array.from({ length: 50 }, (_, i) => reporter(i + 1, "DROPPED", { pid: 999 })).flat();
    const r = summarizeFrames([...other, ...frames(1, 30, "ALL")], PID);
    expect(r).toMatchObject({ frames: 30, janky: 0 });
  });

  it("模擬的 vsync 偶爾晚到（headless）：更新率取偏快的那一端", () => {
    // 多數間隔 9.6ms、少數準時的 8.33ms——實測 headless 就是這樣，螢幕是 120Hz
    const events = [];
    let ts = 0;
    for (let i = 1; i <= 100; i++) {
      ts += i % 5 === 0 ? 8_333 : 9_600;
      const id = { local: `0x${(++nextId).toString(16)}` };
      const base = { name: "PipelineReporter", cat: "x", pid: PID, tid: 1, id2: id };
      events.push({ ...base, ph: "b", ts, args: { frame_reporter: { state: STATE.ALL, affects_smoothness: false, frame_source: 1, frame_sequence: i } } }, { ...base, ph: "e", ts: ts + 9_000, args: {} });
    }
    const r = summarizeFrames(events, PID);
    expect(r.refreshHz).toBe(120);
    expect(r.fps).toBeGreaterThan(100);
    expect(r.fps).toBeLessThan(112);
  });

  it("畫出來的不到兩格（畫面完全沒變化）：回 0，不要除以 0", () => {
    expect(summarizeFrames([], PID)).toEqual({ frames: 0, fps: 0, janky: 0, maxMs: 0, stalls: 0 });
    expect(summarizeFrames(frame(1, "ALL"), PID)).toEqual({ frames: 1, fps: 0, janky: 0, maxMs: 0, stalls: 0 });
  });

  it("舊版 Chrome 的欄位名稱（chrome_frame_reporter）也認", () => {
    const old = frames(1, 20, "ALL").map((e) => (e.ph === "b" ? { ...e, args: { chrome_frame_reporter: (e.args as { frame_reporter: unknown }).frame_reporter } } : e));
    expect(summarizeFrames(old, PID).frames).toBe(20);
  });
});
