import { describe, expect, it } from "vitest";
import { CITIES, HUB_FAQ, OPERATOR_SITES, dirTotals, durText, explorerData, hhmm } from "./intercity-bus";

describe("國道客運資料（六都＋桃園機場）", () => {
  it("七個點：台北、新北、桃園、機場、台中、台南、高雄，沒有新竹嘉義", () => {
    expect(CITIES.map((c) => c.code)).toEqual(["TPE", "NWT", "TYN", "APT", "TXG", "TNN", "KHH"]);
  });
  it("台北→台中有班次、時間合理；台北→高雄比較久", () => {
    const a = dirTotals("TPE", "TXG")!;
    expect(a.wd).toBeGreaterThan(50);
    expect(a.min).toBeGreaterThan(90);
    expect(a.max).toBeLessThan(220);
    expect(dirTotals("TPE", "KHH")!.avg).toBeGreaterThan(a.avg);
  });
  it("台北⇄新北不是城市對；機場有班次", () => {
    expect(dirTotals("TPE", "NWT")).toBeNull();
    expect(dirTotals("NWT", "TPE")).toBeNull();
    expect(dirTotals("TPE", "APT")!.routes).toBeGreaterThan(2);
  });
  it("整理後的資料：每列欄位齊全、沒有危險字元、票價是正整數", () => {
    const d = explorerData(false);
    let n = 0;
    for (const p of Object.values(d.pairs)) {
      expect(p.hourWd.length).toBe(24);
      for (const r of p.routes) {
        n++;
        for (const t of [r.op, r.no, r.from, r.to, ...r.via]) expect(t).not.toMatch(/[<>&"'`]/);
        expect(r.first).toBeLessThan(1440);
        expect(r.med).toBeGreaterThan(0);
        if (r.minFare !== null) expect(Number.isInteger(r.minFare) && r.minFare > 0).toBe(true);
      }
    }
    expect(n).toBeGreaterThan(100);
  });
  it("英文資料：業者用英文名稱，沒有英文名稱的標記出來", () => {
    const en = explorerData(true);
    const tx = en.pairs["TPE>TXG"].routes[0];
    expect(tx.opZh).toBe(false);
    expect(tx.op).toMatch(/Bus/);
  });
  it("常見問答中英文都有，數字取自資料；業者網址是 https", () => {
    for (const f of HUB_FAQ) expect(f.q && f.a && f.qEn && f.aEn).toBeTruthy();
    expect(HUB_FAQ[0].a).toContain(String(dirTotals("TPE", "TXG")!.wd));
    for (const u of Object.values(OPERATOR_SITES)) expect(u).toMatch(/^https:\/\//);
  });
  it("時間格式", () => {
    expect(hhmm(65)).toBe("01:05");
    expect(durText(139, false)).toBe("2 小時 19 分");
    expect(durText(139, true)).toBe("2 h 19 min");
  });
});
