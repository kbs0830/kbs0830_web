import { describe, expect, it } from "vitest";
import { buildChainage, crossingsFor } from "./crossing";
import { analyzeDay, runsOn } from "./overtaking";
import { TRAINS } from "./timetable";
import { crossingAnswer, numberAnswer, overtakingAnswer, seatsAnswer } from "./answers";

const CJK = /[\u3400-\u9fff]/;

describe("seatsAnswer", () => {
  const rows = [
    { no: 1245, dep: "09:51", std: "X", biz: "L" },
    { no: 803, dep: "10:21", std: "O", biz: "O" },
    { no: 615, dep: "08:03", std: "L", biz: "X" },
  ] as const;
  it("最早有標準座位的那班（O 優先於 L）", () => {
    expect(seatsAnswer(false, 1, 11, "ok", rows)).toBe("台北 → 左營 官方回報 3 班，標準車廂還有座位的最早一班是 10:21 的 803 次。");
  });
  it("只剩座位有限時講「還剩少量座位」", () => {
    expect(seatsAnswer(false, 1, 11, "ok", [rows[0], rows[2]])).toContain("還剩少量座位的最早一班是 08:03 的 615 次");
  });
  it("標準車廂全滿、0 筆、同一站、錯誤各有一句", () => {
    expect(seatsAnswer(false, 1, 11, "ok", [rows[0]])).toContain("標準車廂全部沒位了；商務車廂還有 1 班有位");
    expect(seatsAnswer(false, 1, 11, "ok", [])).toContain("沒有回報開放訂位的班次");
    expect(seatsAnswer(false, 3, 3, "same")).toContain("同一站");
    expect(seatsAnswer(false, 1, 11, "error")).toContain("重試");
  });
  it("英文沒有漢字", () => {
    for (const s of [seatsAnswer(true, 1, 11, "ok", rows), seatsAnswer(true, 1, 11, "ok", []), seatsAnswer(true, 1, 11, "ok", [rows[0]]), seatsAnswer(true, 1, 1, "same"), seatsAnswer(true, 1, 11, "error")]) expect(s).not.toMatch(CJK);
  });
});

describe("overtakingAnswer", () => {
  const day = analyzeDay(TRAINS, 2);
  const withWaits = day.results.find((r) => r.waits.length > 0)!;
  const none = day.results.find((r) => r.waits.length === 0)!;
  it("有待避：站名、班數都是資料算的", () => {
    const s = overtakingAnswer(false, withWaits.train, withWaits.waits);
    expect(s).toContain(`${withWaits.train.no} 次`);
    expect(s).toContain(`讓 ${withWaits.overtakenCount} 班快車先走`);
  });
  it("沒待避", () => {
    expect(overtakingAnswer(false, none.train, [])).toContain("沒有被任何班次超過");
  });
  it("英文沒有漢字", () => {
    expect(overtakingAnswer(true, withWaits.train, withWaits.waits)).not.toMatch(CJK);
    expect(overtakingAnswer(true, none.train, [])).not.toMatch(CJK);
  });
});

describe("crossingAnswer", () => {
  const ch = buildChainage(TRAINS);
  const t = TRAINS.find((x) => x.no === 803)!;
  const running = TRAINS.filter((x) => runsOn(x, 2));
  const ev = crossingsFor(t, running, ch);
  it("803：交會班數與第一班", () => {
    const { text } = crossingAnswer(false, "803", t, 2, true, ev);
    const n = ev.filter((e) => e.kind === "cross").length;
    expect(text).toContain(`跟 ${n} 班對向車交會`);
    expect(text).toMatch(/第一班是約 \d\d:\d\d .+的 \d+ 次。$/);
  });
  it("空白、查不到（附建議）、沒開都是 empty", () => {
    expect(crossingAnswer(false, "", undefined, 2, false, []).tone).toBe("empty");
    expect(crossingAnswer(false, "9999", undefined, 2, false, [], [803, 805]).text).toBe("時刻表裡沒有 9999 次。試試 803 或 805。");
    expect(crossingAnswer(false, "803", t, 2, false, []).text).toContain("星期三沒有開");
  });
  it("英文沒有漢字", () => {
    expect(crossingAnswer(true, "803", t, 2, true, ev).text).not.toMatch(CJK);
    expect(crossingAnswer(true, "9999", undefined, 2, false, [], [803, 805]).text).not.toMatch(CJK);
  });
});

describe("numberAnswer", () => {
  it("方向、奇偶、停站數", () => {
    const t = TRAINS.find((x) => x.no === 803)!;
    expect(numberAnswer(false, t)).toMatch(/^803 次是南下（單數）、12 站停 \d+ 站/);
    expect(numberAnswer(true, t)).not.toMatch(CJK);
  });
});
