import { describe, expect, it } from "vitest";
import type { AnswerEvent, CrossingAnswer, Name } from "./crossing-answer";
import type { BoardRow, RunningTrain } from "./live-answer";
import type { LiveTrainResp } from "./live-types";
import { bucketCounts, bucketOf, codeLead, crossingLead, delayLabel, delayTone, eventCounts, flatten, hhmm, liveListLead, liveStationLead, liveTrainLead, numberLead } from "./lead";
import { readTrainNumber } from "./train-numbers";
import { lookupStations, isBopomofoQuery } from "./station-codes";

// 結論句模板（parts/18.md §10.1-1）：資料不同句子就不同、0 筆／查不到／沒即時資料各有一句、英文句子沒有漢字。
const n = (zh: string, en: string): Name => ({ zh, en });
const HAN = /\p{Script=Han}/u;

const train = (no: string, delay: number, extra: Partial<RunningTrain> = {}): RunningTrain => ({
  no, cls: "110G", clsName: n("自強 EMU3000", "Tze-Chiang EMU3000"), rank: 3, group: "express", dest: n("臺東", "Taitung"), origin: n("七堵", "Qidu"), at: n("臺北", "Taipei"), status: 2, delay, ...extra,
});

describe("狀態與分布", () => {
  it("分界：0 準點、1～5 小誤點、6 以上大誤點、沒資料", () => {
    expect([0, 1, 5, 6, 40].map(delayTone)).toEqual(["ok", "limited", "limited", "bad", "bad"]);
    expect(delayTone(undefined)).toBe("none");
  });
  it("文字：準點、晚 N 分、表定", () => {
    expect(delayLabel(0, false)).toBe("準點");
    expect(delayLabel(12, false)).toBe("晚 12 分");
    expect(delayLabel(12, true)).toBe("12 min late");
    expect(delayLabel(undefined, true)).toBe("Scheduled");
  });
  it("誤點分布四格", () => {
    expect([0, 1, 5, 6, 15, 16, 90].map(bucketOf)).toEqual(["ok", "small", "small", "mid", "mid", "big", "big"]);
    expect(bucketCounts([{ delay: 0 }, { delay: 0 }, { delay: 3 }, { delay: 20 }])).toEqual({ ok: 2, small: 1, mid: 0, big: 1 });
  });
  it("hhmm 過午夜折回 0 點", () => {
    expect(hhmm(452)).toBe("07:32");
    expect(hhmm(1450)).toBe("00:10");
  });
});

describe("即時誤點：全線", () => {
  it("有誤點：講幾班在跑、幾班晚、最晚的是誰", () => {
    const r = liveListLead(false, [train("111", 0), train("408", 3), train("1131", 25, { clsName: n("區間車", "Local"), dest: n("基隆", "Keelung") })], true);
    expect(r.text).toBe("現在全線有 3 班車在跑，2 班誤點（1 班晚超過 5 分）；最晚的是 1131 次區間車（往基隆），晚 25 分。");
    expect(r.tone).toBe("normal");
  });
  it("全部準點、沒有車、沒有即時資料各有一句", () => {
    expect(liveListLead(false, [train("111", 0)], true).text).toContain("全部準點");
    expect(liveListLead(false, [], true).tone).toBe("empty");
    expect(liveListLead(false, [], false).text).toContain("即時資料");
  });
  it("英文沒有漢字", () => {
    for (const t of [[train("111", 0), train("1131", 25)], [train("111", 0)], []]) expect(HAN.test(liveListLead(true, t, true).text)).toBe(false);
    expect(liveListLead(true, [train("1131", 1)], true).text).toBe("1 train running on the network right now and 1 is late. The latest is train 1131, Tze-Chiang EMU3000 to Taitung, 1 min late.");
  });
});

describe("即時誤點：一班車", () => {
  const base = { date: "2026-12-03", live: true, dataTime: 1, stale: false, scheduleStale: false, nowMin: 480, train: { no: "111", clsName: n("自強 EMU3000", "Tze-Chiang EMU3000"), group: "express", origin: n("七堵", "Qidu"), dest: n("枋寮", "Fangliao") }, stops: [] };
  it("在跑：位置、晚幾分、下一站", () => {
    const r = liveTrainLead(false, { ...base, running: train("111", 3, { next: { name: n("板橋", "Banqiao"), eta: 521 } }) } as LiveTrainResp);
    expect(r.text).toBe("111 次自強 EMU3000已離開臺北站，晚 3 分；下一站板橋預計 08:41 到。");
    expect(liveTrainLead(true, { ...base, running: train("111", 0, { status: 0, next: { name: n("板橋", "Banqiao"), eta: 521 } }) } as LiveTrainResp).text).toBe("Train 111 (Tze-Chiang EMU3000) is entering Taipei, on time; next stop Banqiao, due about 08:41.");
  });
  it("已到終點", () => {
    expect(liveTrainLead(false, { ...base, running: train("111", 0) } as LiveTrainResp).text).toContain("已到終點");
  });
  it("不在看板上：說原因、下一步", () => {
    const r = liveTrainLead(false, { ...base, running: null } as LiveTrainResp);
    expect(r.tone).toBe("empty");
    expect(r.text).toContain("還沒發車");
    expect(HAN.test(liveTrainLead(true, { ...base, running: null } as LiveTrainResp).text)).toBe(false);
  });
});

describe("即時誤點：車站", () => {
  const row = (no: string, est: number, delay: number | undefined, terminal = false): BoardRow => ({ no, cls: "1131", clsName: n("區間車", "Local"), rank: 8, group: "local", dest: n("基隆", "Keelung"), sched: est, est, delay, terminal });
  it("講幾班、幾班晚、最近一班", () => {
    const r = liveStationLead(false, n("臺中", "Taichung"), [row("1131", 500, 4), row("111", 510, 0)], true);
    expect(r.text).toBe("臺中站接下來 90 分鐘有 2 班車停靠，其中 1 班晚點；最近一班是 08:20 的 1131 次區間車往基隆，晚 4 分。");
  });
  it("終點站、0 班、沒即時資料", () => {
    expect(liveStationLead(false, n("基隆", "Keelung"), [row("1131", 500, 0, true)], true).text).toContain("（終點，只下車）");
    expect(liveStationLead(false, n("基隆", "Keelung"), [], true).tone).toBe("empty");
    expect(liveStationLead(true, n("基隆", "Keelung"), [row("1131", 500, undefined)], false).text).toContain("scheduled times");
    expect(HAN.test(liveStationLead(true, n("臺中", "Taichung"), [row("1131", 500, 4)], true).text)).toBe(false);
  });
});

describe("交會", () => {
  const ev = (kind: AnswerEvent["kind"], time: number, no: string, where: Partial<AnswerEvent>): AnswerEvent => ({
    kind, time, ...where, key: no, pos: 0,
    other: { no, cls: "1131", clsName: n("區間車", "Local"), rank: 8, group: "local", origin: n("新竹", "Hsinchu"), dest: n("基隆", "Keelung"), ghost: false },
  });
  const ans = (events: AnswerEvent[]): CrossingAnswer => ({
    train: { no: "111", cls: "110G", clsName: n("自強 EMU3000", "Tze-Chiang EMU3000"), group: "express", origin: n("七堵", "Qidu"), dest: n("枋寮", "Fangliao"), start: 443, end: 772, stops: [] },
    events, compared: 900, route: [], lines: {},
  });
  const events = [ev("cross", 483.4, "1128", { at: n("板橋", "Banqiao") }), ev("cross", 487, "408", { between: [n("板橋", "Banqiao"), n("浮洲", "Fuzhou")] }), ev("overtakes", 520, "2153", { at: n("桃園", "Taoyuan") })];
  it("計數", () => expect(eventCounts(events)).toEqual({ cross: 2, overtaken: 0, overtakes: 1 }));
  it("中文：幾班交會、超過幾班、第一個是誰在哪", () => {
    expect(crossingLead(false, ans(events)).text).toBe("111 次沿途會跟 2 班對向車交會、超過 1 班車。第一個是約 08:03 在板橋站的 1128 次區間車。");
  });
  it("被超車也要講", () => {
    expect(crossingLead(false, ans([ev("overtaken", 500, "5", { at: n("中壢", "Zhongli") })])).text).toContain("被超車（待避）1 次");
  });
  it("英文沒有漢字", () => {
    const t = crossingLead(true, ans(events)).text;
    expect(HAN.test(t)).toBe(false);
    expect(t).toBe("Train 111 crosses 2 oncoming trains and passes 1 train. The first crossing is train 1128 (Local) at about 08:03, at Banqiao.");
  });
  it("0 筆", () => expect(crossingLead(false, ans([])).text).toBe("111 次沿途沒有跟其他列車交會或超車。"));
});

describe("車次解讀", () => {
  it("111：自強號、逆行、西幹線", () => {
    expect(numberLead(false, readTrainNumber("111")).text).toBe("111 次是自強號（奇數：逆行）：西幹線專用。");
  });
  it("不在原則裡的號段說看不出來", () => {
    const r = numberLead(false, readTrainNumber("6001"));
    expect(r.tone).toBe("empty");
    expect(r.text).toContain("看不出是什麼車");
  });
  it("錯誤輸入各有一句", () => {
    expect(numberLead(false, readTrainNumber("")).tone).toBe("empty");
    expect(numberLead(false, readTrainNumber("12ab")).text).toContain("只能輸入");
  });
  it("英文沒有漢字（含 an／a）", () => {
    for (const q of ["111", "1006", "511", "5208", "6001", "7"]) {
      const t = numberLead(true, readTrainNumber(q, true)).text;
      expect(HAN.test(t), q).toBe(false);
    }
    expect(numberLead(true, readTrainNumber("111", true)).text).toBe("Train 111 is a Tze-Chiang Limited Express (Odd: “up” direction (ni-xing)): Western Trunk only.");
  });
});

describe("注音略號", () => {
  const lead = (q: string, en = false) => {
    const hits = lookupStations(q);
    return codeLead(en, q, hits, isBopomofoQuery(q));
  };
  it("站名 → 略號", () => expect(flatten(lead("臺北").segs)).toBe("臺北站的注音略號是 ㄊㄞ。"));
  it("略號 → 站名", () => expect(flatten(lead("ㄊㄓ").segs)).toContain("臺中"));
  it("沒有略號的站、查不到、空白", () => {
    expect(flatten(lead("新烏日").segs)).toContain("沒有注音略號");
    expect(lead("ㄅㄅㄅㄅ").tone).toBe("empty");
    expect(lead("").tone).toBe("empty");
  });
  it("英文：站名與注音是分開的片段（頁面會包 lang）", () => {
    const l = lead("臺北", true);
    expect(l.segs.filter((s) => typeof s !== "string")).toEqual([{ zh: "臺北" }, { zh: "ㄊㄞ" }]);
    expect(l.segs.filter((s) => typeof s === "string").some((s) => HAN.test(s as string))).toBe(false);
  });
});
