import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadBanks, peekJpyRates, parseBotCsv, parseEsun, parseHncb, parseMega, parseSinopacJsonp, parseYahoo, purchaseDecision } from "@/features/jpy/lib/jpy-rate";

// 2026-11-22 從台銀、玉山、Yahoo 實際抓到的格式（截短）
const BOT = [
  "幣別,匯率,現金,即期,遠期10天,遠期30天,遠期60天,遠期90天,遠期120天,遠期150天,遠期180天,匯率,現金,即期,遠期10天,遠期30天,遠期60天,遠期90天,遠期120天,遠期150天,遠期180天",
  "USD,本行買入,32.54000,32.86500,32.87000,32.80400,32.70500,32.61400,32.53000,32.43700,32.35400,本行賣出,33.21000,33.01500,32.97400,32.91600,32.82400,32.74200,32.66700,32.58100,32.50800,",
  "JPY,本行買入,0.19860,0.20540,0.20500,0.20490,0.20480,0.20480,0.20480,0.20480,0.20480,本行賣出,0.21140,0.21040,0.20910,0.20930,0.20920,0.20920,0.20920,0.20930,0.20930,",
].join("\r\n");

const ESUN =
  '[{"@type":"ExchangeRateSpecification","name":"日圓 即期匯率 銀行買入","description":"日圓 即期匯率 銀行買入","currency":"JPY","currentExchangeRate":{"@type":"UnitPriceSpecification","price":"0.2062","priceCurrency":"JPY"}},' +
  '{"@type":"ExchangeRateSpecification","name":"日圓 即期匯率 銀行賣出","currency":"JPY","currentExchangeRate":{"price":"0.2102"}},' +
  '{"@type":"ExchangeRateSpecification","name":"日圓 現金匯率 銀行買入","currency":"JPY","currentExchangeRate":{"price":"0.2052"}},' +
  '{"@type":"ExchangeRateSpecification","name":"日圓 現金匯率 銀行賣出","currency":"JPY","currentExchangeRate":{"price":"0.2122"}},' +
  '{"@type":"ExchangeRateSpecification","name":"美元 現金匯率 銀行賣出","currency":"USD","currentExchangeRate":{"price":"33.2"}}]';

describe("parseBotCsv", () => {
  it("抓 JPY 那行的現金／即期買入賣出", () => {
    expect(parseBotCsv(BOT)).toEqual({ cashBuy: 0.1986, spotBuy: 0.2054, cashSell: 0.2114, spotSell: 0.2104 });
  });
  it("格式變了、或數字不合理（0.1～0.5 以外）就丟錯，不要顯示錯的價格", () => {
    expect(() => parseBotCsv("<html>Challenge Validation</html>")).toThrow();
    expect(() => parseBotCsv(BOT.replace("0.21140", "21.14"))).toThrow();
  });
});

describe("parseEsun", () => {
  it("從 JSON-LD 抓日圓（不會抓到美元那筆）", () => {
    expect(parseEsun(ESUN)).toEqual({ cashBuy: 0.2052, cashSell: 0.2122, spotBuy: 0.2062, spotSell: 0.2102 });
  });
  it("找不到就丟錯", () => {
    expect(() => parseEsun("<html></html>")).toThrow();
  });
});

describe("parseYahoo", () => {
  it("每天一筆（台灣日期）、去掉沒有收盤價的", () => {
    const day = 86400;
    const t0 = Date.parse("2026-08-01T00:00:00Z") / 1000;
    const timestamp = Array.from({ length: 12 }, (_, i) => t0 + i * day);
    const close = timestamp.map((_, i) => (i === 3 ? null : 0.2 + i / 1000));
    const out = parseYahoo({ chart: { result: [{ timestamp, indicators: { quote: [{ close }] } }] } });
    expect(out).toHaveLength(11);
    expect(out[0]).toEqual({ date: "2026-08-01", rate: 0.2 });
    expect(out.find((p) => p.date === "2026-08-04")).toBeUndefined();
  });
});

describe("purchaseDecision（作品的決策引擎）", () => {
  it("目標匯率＝預算 ÷ 日圓價格；現金賣出 ≤ 目標就買", () => {
    expect(purchaseDecision(0.2114, 2600, 12000)).toBe("buy"); // 目標 0.2167
    expect(purchaseDecision(0.2114, 2500, 12000)).toBe("wait"); // 目標 0.2083
    expect(purchaseDecision(0.2114, 0, 12000)).toBeNull();
  });
});

// 2026-11-29 從兆豐、永豐、華南實際抓到的格式（截短）
const MEGA = {
  updateTime: "2026/11/29 17:56:12",
  rates: [
    { currKey: "USD|01", spot: { bid: "32.8800", ask: "32.9800" }, cash: { bid: "32.4", ask: "33.3" } },
    { currKey: "JPY|08", spot: { bid: "0.2046", ask: "0.2087" }, cash: { bid: "0.1974", ask: "0.2101" } },
  ],
};
const SINOPAC = (buy: string, sell: string) =>
  `genCASHResult([{"TitleInfo":"報價時間","SubInfo":[{"DataValue1":"美元(USD)","DataValue2":"32.1","DataValue3":"33.0","DataValue4":"USD"},{"DataValue1":"日圓(JPY)","DataValue2":"${buy}","DataValue3":"${sell}","DataValue4":"JPY"}]}])`;
const HNCB = [
  { CUR_ID: "44", BUY_AMT_BOARD: "0.2047", SELL_AMT_BOARD: "0.2090", DESC_ENG: "JPY30DAYS", TYPE: "forward" },
  { CUR_ID: "14", BUY_AMT_BOARD: "0.204500", SELL_AMT_BOARD: "0.208600", DESC_ENG: "JPY", TYPE: "" },
  // 2026-12-08 華南官網接口實際回傳的現鈔那筆（DESC_CHI＝日圓現鈔）
  { CUR_ID: "33", BUY_AMT_BOARD: "0.200200", SELL_AMT_BOARD: "0.209200", DESC_ENG: "JPY (CASH)", TYPE: "" },
];

describe("parseMega", () => {
  it("抓 JPY 的現金／即期（bid 銀行買、ask 銀行賣），不會抓到美元", () => {
    expect(parseMega(MEGA)).toEqual({ cashBuy: 0.1974, cashSell: 0.2101, spotBuy: 0.2046, spotSell: 0.2087 });
  });
  it("沒有 JPY、數字不合理就丟錯", () => {
    expect(() => parseMega({ rates: [] })).toThrow();
    expect(() => parseMega({ rates: [{ currKey: "JPY|08", cash: { bid: "1", ask: "21" }, spot: {} }] })).toThrow();
  });
});

describe("parseSinopacJsonp", () => {
  it("拆掉 callback 包裝，抓 DataValue4＝JPY 那筆", () => {
    expect(parseSinopacJsonp(SINOPAC("0.2021", "0.2103"))).toEqual({ buy: 0.2021, sell: 0.2103 });
  });
  it("格式變了就丟錯", () => {
    expect(() => parseSinopacJsonp("<html>blocked</html>")).toThrow();
    expect(() => parseSinopacJsonp('cb([{"SubInfo":[]}])')).toThrow();
  });
});

describe("parseHncb", () => {
  it("即期取 TYPE 空字串的 JPY（不取遠期），現鈔取 JPY (CASH)", () => {
    expect(parseHncb(HNCB)).toEqual({ cashBuy: 0.2002, cashSell: 0.2092, spotBuy: 0.2045, spotSell: 0.2086 });
  });
  it("只有遠期、沒有即期，或沒有現鈔那筆，就丟錯", () => {
    expect(() => parseHncb([HNCB[0], HNCB[2]])).toThrow();
    expect(() => parseHncb([HNCB[0], HNCB[1]])).toThrow();
  });
});

describe("loadBanks：抓不到的銀行不從排名消失（2026-12-13）", () => {
  beforeEach(() => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), "jpy0-"));
    process.env.JPY_BOT_FILE = path.join(d, "bot.json");
    process.env.JPY_HNCB_FILE = path.join(d, "hncb.json");
  });
  afterEach(() => {
    fs.rmSync(path.dirname(process.env.JPY_BOT_FILE!), { recursive: true, force: true });
    delete process.env.JPY_BOT_FILE;
    delete process.env.JPY_HNCB_FILE;
  });
  const ok = { cashBuy: 0.2, cashSell: 0.21, spotBuy: 0.2, spotSell: 0.209 };
  const loaders = [
    { id: "bot" as const, name: "台灣銀行", load: async () => ok },
    { id: "hncb" as const, name: "華南銀行", load: async (): Promise<typeof ok> => { throw new Error("timeout"); } },
  ];
  it("withMissing：華南失敗又沒有舊資料時留一列佔位，排在最後、標 unavailable", async () => {
    const rows = await loadBanks(undefined, true, loaders);
    expect(rows.map((r) => r.id)).toEqual(["bot", "hncb"]);
    expect(rows[1]).toMatchObject({ unavailable: true, cashSell: null, spotSell: null, at: 0 });
    expect(rows[0].unavailable).toBeUndefined();
  });
  it("不帶 withMissing（航線頁的日幣卡）維持原樣：抓不到的直接跳過", async () => {
    expect((await loadBanks(undefined, false, loaders)).map((r) => r.id)).toEqual(["bot"]);
  });
});

// 磁碟快照＋單家逾時不拖整體（2026-12-13）
describe("loadBanks：磁碟快照與慢的那家", () => {
  const ok = { cashBuy: 0.2, cashSell: 0.21, spotBuy: 0.2, spotSell: 0.209 };
  const IDS = ["BOT", "ESUN", "MEGA", "SINOPAC", "HNCB", "YAHOO"];
  let dir: string;
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "jpy-"));
    for (const id of IDS) process.env[`JPY_${id}_FILE`] = path.join(dir, `jpy-${id}.json`);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    // 記憶體快取是全域的：清掉前面測試留下的 jpy:* 項目
    (globalThis as { __kbsLiveCache?: Map<string, unknown> }).__kbsLiveCache?.forEach((_, k) => k.startsWith("jpy:") && (globalThis as { __kbsLiveCache?: Map<string, unknown> }).__kbsLiveCache!.delete(k));
  });
  afterEach(() => {
    for (const id of IDS) delete process.env[`JPY_${id}_FILE`];
    fs.rmSync(dir, { recursive: true, force: true });
    vi.restoreAllMocks();
  });

  it("成功就寫快照；快照在 TTL 內時不呼叫 loader，peekJpyRates 讀得到（模擬重啟後記憶體是空的）", async () => {
    await loadBanks(undefined, false, [{ id: "bot", name: "台灣銀行", load: async () => ok }]);
    expect(JSON.parse(fs.readFileSync(process.env.JPY_BOT_FILE!, "utf8")).value).toEqual(ok);
    (globalThis as { __kbsLiveCache?: Map<string, unknown> }).__kbsLiveCache?.delete("jpy:bot");
    const load = vi.fn(async () => ok);
    const rows = await loadBanks(undefined, false, [{ id: "bot", name: "台灣銀行", load }]);
    expect(load).not.toHaveBeenCalled();
    expect(rows[0]).toMatchObject({ id: "bot", cashSell: 0.21, stale: false });
    (globalThis as { __kbsLiveCache?: Map<string, unknown> }).__kbsLiveCache?.delete("jpy:bot");
    expect(peekJpyRates()?.banks.map((b) => b.id)).toEqual(["bot"]);
  });

  it("慢的那家不拖住整體：maxWaitMs 到了就先給磁碟上的舊資料（stale），其他家照常", async () => {
    fs.writeFileSync(process.env.JPY_HNCB_FILE!, JSON.stringify({ at: Date.now() - 3600_000, value: { ...ok, cashSell: 0.22 } }));
    const hang = () => new Promise<typeof ok>((res) => setTimeout(() => res(ok), 3000));
    const t0 = performance.now();
    const rows = await loadBanks(100, true, [
      { id: "bot", name: "台灣銀行", load: async () => ok },
      { id: "hncb", name: "華南銀行", load: hang },
    ]);
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(rows.map((r) => [r.id, r.stale, r.cashSell])).toEqual([["bot", false, 0.21], ["hncb", true, 0.22]]);
  });

  it("慢的那家沒有任何舊資料：整體照樣在 maxWaitMs 內回來，withMissing 留佔位", async () => {
    const hang = () => new Promise<typeof ok>((res) => setTimeout(() => res(ok), 3000));
    const t0 = performance.now();
    const rows = await loadBanks(100, true, [{ id: "hncb", name: "華南銀行", load: hang }]);
    expect(performance.now() - t0).toBeLessThan(1000);
    expect(rows[0]).toMatchObject({ unavailable: true });
  });

  it("peekJpyRates 讀磁碟快照（記憶體空的、沒連網路）", () => {
    const at = Date.now() - 1000;
    fs.writeFileSync(process.env.JPY_ESUN_FILE!, JSON.stringify({ at, value: ok }));
    fs.writeFileSync(process.env.JPY_YAHOO_FILE!, JSON.stringify({ at, value: [{ date: "2026-12-12", rate: 0.205 }] }));
    const r = peekJpyRates();
    expect(r?.banks.map((b) => b.id)).toEqual(["esun"]);
    expect(r).toMatchObject({ at, latestMid: { rate: 0.205 } });
  });
});
