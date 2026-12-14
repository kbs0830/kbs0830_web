import { describe, expect, it } from "vitest";
import { checkMood, direction, fallbackMood, parseFred, parseTwse, parseYahoo, rocDate } from "./market-mood.js";

const HAN = /[぀-ヿ㐀-鿿]/;

describe("market-mood 解析", () => {
  it("TWSE MI_INDEX：挑發行量加權股價指數、民國年轉西元、漲跌% 帶正負號", () => {
    const rows = [
      { 日期: "1151211", 指數: "寶島股價指數", 收盤指數: "40577.33", 漲跌: "-", 漲跌點數: "2,305.75", 漲跌百分比: "-5.38" },
      { 日期: "1151211", 指數: "發行量加權股價指數", 收盤指數: "36,814.39", 漲跌: "-", 漲跌點數: "2,065.73", 漲跌百分比: "-5.31" },
    ];
    expect(parseTwse(rows)).toEqual({ id: "taiex", close: 36814.39, changePct: -5.31, date: "2026-12-11", source: "TWSE" });
  });

  it("TWSE：漲跌百分比空白時用漲跌點數自己算", () => {
    const r = parseTwse([{ 日期: "1151212", 指數: "發行量加權股價指數", 收盤指數: "10100", 漲跌: "+", 漲跌點數: "100", 漲跌百分比: "" }]);
    expect(r?.changePct).toBe(1);
  });

  it("TWSE：格式不對回 null", () => {
    expect(parseTwse(null)).toBeNull();
    expect(parseTwse([{ 指數: "臺灣50指數" }])).toBeNull();
    expect(rocDate("abc")).toBeNull();
  });

  it("FRED：跳過休市日的「.」，跟前一個交易日比", () => {
    const csv = "observation_date,NASDAQCOM\n2026-12-09,100\n2026-12-10,.\n2026-12-11,101.5\n";
    expect(parseFred(csv, "nasdaq")).toEqual({ id: "nasdaq", close: 101.5, changePct: 1.5, date: "2026-12-11", source: "FRED (Nasdaq)" });
    expect(parseFred("DATE,X\n2026-12-11,1\n", "nikkei")).toBeNull();
  });
});

describe("market-mood Yahoo", () => {
  // 日經：gmtoffset 32400（JST）。12/11、12/14 兩根；現在 12/14 盤中 → 12/14 那根不算，用 12/11 跟前一天比
  const ts = [1797206400 - 86400 * 4, 1797206400 - 86400 * 3, 1797206400]; // 12/10、12/11、12/14（JST 09:00）
  const json = (start: number, end: number) => ({
    chart: { result: [{ meta: { gmtoffset: 32400, currentTradingPeriod: { regular: { start, end } } }, timestamp: ts, indicators: { quote: [{ close: [100, 98, 99] }] } }] },
  });
  it("收盤後：最後一根是當天，跟前一根比", () => {
    const r = parseYahoo(json(1797206400, 1797228000), "nikkei", 1797240000);
    expect(r).toMatchObject({ id: "nikkei", close: 99, date: "2026-12-14", source: "Yahoo Finance" });
    expect(r?.changePct).toBeCloseTo(1.02, 2);
  });
  it("盤中：當天那根還沒收盤，不算", () => {
    const r = parseYahoo(json(1797206400, 1797228000), "nikkei", 1797210000);
    expect(r).toMatchObject({ close: 98, changePct: -2 });
  });
  it("格式不對回 null", () => {
    expect(parseYahoo({}, "nasdaq")).toBeNull();
    expect(parseYahoo({ chart: { result: [{ timestamp: [1], indicators: { quote: [{ close: [1] }] } }] } }, "nasdaq")).toBeNull();
  });
});

describe("market-mood 氣氛句", () => {
  const idx = (...ps: number[]) => ps.map((p, i) => ({ id: (["taiex", "nikkei", "nasdaq"] as const)[i], close: 1, changePct: p, date: "2026-12-11", source: "x" }));

  it("方向：全漲、全跌、互見、平盤", () => {
    expect(direction(idx(2, 1.8, 1.6))).toBe("bigUp");
    expect(direction(idx(0.5, 0.4, 0.6))).toBe("up");
    expect(direction(idx(-5.31, -3.76, -0.5))).toBe("bigDown");
    expect(direction(idx(-5.31, -3.76, 1.09))).toBe("mixed");
    expect(direction(idx(0.1, -0.2, 0.05))).toBe("flat");
  });

  it("固定句子：三種語言都有、英文沒有漢字、中日 30 字內、本身也過得了檢查", () => {
    for (const ps of [[2, 2, 2], [0.5, 0.5, 0.5], [-2, -2, -2], [-0.5, -0.5, -0.5], [1, -1, 0], [0, 0, 0]]) {
      const m = fallbackMood(idx(...ps));
      expect(HAN.test(m.en)).toBe(false);
      expect([...m["zh-Hant"]].length).toBeLessThanOrEqual(30);
      expect([...m.ja].length).toBeLessThanOrEqual(30);
      expect(checkMood({ zh: m["zh-Hant"], en: m.en, ja: m.ja })).toEqual(m);
    }
  });

  it("AI 句子：有買賣建議、預測、「建議」字眼、太長、英文有漢字 → 不收", () => {
    const ok = { zh: "台股有點累，那斯達克倒是精神不錯。", en: "Taipei looks tired, but Nasdaq is in good spirits.", ja: "台湾株はお疲れ気味、ナスダックは元気。" };
    expect(checkMood(ok)).toEqual({ "zh-Hant": ok.zh, en: ok.en, ja: ok.ja });
    expect(checkMood({ ...ok, zh: "建議逢低買進，明天會漲。" })).toBeNull();
    expect(checkMood({ ...ok, en: "You should buy the dip." })).toBeNull();
    expect(checkMood({ ...ok, ja: "明日は上がると予想。" })).toBeNull();
    expect(checkMood({ ...ok, en: "台股 is tired." })).toBeNull();
    expect(checkMood({ ...ok, zh: "一".repeat(31) })).toBeNull();
    expect(checkMood({ zh: ok.zh, en: ok.en })).toBeNull();
    expect(checkMood("nope")).toBeNull();
  });
});
