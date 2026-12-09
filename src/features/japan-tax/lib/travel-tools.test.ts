import { describe, expect, it } from "vitest";
import { TAX_FREE_MIN_EXCL, isRefundSystem, refundDeadline, splitTax, taxFreeBasket, taxFreeCheck } from "@/features/japan-tax/lib/japan-tax";
import { DESTINATIONS, checkFrequency, checkPlug, checkVoltage, worst } from "@/features/plug-check/lib/plug-check";
import { bestCashSell, twdToYen, yenToTwd } from "@/features/jpy/lib/yen-card";

// 2026-11-30 新增的三個旅行小工具：日本退稅試算、出國電器相容檢查、日圓速算卡

const dest = (id: string) => DESTINATIONS.find((d) => d.id === id)!;

describe("japan-tax", () => {
  it("splitTax：未稅 1000、10% → 稅 100、含稅 1100；含稅 1100 → 未稅 1000", () => {
    expect(splitTax(1000, "excl", 10)).toEqual({ excl: 1000, tax: 100, incl: 1100 });
    expect(splitTax(1100, "incl", 10)).toEqual({ excl: 1000, tax: 100, incl: 1100 });
    expect(splitTax(0, "excl", 10)).toBeNull();
  });
  it("免稅門檻看「稅抜」5,000：含稅 5,500 剛好、5,498 差一點", () => {
    expect(TAX_FREE_MIN_EXCL).toBe(5000);
    const ok = taxFreeCheck(5500, "incl", 10)!;
    expect(ok.eligible).toBe(true);
    expect(ok.refund).toBe(500);
    expect(ok.net).toBe(5000);
    const no = taxFreeCheck(5498, "incl", 10)!;
    expect(no.eligible).toBe(false);
    expect(no.shortBy).toBe(1);
    expect(no.refund).toBe(0);
    expect(no.net).toBe(5498);
  });
  it("多筆合計：3,000 + 3,000 含稅 10% 各自不夠、加起來稅抜 5,456 才達標；8% 食品可混", () => {
    expect(taxFreeCheck(3000, "incl", 10)!.eligible).toBe(false);
    const b = taxFreeBasket([{ amount: 3000, rate: 10 }, { amount: 3000, rate: 10 }], "incl")!;
    expect(b.excl).toBe(5456);
    expect(b.eligible).toBe(true);
    expect(b.refund).toBe(544);
    expect(b.incl).toBe(6000);
    const mix = taxFreeBasket([{ amount: 5000, rate: 10 }, { amount: 1080, rate: 8 }, { amount: 0, rate: 10 }], "incl")!;
    expect(mix.count).toBe(2);
    expect(mix.tax).toBe(454 + 80);
    expect(taxFreeBasket([{ amount: 0, rate: 10 }], "incl")).toBeNull();
    expect(taxFreeBasket([{ amount: 4999, rate: 10 }], "excl")!.shortBy).toBe(1);
  });
  it("8%（外帶食品）一樣看稅抜金額", () => {
    expect(taxFreeCheck(5400, "incl", 8)!.eligible).toBe(true);
    // 5,399 含稅 → 稅抜 ceil(4999.07)=5,000 其實也夠；5,398 → 4,999 才差 1
    expect(taxFreeCheck(5399, "incl", 8)!.eligible).toBe(true);
    expect(taxFreeCheck(5398, "incl", 8)!.eligible).toBe(false);
  });
  it("海關確認期限：購買日翌日起算 90 天（11/1 買 → 隔年 1/30）", () => {
    expect(refundDeadline("2026-11-01")).toBe("2027-01-30");
    expect(refundDeadline("2026-12-31")).toBe("2027-03-31");
    expect(refundDeadline("2026-02-30")).toBeNull();
    expect(refundDeadline("亂打")).toBeNull();
  });
  it("2026-11-01 起算新制", () => {
    expect(isRefundSystem("2026-10-31")).toBe(false);
    expect(isRefundSystem("2026-11-01")).toBe(true);
  });
});

describe("plug-check", () => {
  it("電壓：通用電器到哪都行", () => {
    for (const d of DESTINATIONS) expect(checkVoltage("wide", d).level, d.id).toBe("ok");
  });
  it("110V 電器到日本 100V：能用但電熱類功率剩約 83%", () => {
    const v = checkVoltage("110", dest("jp-west"));
    expect(v.level).toBe("warn");
    expect(v.powerRatio).toBeCloseTo((100 / 110) ** 2, 5);
    expect(v.text).toContain("83%");
  });
  it("100V 日本電器回台灣 110V：高 10%，電熱類變 121%", () => {
    const v = checkVoltage("100", dest("tw"));
    expect(v.level).toBe("warn");
    expect(v.text).toContain("121%");
  });
  it("110–120V 電器在台灣、美國都在範圍內", () => {
    expect(checkVoltage("110", dest("tw")).level).toBe("ok");
    expect(checkVoltage("110", dest("us")).level).toBe("ok");
  });
  it("110V 電器去 220V 的韓國、220V 電器來日本：都不行", () => {
    expect(checkVoltage("110", dest("kr")).level).toBe("no");
    expect(checkVoltage("220", dest("jp-east")).level).toBe("no");
  });
  it("100V 日本電器去美國 120V：高 20%，不行", () => {
    expect(checkVoltage("100", dest("us")).level).toBe("no");
  });
  it("頻率：只標 60Hz 的電器，東日本（50Hz）提醒、西日本沒事", () => {
    expect(checkFrequency("60", dest("jp-east")).level).toBe("warn");
    expect(checkFrequency("60", dest("jp-west")).level).toBe("ok");
    expect(checkFrequency("both", dest("jp-east")).level).toBe("ok");
  });
  it("插頭：台灣兩扁（A）在日本直接插、韓國要轉接；三孔（B）到日本要三轉二", () => {
    expect(checkPlug("A", dest("jp-west")).level).toBe("ok");
    expect(checkPlug("A", dest("kr")).level).toBe("no");
    expect(checkPlug("B", dest("jp-west")).level).toBe("warn");
    expect(checkPlug("C", dest("kr")).level).toBe("ok");
    expect(checkPlug("G", dest("uk")).level).toBe("ok");
    expect(checkPlug("A", dest("uk")).level).toBe("no");
  });
  it("worst 取最嚴重的", () => {
    expect(worst({ level: "ok", text: "" }, { level: "warn", text: "" })).toBe("warn");
    expect(worst({ level: "warn", text: "" }, { level: "no", text: "" }, { level: "ok", text: "" })).toBe("no");
    expect(worst()).toBe("ok");
  });
  it("每個地方都有電壓、頻率、插座資料", () => {
    for (const d of DESTINATIONS) {
      expect(d.volts, d.id).toBeGreaterThan(0);
      expect(d.hz.length, d.id).toBeGreaterThan(0);
      expect(d.sockets.length, d.id).toBeGreaterThan(0);
    }
    expect(new Set(DESTINATIONS.map((d) => d.id)).size).toBe(DESTINATIONS.length);
  });
});

describe("yen-card", () => {
  it("最優惠＝現金賣出最低、略過沒有現金的銀行", () => {
    expect(
      bestCashSell([
        { name: "A", cashSell: 0.2135 },
        { name: "B", cashSell: null },
        { name: "C", cashSell: 0.2122 },
      ]),
    ).toEqual({ name: "C", rate: 0.2122 });
    expect(bestCashSell([{ name: "B", cashSell: null }])).toBeNull();
    expect(bestCashSell([])).toBeNull();
  });
  it("換算：1000 日圓 ≈ 212 元；1 萬元 ≈ 47,125 日圓（無條件捨去）", () => {
    expect(yenToTwd(1000, 0.2122)).toBe(212);
    expect(twdToYen(10000, 0.2122)).toBe(47125);
  });
});
