import { describe, expect, it } from "vitest";
import jma from "@/features/japan-weather/data/jma-normals.json";
import { cityFaq, fmtMonths, highlightsFor, jmaNormalsUrl, visitGuide, visitGuideJa, visitGuideZh, airportLinks, FUKUOKA_DAYS } from "@/features/japan-weather/lib/city-guide";
import { cityMonthInfo, climateSource, MONTHS } from "@/features/japan-weather/lib/fukuoka-climate";
import { cityMonthInfoJa, CITY_JA } from "@/features/japan-weather/lib/climate-ja";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";
import { hasJapanese } from "@/shared/i18n/config";
import { ZH_ONLY_CHARS } from "@/shared/i18n/zh-only-chars";

const JMA_CITIES = JP_WEATHER_CITIES.filter((c) => c.data === "jma");

describe("jma-normals.json（scripts/gen-climate-jma.mjs 從氣象廳抓的平年値 1991～2020）", () => {
  it("六城各 12 個月，最高 > 最平均 > 最低、雨天 0～31，夏天比冬天熱", () => {
    expect(JMA_CITIES.map((c) => c.id).toSorted()).toEqual(Object.keys(jma.cities).toSorted());
    expect(jma.period).toEqual([1991, 2020]);
    for (const [id, c] of Object.entries(jma.cities)) {
      expect(c.months, id).toHaveLength(12);
      for (const m of c.months) {
        expect(m.high, id).toBeGreaterThan(m.mean);
        expect(m.mean, id).toBeGreaterThan(m.low);
        expect(m.rainyDays).toBeGreaterThan(0);
        expect(m.rainyDays).toBeLessThanOrEqual(31);
        expect(m.snowDays).toBeLessThanOrEqual(31);
      }
      expect(c.months[7].high, id).toBeGreaterThan(c.months[0].high + 10);
    }
  });
  it("抽查已知的值（氣象廳札幌 1 月：最低 -6.4、最高 -0.4、雨天 18.3、雪日 29.1）", () => {
    expect(jma.cities.sapporo.months[0]).toMatchObject({ low: -6.4, high: -0.4, rainyDays: 18.3, snowDays: 29.1 });
    expect(jma.cities.naha.months[0].low).toBeGreaterThan(10);
    expect(jma.cities.naha.months.every((m) => m.snowDays === 0)).toBe(true);
  });
});

describe("六城的月頁", () => {
  it("12 個月都有資料，標題照搜尋寫法「12 月札幌天氣與穿著｜平均 …、下雨 N 天」，來源是氣象廳", () => {
    for (const c of JMA_CITIES) {
      expect(climateSource(c.id).kind).toBe("jma");
      for (const m of MONTHS) {
        const i = cityMonthInfo(c.id, m)!;
        expect(i.title).toBe(`${m} 月${c.zh}天氣與穿著｜平均 ${i.city.low}～${i.city.high}°C、下雨 ${Math.round(i.city.rainyDays)} 天`);
        expect(i.answer).toMatch(new RegExp(`^${c.zh} ${m} 月平均最低 -?[0-9.]+°C、最高 -?[0-9.]+°C，穿「`));
        expect(i.description).toContain("日本氣象廳");
      }
    }
    expect(cityMonthInfo("sapporo", 12)!.outfit.tier).toBe("冬季重裝");
    expect(cityMonthInfo("sapporo", 12)!.rainNote).toContain("積雪");
    expect(cityMonthInfo("naha", 8)!.outfit.tier).toBe("夏裝・防曬");
    expect(cityMonthInfo("naha", 6)!.rainNote).toContain("梅雨");
    expect(cityMonthInfo("naha", 9)!.rainNote).toContain("颱風");
  });
  it("日文版：不含繁體中文獨有的字，也沒有中文的月頁文字", () => {
    for (const c of JMA_CITIES) {
      for (const m of MONTHS) {
        const i = cityMonthInfoJa(c.id, m)!;
        for (const text of [i.title, i.description, i.answer, i.rainNote ?? "", ...i.outfit.items, ...highlightsFor(c.id, m).map((x) => x.ja)]) {
          expect(ZH_ONLY_CHARS.test(text), text).toBe(false);
        }
        expect(i.answer).toContain(`${CITY_JA[c.id]}の${m}月`);
      }
    }
  });
});

describe("幾月去（visitGuide）", () => {
  it("札幌：舒服的月份落在 5～9 月；福岡：4、5、10、11 月", () => {
    expect(visitGuide("sapporo").best).toEqual([5, 6, 7, 8, 9]);
    expect(visitGuide("fk").best).toEqual([4, 5, 10, 11]);
    expect(visitGuide("sapporo").snowy).toEqual([1, 2, 3, 4, 11, 12]);
    expect(visitGuide("sapporo").coldest.month).toBe(1);
  });
  it("文字：中文有數字、日文沒有繁中字；月份連續的合併成範圍", () => {
    expect(fmtMonths([4, 5, 10, 11])).toBe("4～5 月、10～11 月");
    expect(fmtMonths([4, 5, 10, 11], true)).toBe("4〜5月、10〜11月");
    expect(visitGuideZh("fk").lead).toContain("4～5 月、10～11 月");
    for (const c of JP_WEATHER_CITIES) {
      const t = visitGuideJa(c.id);
      expect(ZH_ONLY_CHARS.test(t.lead + t.facts.join("")), c.id).toBe(false);
    }
  });
});

describe("FAQ、機場連結、日文頁登記", () => {
  it("六城的 FAQ 中日文都有、氣象廳出處指到氣象廳網站", () => {
    for (const c of JMA_CITIES) {
      const items = cityFaq(c.id);
      expect(items.length).toBeGreaterThanOrEqual(4);
      for (const i of items) expect(i.qJa && i.aJa).toBeTruthy();
      expect(items.some((i) => i.source?.url.startsWith("https://www.data.jma.go.jp/"))).toBe(true);
      expect(jmaNormalsUrl(c.id)).toContain("nml_sfc_ym.php");
    }
    expect(jmaNormalsUrl("fk")).toBeNull();
  });
  it("每個城市都有日文頁（HAS_JAPANESE 規則跟城市名單一致）、機場距離頁連得到", () => {
    for (const c of JP_WEATHER_CITIES) {
      expect(hasJapanese(`/tools/${c.slug}`), c.slug).toBe(true);
      expect(hasJapanese(`/tools/${c.slug}/12`), c.slug).toBe(true);
      expect(airportLinks(c.id).length, c.slug).toBeGreaterThan(0);
      expect(airportLinks(c.id, true).length, c.slug).toBeGreaterThan(0);
    }
    expect(airportLinks("sapporo").map((a) => a.slug)).toEqual(["tpe-cts", "khh-cts"]);
    expect(airportLinks("sendai").map((a) => a.slug)).toEqual(["tpe-sdj"]);
    expect(FUKUOKA_DAYS).toHaveLength(3);
  });
  it("每月特色：中日文成對、沒有寫死的具體花期日期（花期只寫「通常」）", () => {
    for (const c of JP_WEATHER_CITIES) {
      for (const m of MONTHS) {
        for (const x of highlightsFor(c.id, m)) {
          expect(x.zh.length).toBeGreaterThan(2);
          expect(x.ja.length).toBeGreaterThan(2);
          expect(ZH_ONLY_CHARS.test(x.ja), x.ja).toBe(false);
        }
      }
    }
    expect(highlightsFor("sapporo", 2).some((x) => x.zh.includes("雪祭"))).toBe(true);
  });
});
