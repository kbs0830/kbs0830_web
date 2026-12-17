import { describe, expect, it } from "vitest";
import { toolFaq } from "@/features/tool-catalog/lib/tool-faq";
import { zhOnlyChar } from "@/shared/i18n/zh-only-chars";
import { jmcBloom, bloomToFull, dayOfYear, fmtMD, SAKURA_NORMALS, viewingWindow } from "@/features/sakura/lib/sakura";
import { JP_WEATHER_CITIES } from "@/shared/registry/weather-cities";

describe("櫻花平年值", () => {
  it("13 個城市每個都有一筆、沒有重複；都是有天氣頁的城市（2026-12-15 天氣頁擴到 20 城，新增的 7 城氣象廳生物季節觀測沒有同名測站或還沒補，櫻花頁維持 13 城）", () => {
    const ids = SAKURA_NORMALS.map((n) => n.id);
    expect(new Set(ids).size).toBe(13);
    const weatherIds = new Set(JP_WEATHER_CITIES.map((c) => c.id as string));
    for (const id of ids) expect(weatherIds.has(id), id).toBe(true);
  });
  it("滿開在開花之後 3～20 天（氣象廳平年日）", () => {
    for (const n of SAKURA_NORMALS) {
      const gap = bloomToFull(n);
      expect(gap, n.id).toBeGreaterThanOrEqual(3);
      expect(gap, n.id).toBeLessThanOrEqual(20);
    }
  });
  it("建議區間是滿開前 3 天到後 4 天", () => {
    const tokyo = SAKURA_NORMALS.find((n) => n.id === "tokyo")!;
    expect(viewingWindow(tokyo)).toEqual([[3, 28], [4, 4]]);
    const naha = SAKURA_NORMALS.find((n) => n.id === "naha")!;
    expect(viewingWindow(naha)).toEqual([[2, 1], [2, 8]]);
  });
  it("日期格式", () => {
    expect(fmtMD([3, 22], "zh-Hant")).toBe("3/22");
    expect(fmtMD([3, 22], "en")).toBe("Mar 22");
    expect(fmtMD([3, 22], "ja")).toBe("3月22日");
    expect(dayOfYear([1, 1])).toBe(0);
  });
});

describe("櫻花頁問答", () => {
  it("中英日都有、日文沒有繁中獨有字、英文沒有漢字", () => {
    const zh = toolFaq("/tools/sakura", "zh-Hant");
    const en = toolFaq("/tools/sakura", "en");
    const ja = toolFaq("/tools/sakura", "ja");
    expect(zh.length).toBeGreaterThanOrEqual(5);
    expect(en).toHaveLength(zh.length);
    expect(ja).toHaveLength(zh.length);
    for (const it of ja) expect(zhOnlyChar(it.q + it.a), it.q).toBeNull();
    for (const it of en) expect(/[぀-ヿ㐀-鿿]/.test(it.q + it.a), it.q).toBe(false);
  });
  it("問答裡的數字跟資料一致（JMC 預測、平年滿開）", () => {
    const first = toolFaq("/tools/sakura", "zh-Hant")[0].a;
    expect(first).toContain("福岡 3/22（與平年值相同）");
    expect(first).toContain("東京 3/19");
  });
});

describe("JMC 2027 第 1 回預測", () => {
  it("預測開花日 = 平年值 + 差距天數（JMC 第 1 回 8 城）", () => {
    for (const id of ["fk", "tokyo", "kyoto", "osaka", "nagoya", "kanazawa", "sendai", "sapporo"] as const) {
      const n = SAKURA_NORMALS.find((x) => x.id === id)!;
      const f = jmcBloom(id)!;
      expect(dayOfYear(f.date) - dayOfYear(n.bloom), id).toBe(f.diff);
    }
    expect(jmcBloom("hiroshima")).toBeUndefined();
  });
});
