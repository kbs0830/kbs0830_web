import { describe, expect, it } from "vitest";
import { hasEnglish } from "@/shared/i18n/config";
import { MAX_STEPS, NEXT_STEPS, nextSteps } from "@/shared/registry/next-steps";
import { EN_ONLY_TOOL_PAGES, TOOL_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { TOOL_JA } from "@/shared/registry/tool-ja";

// 只有英文版的頁（EN_ONLY_TOOL_PAGES）也算存在：中文版已併進別頁、英文頁還在
const hrefs = new Set<string>([...TOOL_PAGES, ...EN_ONLY_TOOL_PAGES].map((t) => t.href));
const CJK = /[぀-ヿ㐀-鿿]/;

describe("接著用：手寫的強相關下一步", () => {
  it("來源與目標都是存在的工具頁、不連到自己、同一頁不重複、每頁最多 2 個", () => {
    for (const [from, steps] of Object.entries(NEXT_STEPS)) {
      expect(hrefs.has(from), `${from} 不在 TOOL_PAGES`).toBe(true);
      expect(steps.length).toBeLessThanOrEqual(MAX_STEPS);
      expect(new Set(steps.map((x) => x.href)).size).toBe(steps.length);
      for (const st of steps) {
        expect(hrefs.has(st.href), `${from} → ${st.href} 不在 TOOL_PAGES`).toBe(true);
        expect(st.href, `${from} 連到自己`).not.toBe(from);
      }
    }
  });

  it("英文那句沒有漢字、目標有日文版時日文那句不能是空的字串", () => {
    for (const st of Object.values(NEXT_STEPS).flat()) {
      expect(CJK.test(st.en), `${st.href} en 有漢字`).toBe(false);
      if (st.ja !== undefined) expect(st.ja.length).toBeGreaterThan(0);
    }
  });

  it("每個工具頁、每種語言：連到存在的路由、不連自己、最多 2 個、英文沒有漢字", () => {
    for (const t of TOOL_PAGES) {
      for (const locale of ["zh-Hant", "en", "ja"] as const) {
        if (locale === "en" && !hasEnglish(t.href)) continue;
        if (locale === "ja" && !TOOL_JA.some((j) => j.href === t.href)) continue;
        const steps = nextSteps(t.href, locale);
        expect(steps.length).toBeLessThanOrEqual(MAX_STEPS);
        for (const st of steps) {
          expect(hrefs.has(st.href), `${t.href} → ${st.href}`).toBe(true);
          expect(st.href).not.toBe(t.href);
          if (locale === "en") {
            expect(TOOL_EN[st.href], `${st.href} 沒有英文名`).toBeTruthy();
            expect(CJK.test(st.title + st.why), `${t.href}→${st.href} 英文有漢字`).toBe(false);
          }
        }
      }
    }
  });

  it("不是工具頁（城市天氣、航線子頁）回空陣列", () => {
    expect(nextSteps("/tools/fukuoka-weather")).toEqual([]);
    expect(nextSteps("")).toEqual([]);
  });
});
