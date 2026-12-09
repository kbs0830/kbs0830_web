import { describe, expect, it } from "vitest";
import { WEATHER_CITY_IDS } from "@/shared/registry/weather-cities";
import {
  MAX_CITIES,
  MAX_DAYS,
  decodeStored,
  encodeStored,
  exampleTrip,
  holidayBlock,
  jpyBlock,
  normalizeTrip,
  parseTrip,
  prepBlock,
  quakeBlock,
  seasonBlock,
  summaryLine,
  tripLength,
  tripQuery,
  weatherBlock,
  type Normals,
  type QuakeLive,
  type Trip,
} from "@/features/my-trip/lib/plan";

const trip = (from: string, to: string, ...cities: Trip["cities"]): Trip => ({ from, to, cities });
// 每月平均：1 月 10/2°、其他月份 = 月份 + 10 / 月份（只拿來測句子，不是真資料）
const NORMALS = Object.fromEntries(WEATHER_CITY_IDS.map((id) => [id, Array.from({ length: 12 }, (_, i) => ({ high: i === 0 ? 10 : i + 11, low: i === 0 ? 2 : i + 1, rainy: 8 }))])) as Normals;

describe("輸入與網址", () => {
  it("日期對調、超過上限截掉、城市去重與限制個數、不合法的丟掉", () => {
    expect(normalizeTrip("2027-04-05", "2027-04-01", ["fk", "fk", "nope", "tokyo"])).toEqual(trip("2027-04-01", "2027-04-05", "fk", "tokyo"));
    const long = normalizeTrip("2027-01-01", "2027-12-31", [])!;
    expect(tripLength(long.from, long.to)).toBe(MAX_DAYS);
    expect(normalizeTrip("2027-01-01", null, ["fk", "osaka", "tokyo", "kyoto", "naha"])!.cities).toHaveLength(MAX_CITIES);
    expect(normalizeTrip("2027-02-30", "2027-03-01", [])).toBeNull();
    expect(normalizeTrip("2021-12-31", "2022-01-02", [])).toBeNull(); // 假日只支援 2022 起
    expect(normalizeTrip("2027-01-01", "garbage", [])).toEqual(trip("2027-01-01", "2027-01-01"));
  });

  it("網址參數只有 from、to、c，來回一樣", () => {
    const t = trip("2027-03-28", "2027-04-02", "tokyo", "kyoto");
    const q = tripQuery(t);
    expect(q).toBe("from=2027-03-28&to=2027-04-02&c=tokyo%2Ckyoto");
    const p = new URLSearchParams(q);
    expect(parseTrip((k) => p.get(k))).toEqual(t);
    expect(parseTrip(() => null)).toBeNull();
  });

  it("localStorage 壞掉當作沒有", () => {
    const t = trip("2027-03-28", "2027-04-02", "fk");
    expect(decodeStored(encodeStored(t))).toEqual(t);
    expect(decodeStored("")).toBeNull();
    expect(decodeStored("{oops")).toBeNull();
    expect(decodeStored('{"from":1}')).toBeNull();
  });

  it("範例行程：3 週後、5 天、福岡；摘要寫天數與倒數", () => {
    expect(exampleTrip("2026-12-09")).toEqual(trip("2026-12-30", "2027-01-03", "fk"));
    expect(summaryLine(trip("2027-03-28", "2027-04-02", "fk", "tokyo"), "2027-03-18")).toBe("3/28（日）～4/2（五），6 天 5 夜，福岡、東京；還有 10 天出發。");
    expect(summaryLine(trip("2027-03-28", "2027-04-02"), "2027-03-30")).toContain("旅途中");
    expect(summaryLine(trip("2027-03-28", "2027-03-28", "fk"), "2027-03-28")).toBe("3/28（日），當天來回，福岡；今天出發。");
  });
});

describe("假日・人潮", () => {
  it("2027 黃金週：碰到日本連假，也碰到台灣勞動節連假", () => {
    const b = holidayBlock(trip("2027-05-01", "2027-05-05", "osaka"));
    expect(b.headline).toBe("碰到日本連假（5/1（六）～5/5（三） 5 天），熱門景點、新幹線、飯店會比較擠，早點訂。");
    expect(b.lines.map((l) => l.text)).toContain("也碰到台灣勞動節連假（4/30（五）～5/2（日）），機票較貴、機場人多");
  });

  it("6 月平日：沒有日本國定假日、沒碰到台灣連假", () => {
    const b = holidayBlock(trip("2027-06-08", "2027-06-11", "fk"));
    expect(b.headline).toBe("行程裡沒有日本國定假日，避開了日本人出遊的連假。");
    expect(b.lines.map((l) => l.text)).toEqual(["沒碰到台灣連假"]);
  });

  it("單一天的祝日（不成連假）逐天列出", () => {
    const b = holidayBlock(trip("2027-11-02", "2027-11-04", "kyoto")); // 11/3（三）文化の日
    expect(b.headline).toBe("有 1 天是日本國定假日，當天景點人多一點，其他是平日。");
    expect(b.lines[0]).toMatchObject({ text: "日本假日 11/3（三）：文化の日", href: "/tools/jp-holidays" });
  });

  it("跨年：年末年始連到年末年始頁；台灣 2026 沒收錄但 2027 元旦有資料時只寫有的", () => {
    const b = holidayBlock(trip("2026-12-30", "2027-01-02", "tokyo"));
    expect(b.headline).toContain("碰到日本連假");
    expect(b.lines.some((l) => l.href === "/tools/japan-new-year")).toBe(true);
    expect(b.lines.some((l) => l.text.startsWith("也碰到台灣開國紀念日連假"))).toBe(true);
    expect(b.lines.some((l) => l.key === "tw-unknown")).toBe(false);
  });

  it("台灣沒資料的年份：明說還沒收錄", () => {
    const b = holidayBlock(trip("2028-06-06", "2028-06-08", "fk"));
    expect(b.lines.map((l) => l.text)).toContain("台灣 2028 年的連假還沒收錄（人事行政總處公布後補上）");
  });

  it("お盆", () => {
    expect(holidayBlock(trip("2027-08-12", "2027-08-13", "fk")).headline).toContain("お盆");
  });
});

describe("櫻花・紅葉", () => {
  it("東京 3/28～4/2 在花期內（開花平年 3/24、滿開 3/31）", () => {
    const b = seasonBlock(trip("2027-03-28", "2027-04-02", "tokyo"), {});
    expect(b.headline).toBe("東京的行程碰到櫻花季（照氣象廳平年值，每年會前後差一週）。");
    expect(b.lines[0]).toMatchObject({ href: "/tools/sakura" });
    expect(b.lines[0].text).toContain("開花平年 3/24、滿開 3/31，行程在花期內");
  });

  it("比開花早：寫早幾天、可能還沒開；太早就不提", () => {
    const b = seasonBlock(trip("2027-04-10", "2027-04-15", "sapporo"), {}); // 札幌開花平年 5/1
    expect(b.lines[0].text).toContain("行程比平年開花早 16 天，可能還沒開");
    expect(seasonBlock(trip("2027-02-01", "2027-02-03", "sapporo"), {}).lines).toEqual([]);
  });

  it("紅葉有資料就用（city-guide 每月特色）；12 月福岡沒有櫻花也沒紅葉時明說", () => {
    const b = seasonBlock(trip("2027-11-20", "2027-11-25", "kyoto"), { kyoto: { 11: "紅葉通常 11 月中旬到 12 月上旬" } });
    expect(b.headline).toBe("京都這段時間通常有紅葉可看。");
    expect(b.lines[0]).toMatchObject({ text: "京都 11 月：紅葉通常 11 月中旬到 12 月上旬", href: "/tools/kyoto-weather/11" });
    expect(seasonBlock(trip("2027-12-10", "2027-12-12", "fk"), {}).headline).toContain("不是櫻花季");
  });
});

describe("天氣", () => {
  it("遠的行程用每月平均；跨兩個月照比較冷的月份穿", () => {
    const b = weatherBlock(trip("2027-01-30", "2027-02-02", "fk"), NORMALS, null);
    expect(b.headline).toBe("福岡 1～2 月平均最高 10～12°、最低 2°。很冷，要穿厚外套。");
    // 一個城市時下面只留連結，不重複結論那句
    expect(b.lines).toEqual([{ key: "fk", text: "福岡 1 月的天氣與穿搭", href: "/tools/fukuoka-weather/1" }]);
  });

  it("4 天內用預報，預報不夠長時說只到哪天", () => {
    const fc = { fk: [{ date: "2027-01-10", max: 12, min: 4, label: "晴" }, { date: "2027-01-11", max: 10, min: 3, label: "雨" }] };
    const b = weatherBlock(trip("2027-01-11", "2027-01-14", "fk"), NORMALS, fc);
    expect(b.headline).toBe("福岡 預報 1/11（一） 最高 10°、最低 3°，雨（預報只到 1/11）。很冷，要穿厚外套。");
    expect(b.lines).toEqual([{ key: "fk", text: "福岡現在幾度、這幾天穿什麼", href: "/tools/fukuoka-weather" }]);
  });

  it("多個城市：結論寫最冷的那個", () => {
    const n = { ...NORMALS, sapporo: NORMALS.sapporo.map((m) => ({ ...m, low: m.low - 10 })) };
    const b = weatherBlock(trip("2027-01-05", "2027-01-08", "fk", "sapporo"), n, null);
    expect(b.headline).toBe("看往年平均，最冷的是札幌（最低 -8°），行李照「冬季重裝」準備。");
    expect(b.lines).toHaveLength(2);
  });

  it("沒選城市", () => {
    expect(weatherBlock(trip("2027-01-05", "2027-01-08"), NORMALS, null).headline).toContain("選了城市");
  });
});

describe("匯率、地震、出發前準備", () => {
  it("匯率：最便宜的銀行、1 萬日圓多少台幣；讀不到時明說", () => {
    const b = jpyBlock({ bank: "台灣銀行", rate: 0.2105, pct: 72, at: 0, stale: false });
    expect(b.headline).toBe("今天換日幣現鈔最便宜的是台灣銀行（0.2105），1 萬日圓約 NT$ 2,105。");
    expect(b.lines[0].text).toContain("72%");
    expect(jpyBlock(null).headline).toContain("讀不到");
  });

  const feed: QuakeLive = {
    at: 1,
    notices: [],
    quakes: [
      { at: "2027-01-10T08:00:00+09:00", maxInt: "3", place: "福岡県北西沖", prefs: ["40", "41"] },
      { at: "2027-01-09T08:00:00+09:00", maxInt: "5-", place: "石川県能登地方", prefs: ["17", "16"] },
    ],
  };

  it("地震：只算要去的縣，另一行寫全日本最大", () => {
    const b = quakeBlock(trip("2027-01-20", "2027-01-22", "fk"), feed);
    expect(b.headline).toBe("最近 7 天福岡縣有感地震 1 次，最大震度 3（1/10）。");
    expect(b.lines[0].text).toBe("全日本最大震度 5 弱（1/9 石川県能登地方），7 天共 2 次");
    expect(quakeBlock(trip("2027-01-20", "2027-01-22", "sapporo", "hakodate"), feed).headline).toBe("最近 7 天北海道沒有有感地震。");
  });

  it("地震：臨時情報用 warn；從來沒拿到資料時明說", () => {
    const b = quakeBlock(trip("2027-01-20", "2027-01-22", "fk"), { ...feed, notices: [{ title: "南海トラフ地震臨時情報（巨大地震注意）", at: "2027-01-10T09:00:00+09:00" }] });
    expect(b.tone).toBe("warn");
    expect(b.headline).toContain("南海トラフ地震臨時情報");
    expect(quakeBlock(trip("2027-01-20", "2027-01-22", "fk"), { at: null, quakes: [], notices: [] }).headline).toContain("讀不到");
  });

  it("出發前準備：東京 50Hz、福岡 60Hz；數字來自各工具的規則檔", () => {
    const b = prepBlock(trip("2027-01-20", "2027-01-22", "tokyo", "fk"));
    const plug = b.lines.find((l) => l.key === "plug")!;
    expect(plug.text).toContain("東京 50Hz、福岡 60Hz");
    expect(b.lines.find((l) => l.key === "pb")!.text).toContain("每人最多 2 顆");
    expect(b.lines.find((l) => l.key === "tc")!.text).toContain("酒 1.5 公升");
    expect(b.lines.find((l) => l.key === "tax")!.href).toBe("/tools/japan-tax#refund");
    expect(b.lines.map((l) => l.href)).toEqual(["/tools/japan-entry", "/tools/power-bank", "/tools/plug-check", "/tools/japan-tax#refund", "/tools/taiwan-customs"]);
  });
});
