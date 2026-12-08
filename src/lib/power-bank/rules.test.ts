import { describe, expect, it } from "vitest";
import { AIRLINES, QUICK, SRC, airlineVerdict, checkPowerBank, classify, fmtWh, whFromMah, worstLevel } from "./rules";

describe("power-bank mAh → Wh", () => {
  it("官方範例：20000mAh×3.7V＝74Wh（長榮）、10000mAh＝37Wh（星宇）、27000mAh＝99.9Wh（日本國交省）", () => {
    expect(whFromMah(20000, 3.7)).toBeCloseTo(74, 6);
    expect(whFromMah(10000, 3.7)).toBeCloseTo(37, 6);
    expect(whFromMah(27000, 3.7)).toBeCloseTo(99.9, 6);
  });
  it("顯示：整數不帶 .0、最多 1 位小數", () => {
    expect(fmtWh(74)).toBe("74");
    expect(fmtWh(99.9)).toBe("99.9");
    expect(fmtWh(whFromMah(27000, 3.7))).toBe("99.9");
    expect(fmtWh(37.0000001)).toBe("37");
  });
});

describe("power-bank 100／160 門檻", () => {
  it("100 Wh 以下 ok（含 100）；超過 100 ask；160 含以下 ask；超過 160 banned", () => {
    expect(classify(99.9)).toBe("ok");
    expect(classify(100)).toBe("ok");
    expect(classify(100.01)).toBe("ask");
    expect(classify(160)).toBe("ask");
    expect(classify(160.01)).toBe("banned");
  });
  it("27000mAh×3.7V 的浮點誤差不會把 99.9 算過線；27028mAh 才剛好過 100", () => {
    expect(classify(whFromMah(27000, 3.7))).toBe("ok");
    expect(classify(whFromMah(27028, 3.7))).toBe("ask");
  });
  it("43243mAh×3.7V 以上才超過 160 Wh", () => {
    expect(classify(whFromMah(43200, 3.7))).toBe("ask");
    expect(classify(whFromMah(43244, 3.7))).toBe("banned");
  });
});

describe("power-bank 結果", () => {
  it("沒輸入（0 Wh）沒有結果", () => {
    expect(checkPowerBank({ wh: 0, qty: 1 })).toEqual([]);
  });
  it("74 Wh 帶 2 顆：全部 ok", () => {
    const r = checkPowerBank({ wh: 74, qty: 2 });
    expect(r).toHaveLength(1);
    expect(worstLevel(r)).toBe("ok");
  });
  it("帶 3 顆超過每人 2 顆（跟容量無關）", () => {
    const r = checkPowerBank({ wh: 37, qty: 3 });
    expect(r.map((f) => f.id)).toEqual(["wh", "qty"]);
    expect(worstLevel(r)).toBe("over");
    expect(r[1].zh).toContain("要少帶 1 顆");
  });
  it("120 Wh：先問航空公司，文字提到華航與星宇官網直接寫不能帶", () => {
    const r = checkPowerBank({ wh: 120, qty: 1 });
    expect(worstLevel(r)).toBe("ask");
    expect(r[0].zh).toContain("中華航空");
    expect(r[0].ja).toContain("チャイナエアライン");
  });
  it("200 Wh：不能帶", () => {
    expect(worstLevel(checkPowerBank({ wh: 200, qty: 1 }))).toBe("banned");
  });
});

describe("power-bank 各航空公司", () => {
  const v = (id: string, wh: number) => airlineVerdict(AIRLINES.find((a) => a.id === id)!, wh);
  it("74 Wh 每家都可以；200 Wh 每家都不行", () => {
    for (const a of AIRLINES) {
      expect(airlineVerdict(a, 74)).toBe("ok");
      expect(airlineVerdict(a, 200)).toBe("no");
    }
  });
  it("120 Wh：華航、星宇不行（官網寫超過 100 Wh 禁止）；樂桃、JAL、ANA 可以（160 Wh 以下）；長榮、台灣虎航官網沒寫要洽詢", () => {
    expect(v("cal", 120)).toBe("no");
    expect(v("starlux", 120)).toBe("no");
    expect(v("peach", 120)).toBe("ok");
    expect(v("jal", 120)).toBe("ok");
    expect(v("ana", 120)).toBe("ok");
    expect(v("eva", 120)).toBe("ask");
    expect(v("tigerair", 120)).toBe("ask");
  });
});

describe("power-bank 資料完整性", () => {
  it("航空公司 7 家、每家有官網連結與機上規定（中日）", () => {
    expect(AIRLINES.map((a) => a.id)).toEqual(["cal", "eva", "starlux", "tigerair", "peach", "jal", "ana"]);
    for (const a of AIRLINES) {
      expect(SRC[a.src].url).toMatch(/^https:\/\//);
      expect(a.useZh.length).toBeGreaterThan(5);
      expect(a.useJa.length).toBeGreaterThan(5);
    }
  });
  it("出處網址都是官方網域（政府或航空公司）", () => {
    const ok = /^https:\/\/(www\.)?(mlit\.go\.jp|caa\.gov\.tw|china-airlines\.com|evaair\.com|starlux-airlines\.com|tigerairtw\.com|flypeach\.com|jal\.co\.jp|ana\.co\.jp)\//;
    for (const s of Object.values(SRC)) expect(s.url).toMatch(ok);
  });
  it("2026 新規有發布日：日本國交省 2026-04-14、台灣民航局 2026-04-02", () => {
    expect(SRC.mlit.published).toBe("2026-04-14");
    expect(SRC.caa2026.published).toBe("2026-04-02");
  });
  it("速查每筆有中日答案與出處，id 不重複", () => {
    const ids = QUICK.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const q of QUICK) {
      expect(q.ansZh.length).toBeGreaterThan(10);
      expect(q.ansJa.length).toBeGreaterThan(10);
      expect(SRC[q.src].url).toMatch(/^https:/);
    }
  });
});
