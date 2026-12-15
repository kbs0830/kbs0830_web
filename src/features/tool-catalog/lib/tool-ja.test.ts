import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { hasJapanese } from "@/shared/i18n/config";
import { zhOnlyChar } from "@/shared/i18n/zh-only-chars";
import { TOOL_JA, TOOL_JA_GROUPS, bankJa, moreToolsJa } from "@/shared/registry/tool-ja";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";
import { CITY_JA, CLOTHING_JA, OUTFIT_JA, WEATHER_JA, cityMonthInfoJa, clothingAdviceJa } from "@/features/japan-weather/lib/climate-ja";
import { cityMonthInfo, outfitFor, MONTHS } from "@/features/japan-weather/lib/fukuoka-climate";
import { clothingAdvice } from "@/features/japan-weather/lib/weather";
import { STATUS_EN } from "@/features/airports/lib/board-en";
import { STATUS_JA, TW_AIRPORT_JA } from "@/features/airports/lib/board-ja";
import { DESTINATIONS, VOLT_LABELS, checkFrequency, checkPlug, checkVoltage, destShort } from "@/features/plug-check/lib/plug-check";
import { allRouteSlugs, routeInfo } from "@/features/airport-distance/lib/popular-routes";
import { toolFaq } from "@/features/tool-catalog/lib/tool-faq";
import { AIRPORT_JA, routeJa } from "@/features/airport-distance/lib/popular-routes-ja";
import { holidayNameJa, holidaysOfYear, longWeekends } from "@/features/jp-holidays/lib/jp-holidays";
import { WEATHER_CITY_IDS } from "@/shared/registry/weather-cities";

// 日文版第一階段（2026-12-02）：日文頁的資料表跟中文版對得上、日文字串裡沒有「繁體中文獨有的字」（日文可以有漢字，所以不套英文版「不能有漢字」的規則）
const expectJa = (text: string, label: string) => expect(zhOnlyChar(text), `${label}: ${text}`).toBeNull();

describe("日文工具清單", () => {
  it("每個日文工具頁都有日文常見問答（沒有 qJa／aJa 就不會顯示）、問答沒有繁中獨有字", () => {
    for (const t of TOOL_JA) {
      const items = toolFaq(t.href, "ja");
      expect(items.length, t.href).toBeGreaterThanOrEqual(3);
      for (const it of items) {
        expectJa(it.q, t.href);
        expectJa(it.a, t.href);
      }
    }
  });

  it("日本發航線的日文問答：6 題（2026-12-12 加「往復の所要時間」、2026-12-14 加「いちばん早い便・遅い便」）、數字跟距離一致、沒有繁中字", () => {
    const r = routeInfo("fuk-tpe")!;
    const ja = routeJa(r);
    expect(ja.faq).toHaveLength(6);
    expect(ja.faq[1].q).toContain("いちばん早い便");
    for (const it of ja.faq) {
      expectJa(it.q, "fuk-tpe");
      expectJa(it.a, "fuk-tpe");
    }
    expect(ja.faq[0].a).toContain(ja.time);
  });

  it("每個工具都在 HAS_JAPANESE 裡、對得到 TOOL_PAGES、有頁面檔案", () => {
    for (const t of TOOL_JA) {
      expect(hasJapanese(t.href), t.href).toBe(true);
      expect(ALL_TOOL_PAGES.some((p) => p.href === t.href), t.href).toBe(true);
      expect(existsSync(path.join(import.meta.dirname, `../../../app/ja${t.href}/page.tsx`)), t.href).toBe(true);
      expectJa(t.name, t.href);
      expectJa(t.desc, t.href);
      expect(TOOL_JA_GROUPS.some((g) => g.id === t.group)).toBe(true);
      // 2026-12-03 包 B：日文一覧的分組跟中文、英文同一套（TOOL_PAGES 的 group）
      expect(ALL_TOOL_PAGES.find((p) => p.href === t.href)?.group, t.href).toBe(t.group);
    }
  });

  it("「ほかのツール」同組、不含自己、最多 4 個", () => {
    const more = moreToolsJa("/tools/jpy");
    expect(more.length).toBeGreaterThan(0);
    expect(more.length).toBeLessThanOrEqual(4);
    expect(more.some((t) => t.href === "/tools/jpy")).toBe(false);
    expect(moreToolsJa("/tools/vram")).toEqual([]);
  });

  it("銀行名都有日文、「只有即期」換成日文", () => {
    for (const zh of ["台灣銀行", "玉山銀行", "兆豐銀行", "永豐銀行", "華南銀行（只有即期）"]) {
      const b = bankJa(zh);
      expectJa(b.name, zh);
      if (b.note) expectJa(b.note, zh);
    }
    expect(bankJa("華南銀行（只有即期）")).toEqual({ name: "華南銀行", note: "即期のみ" });
  });
});

describe("天氣・穿搭的日文", () => {
  it("穿著建議每一句、每個區間、天氣字都有日文", () => {
    for (const t of [-5, 0, 5, 10, 15, 20, 25, 30, 38]) {
      expect(CLOTHING_JA[clothingAdvice(t)], `${t}°C`).toBeTruthy();
      expectJa(clothingAdviceJa(t), `${t}°C`);
    }
    for (const label of ["晴", "多雲", "陰", "霧", "雨", "雪", "雷雨", "–"]) expect(WEATHER_JA[label], label).toBeTruthy();
    // outfitFor 的每個區間（用能打到五個區間的高低溫）
    for (const [high, low] of [[5, -2], [14, 6], [19, 10], [24, 15], [31, 24]] as const) {
      const zh = outfitFor(high, low);
      const ja = OUTFIT_JA[zh.tier];
      expect(ja, zh.tier).toBeTruthy();
      expect(ja.items.length).toBe(zh.items.length); // 條數跟中文一樣
      for (const text of [ja.tier, ja.summary, ...ja.items]) expectJa(text, zh.tier);
    }
  });

  it("三個城市 × 12 個月：數字跟中文版相同、日文沒有中文獨有的字", () => {
    for (const id of WEATHER_CITY_IDS) {
      for (const m of MONTHS) {
        const zh = cityMonthInfo(id, m)!;
        const ja = cityMonthInfoJa(id, m)!;
        expect(ja.city).toEqual(zh.city);
        expect(ja.kaohsiung).toEqual(zh.kaohsiung);
        expect(ja.answer).toContain(`${zh.city.low}°C`);
        expect(ja.answer).toContain(`${zh.city.high}°C`);
        // 雨的提醒：中文有就日文有、中文沒有日文也沒有
        expect(Boolean(ja.rainNote), `${id} ${m}`).toBe(Boolean(zh.rainNote));
        for (const text of [ja.title, ja.description, ja.answer, ja.rainNote ?? ""]) expectJa(text, `${id} ${m}`);
        expect(ja.title).toContain(CITY_JA[id]);
      }
    }
    expect(cityMonthInfoJa("fk", 13)).toBeNull();
  });
});

describe("航班看板的日文", () => {
  it("狀態表跟英文版的 key 一致，機場名都有日文", () => {
    expect(Object.keys(STATUS_JA).sort()).toEqual(Object.keys(STATUS_EN).sort());
    for (const v of Object.values(STATUS_JA)) expectJa(v, "status");
    for (const code of ["TPE", "KHH", "RMQ", "TSA", "TNN"]) expectJa(TW_AIRPORT_JA[code], code);
  });
});

describe("電器相容檢查的日文", () => {
  it("每個地點、電壓選項、判斷句都有日文", () => {
    for (const d of DESTINATIONS) {
      expect(d.labelJa, d.id).toBeTruthy();
      expectJa(d.labelJa, d.id);
      expectJa(destShort(d, "ja"), d.id);
      for (const v of VOLT_LABELS) {
        expectJa(checkVoltage(v.id, d, "ja").text, `${d.id}/${v.id}`);
        expectJa(v.labelJa, v.id);
      }
      for (const p of ["A", "B", "C", "G"] as const) expectJa(checkPlug(p, d, "ja").text, `${d.id}/${p}`);
      for (const hz of ["both", "50", "60"] as const) expectJa(checkFrequency(hz, d, "ja").text, `${d.id}/${hz}`);
    }
    // 句子在日文版也是同一個判斷（level 跟中文版一樣）
    const tw = DESTINATIONS.find((d) => d.id === "tw")!;
    expect(checkVoltage("100", tw, "ja").level).toBe(checkVoltage("100", tw).level);
    expect(checkVoltage("100", tw, "ja").text).toContain("21%"); // 110/100 → 出力 約 121%
  });
});

describe("日本發航線頁的日文", () => {
  it("機場名都有日文；50 條日本發路線（2026-12-02 加 10 個地方機場、2026-12-15 再加 5 個）的文案沒有中文獨有的字、數字跟中文版一致", () => {
    for (const code of ["TPE", "TSA", "KHH", "RMQ", "TNN", "FUK", "NRT", "HND", "KIX", "NGO", "CTS", "OKA"]) expectJa(AIRPORT_JA[code].label + AIRPORT_JA[code].name, code);
    const inbound = allRouteSlugs().map((s) => routeInfo(s)!).filter((r) => r.inbound);
    expect(inbound.length).toBe(50);
    for (const r of inbound) {
      expect(hasJapanese(`/tools/airport-distance/${r.slug}`), r.slug).toBe(true);
      const ja = routeJa(r);
      for (const text of [ja.title, ja.description, ja.answer, ja.zone, ja.time, ...ja.flights.map((f) => f.airline ?? "")]) expectJa(text, r.slug);
      expect(ja.flights.length).toBe(r.flights.length);
      expect(ja.answer).toContain("km");
    }
    // 去程（台灣發）沒有日文版
    expect(allRouteSlugs().filter((s) => !routeInfo(s)!.inbound).every((s) => !hasJapanese(`/tools/airport-distance/${s}`))).toBe(true);
  });
});

describe("祝日", () => {
  it("連休的名稱換成日文、祝日名本來就是日文", () => {
    expect(holidayNameJa("年末年始（官廳休息）")).toBe("年末年始（官公庁は休み）");
    for (const y of [2026, 2027]) {
      for (const h of holidaysOfYear(y)) expectJa(holidayNameJa(h.name), h.name);
      for (const l of longWeekends(y)) for (const n of l.names) expectJa(holidayNameJa(n), n);
    }
  });
});

// 2026-12-02 合併時抓到：機場距離加了日本地方機場、日文版沒有日文名稱 → /ja 航線頁 build 時 undefined.label。新機場一定要補 AIRPORT_JA
describe("機場距離：每個機場都有日文名稱", () => {
  it("ORIGINS／DESTINATIONS 都在 AIRPORT_JA", async () => {
    const { ORIGINS, DESTINATIONS } = await import("@/features/airport-distance/lib/popular-routes");
    const { AIRPORT_JA } = await import("@/features/airport-distance/lib/popular-routes-ja");
    const missing = [...ORIGINS, ...DESTINATIONS].map((a) => a.code).filter((c) => !AIRPORT_JA[c]);
    expect(missing).toEqual([]);
  });
});
