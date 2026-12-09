import { describe, expect, it } from "vitest";
import { hasEnglish } from "@/shared/i18n/config";
import { routeInfo } from "@/features/airport-distance/lib/popular-routes";
import { skiOverviewFaq, skiResortFaq } from "@/features/ski-weather/lib/ski-faq";
import { parseSki } from "@/features/ski-weather/lib/ski-weather";
import { SKI_RESORTS, SKI_RESORT_IDS, skiAdvice } from "@/features/ski-weather/lib/ski-resorts";

const CJK = /[぀-ヿ㐀-鿿]/;

describe("滑雪場設定", () => {
  it("id 清單跟資料一致，網址有英文版（i18n 的規則寫死了 4 個雪場）", () => {
    expect(SKI_RESORTS.map((r) => r.id)).toEqual([...SKI_RESORT_IDS]);
    expect(hasEnglish("/tools/ski-weather")).toBe(true);
    for (const id of SKI_RESORT_IDS) expect(hasEnglish(`/tools/ski-weather/${id}`)).toBe(true);
    expect(hasEnglish("/tools/ski-weather/other")).toBe(false);
  });
  it("座標在日本、取樣海拔合理、官網是 https", () => {
    for (const r of SKI_RESORTS) {
      expect(r.lat).toBeGreaterThan(24);
      expect(r.lat).toBeLessThan(46);
      expect(r.lon).toBeGreaterThan(122);
      expect(r.lon).toBeLessThan(146);
      expect(r.elev).toBeGreaterThan(300);
      expect(r.elev).toBeLessThan(2000);
      expect(r.official.url.startsWith("https://")).toBe(true);
    }
  });
  it("航線頁都存在", () => {
    for (const r of SKI_RESORTS) for (const s of r.routes) expect(routeInfo(s), s).not.toBeNull();
  });
  it("英文欄位沒有漢字（英文頁不能有漢字）", () => {
    for (const r of SKI_RESORTS) {
      const en = [r.en, r.place.en, r.point.en, r.season.en, r.feature.en, r.official.label.en, r.transfer.en, skiAdvice(-20, "en"), skiAdvice(0, "en"), skiAdvice(-8, "en"), skiAdvice(5, "en")];
      for (const t of en) expect(CJK.test(t), t).toBe(false);
      for (const i of skiResortFaq(r)) {
        expect(CJK.test(i.qEn ?? ""), i.qEn).toBe(false);
        expect(CJK.test(i.aEn ?? ""), i.aEn).toBe(false);
      }
    }
    for (const i of skiOverviewFaq()) {
      expect(CJK.test(i.qEn ?? "")).toBe(false);
      expect(CJK.test(i.aEn ?? "")).toBe(false);
    }
  });
  it("藏王有樹冰問答", () => {
    expect(skiResortFaq(SKI_RESORTS.find((r) => r.id === "zao")!).some((i) => i.q.includes("樹冰"))).toBe(true);
  });
});

describe("parseSki", () => {
  const raw = {
    current: { temperature_2m: -3.4, apparent_temperature: -8.2, weather_code: 73 },
    daily: { time: ["2026-12-02", "2026-12-03", "2026-12-04"], temperature_2m_max: [-2.3, 1.2, -4.9], temperature_2m_min: [-9, -8.8, -12.4], snowfall_sum: [2.38, 7.63, 3.15], rain_sum: [0, 0.4, 0], weather_code: [71, 73, 3] },
  };
  it("四捨五入並判斷天氣", () => {
    const w = parseSki(raw)!;
    expect(w.now).toMatchObject({ temp: -3, feels: -8, label: "雪" });
    expect(w.days.map((d) => d.snow)).toEqual([2, 8, 3]);
  });
  it("缺資料回 null", () => {
    expect(parseSki({})).toBeNull();
    expect(parseSki({ ...raw, daily: { ...raw.daily, time: ["2026-12-02"] } })).toBeNull();
  });
});
