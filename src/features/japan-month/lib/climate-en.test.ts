import { describe, expect, it } from "vitest";
import { toolFaq } from "@/features/tool-catalog/lib/tool-faq";
import { hasEnglish } from "@/shared/i18n/config";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { airportLinks, cityFaq, fmtMonths, stationEn, visitGuideEn } from "@/features/japan-weather/lib/city-guide";
import { CLOTHING_EN, MONTH_EN, OUTFIT_EN, WEATHER_EN } from "@/features/japan-weather/lib/city-guide-en";
import { cityMonthInfoEn, clothingAdviceEn } from "@/features/japan-month/lib/climate-en";
import { CLOTHING_JA, OUTFIT_JA, WEATHER_JA } from "@/features/japan-weather/lib/climate-ja";
import { cityMonthInfo, MONTHS, outfitFor } from "@/features/japan-weather/lib/fukuoka-climate";
import { clockText, daylightText, sunMid, sunNote } from "@/features/japan-weather/lib/sun-text";
import { JP_WEATHER_CITIES, WEATHER_CITY_IDS } from "@/shared/registry/weather-cities";

// 英文版天氣頁（2026-12-02）：英文頁不能有漢字（e2e/i18n.spec.ts 也擋），所以資料層先在這裡擋；標題照英文搜尋寫法。
const CJK = /[぀-ヿ㐀-鿿]/;

describe("英文天氣用語表跟中文、日文版的 key 一一對應", () => {
  it("天氣、穿著句、穿著區間", () => {
    expect(Object.keys(WEATHER_EN).sort()).toEqual(Object.keys(WEATHER_JA).sort());
    expect(Object.keys(CLOTHING_EN).sort()).toEqual(Object.keys(CLOTHING_JA).sort());
    expect(Object.keys(OUTFIT_EN).sort()).toEqual(Object.keys(OUTFIT_JA).sort());
  });
  it("每個氣溫都有英文穿著建議（沒有掉回中文）", () => {
    for (let t = -15; t <= 40; t++) expect(clothingAdviceEn(t), `${t}°C`).not.toMatch(CJK);
  });
});

describe("每月頁（英文）", () => {
  it("13 城 × 12 個月：標題照英文搜尋寫法、全部沒有漢字、數字跟中文版一樣", () => {
    for (const c of JP_WEATHER_CITIES) {
      for (const m of MONTHS) {
        const en = cityMonthInfoEn(c.id, m)!;
        const zh = cityMonthInfo(c.id, m)!;
        expect(en.title).toBe(`${c.en} weather in ${MONTH_EN[m - 1]}: temperature & what to wear`);
        for (const text of [en.title, en.description, en.answer, en.outfit.tier, en.outfit.summary, ...en.outfit.items, en.rainNote ?? ""]) expect(text, `${c.id} ${m}`).not.toMatch(CJK);
        expect(en.city).toEqual(zh.city);
        expect(en.outfit.tier).toBe(OUTFIT_EN[outfitFor(zh.city.high, zh.city.low).tier].tier);
        expect(en.answer).toContain(`${zh.city.low}°C`);
        expect(en.answer).toContain(`${zh.city.high}°C`);
      }
    }
  });
  it("12 月札幌：平均 -4～2°C 左右、有雪的提醒、華氏也寫出來", () => {
    const i = cityMonthInfoEn("sapporo", 12)!;
    expect(i.answer).toMatch(/^Sapporo in December averages a low of -?\d+(\.\d)?°C \(-?\d+°F\) and a high of/);
    expect(i.rainNote).toMatch(/snow days/);
  });
  it("月份不合法回 null", () => {
    expect(cityMonthInfoEn("fk", 0)).toBeNull();
    expect(cityMonthInfoEn("fk", 13)).toBeNull();
  });
});

describe("英文版的問答與選單資料", () => {
  it("13 城的天氣頁都有 ≥ 3 題英文問答，沒有漢字（來源名稱用 labelEn）", () => {
    for (const c of JP_WEATHER_CITIES) {
      const items = toolFaq(`/tools/${c.slug}`, "en");
      expect(items.length, c.slug).toBeGreaterThanOrEqual(3);
      for (const it of items) {
        expect(it.q, c.slug).not.toMatch(CJK);
        expect(it.a, c.slug).not.toMatch(CJK);
        if (it.source) expect(it.source.label, c.slug).not.toMatch(CJK);
      }
    }
    expect(toolFaq("/tools/fukuoka-weather", "en").length).toBeGreaterThanOrEqual(5); // 福岡多「幾月去」「幾天」兩題
  });
  it("氣象廳城市的問答：中日英題數一致", () => {
    for (const c of JP_WEATHER_CITIES.filter((x) => x.data === "jma")) {
      const items = cityFaq(c.id);
      expect(items.every((i) => i.qEn && i.aEn && i.qJa && i.aJa), c.slug).toBe(true);
    }
  });
  it("英文工具資料表跟城市名單一致，且每頁都有英文版（HAS_ENGLISH）", () => {
    for (const c of JP_WEATHER_CITIES) {
      expect(TOOL_EN[`/tools/${c.slug}`], c.slug).toBeDefined();
      expect(TOOL_EN[`/tools/${c.slug}`].name).toContain(c.en);
      expect(hasEnglish(`/tools/${c.slug}`)).toBe(true);
      for (const m of MONTHS) expect(hasEnglish(`/tools/${c.slug}/${m}`)).toBe(true);
    }
    expect(WEATHER_CITY_IDS).toHaveLength(13);
  });
  it("幾月去最好、航線連結、月份區間的英文版", () => {
    for (const c of JP_WEATHER_CITIES) {
      const g = visitGuideEn(c.id);
      expect(`${g.lead}${g.facts.join("")}`, c.slug).not.toMatch(CJK);
      for (const l of airportLinks(c.id, false, true)) expect(`${l.label}${l.time}`, c.slug).not.toMatch(CJK);
    }
    expect(fmtMonths([4, 5, 10, 11], false, true)).toBe("April–May, October–November");
    expect(stationEn("naha")).toBe("Naha");
  });
});

describe("日出日落的文字", () => {
  it("札幌 12 月中旬：下午 4 點天就黑（三種語言都有）、日出約 7 點、日落約 16 點", () => {
    const s = sunMid("sapporo", 12);
    // 國立天文台 2026-12-15 札幌：日出 6:59、日落 16:00
    expect(s.sunrise).toBe("06:59");
    expect(s.sunset).toBe("16:00");
    expect(sunNote("sapporo", 12, "zh-Hant")).toMatch(/下午 4 點多天就開始暗了/);
    expect(sunNote("sapporo", 12, "ja")).toMatch(/午後4時台には暗くなり始める/);
    expect(sunNote("sapporo", 12, "en")).toMatch(/getting dark by 4 pm/);
  });
  it("白天比高雄長／短的說法：札幌夏天長、冬天短", () => {
    expect(sunNote("sapporo", 12, "zh-Hant")).toMatch(/白天比高雄短約 \d 小時/);
    expect(sunNote("sapporo", 6, "zh-Hant")).toMatch(/日出約 0?[34]:\d\d，天亮得很早/);
    expect(sunNote("sapporo", 6, "zh-Hant")).toMatch(/白天比高雄長/);
  });
  it("英文版的日出日落文字沒有漢字，12 小時制", () => {
    for (const c of JP_WEATHER_CITIES) {
      for (const m of MONTHS) {
        const n = sunNote(c.id, m, "en");
        if (n) expect(n, `${c.id} ${m}`).not.toMatch(CJK);
      }
    }
    expect(clockText("16:03", "en")).toBe("4:03 pm");
    expect(clockText("00:05", "en")).toBe("12:05 am");
    expect(clockText("12:00", "en")).toBe("12:00 pm");
    expect(clockText("06:52", "zh-Hant")).toBe("06:52");
    expect(daylightText({ h: 9, m: 0 }, "en")).toBe("9h 0m");
    expect(daylightText({ h: 9, m: 0 }, "zh-Hant")).toBe("9 小時 0 分");
  });
  it("沖繩的夏天：日落很晚、白天比高雄長一點但不會寫出誇張的話", () => {
    expect(sunMid("naha", 6).sunset).toMatch(/^19:/);
  });
});
