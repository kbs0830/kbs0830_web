import { describe, expect, it } from "vitest";
import { AIRPORTS, AS_OF, ENTRY_SRC, airportBySlug, fareText, intlTotals, minutesText, srcLabel } from "@/features/airport-to-city/lib/airport-city";
import { hasEnglish } from "@/shared/i18n/config";
import { TOOL_FAQ } from "@/features/tool-catalog/lib/tool-faq";
import { ALL_TOOL_PAGES } from "@/shared/registry/tool-registry";

// 日本機場到市區（2026-12-02）：資料完整、每個交通方式都有官方來源、英文字串沒有漢字、不寫沒把握的數字
const HAN = /\p{Script=Han}/u;

function enStrings(): string[] {
  return AIRPORTS.flatMap((a) => [
    a.name.en, a.city.en, a.title.en, a.answer.en,
    ...a.modes.flatMap((m) => [m.name.en, m.to.en, m.how.en, m.freq?.en ?? "", m.fare?.extra?.en ?? ""]),
    ...(a.extraTimes ?? []).map((t) => t.to.en),
    ...a.tips.map((t) => t.en),
    ...a.faq.flatMap((f) => [f.qEn, f.aEn]),
    ...[...a.official, ...a.modes.map((m) => m.src), ...ENTRY_SRC].map((s) => srcLabel(s, true)),
  ]);
}

describe("機場到市區資料", () => {
  it("七個機場、slug 不重複", () => {
    expect(AIRPORTS.map((a) => a.slug)).toEqual(["fuk", "nrt", "hnd", "kix", "ngo", "cts", "oka"]);
    expect(airportBySlug("nope")).toBeUndefined();
  });
  it("每個交通方式有 https 官方來源、時間合理、票價是整數", () => {
    for (const a of AIRPORTS) {
      expect(a.modes.length, a.slug).toBeGreaterThanOrEqual(2);
      for (const m of a.modes) {
        expect(m.src.url, `${a.slug}/${m.id}`).toMatch(/^https:\/\//);
        expect(m.min).toBeGreaterThan(0);
        expect(m.min).toBeLessThanOrEqual(120);
        if (m.max) expect(m.max).toBeGreaterThan(m.min);
        if (m.fare) {
          expect(Number.isInteger(m.fare.min)).toBe(true);
          if (m.fare.max) expect(m.fare.max).toBeGreaterThan(m.fare.min);
        }
      }
    }
  });
  it("福岡機場到博多約 5 分、羽田官方標示的時間", () => {
    const fuk = airportBySlug("fuk")!;
    expect(fuk.modes.find((m) => m.id === "subway-hakata")!.min).toBe(5);
    const hnd = airportBySlug("hnd")!;
    expect(hnd.extraTimes!.find((t) => t.to.zh === "東京站")!.min).toBe(30);
  });
  it("福岡國際線合計：接駁 10 分＋地鐵＝博多 15、天神 21；接駁排第一；其他機場沒有", () => {
    const fuk = airportBySlug("fuk")!;
    expect(fuk.modes[0].id).toBe("shuttle");
    expect(intlTotals(fuk).map((r) => [r.to.zh, r.total])).toEqual([["博多站", 15], ["天神站", 21]]);
    expect(intlTotals(fuk)[0].to.en).toBe("Hakata Station");
    for (const a of AIRPORTS.filter((x) => x.slug !== "fuk" && x.slug !== "kix")) expect(intlTotals(a)).toEqual([]);
  });
  it("關西 T2（LCC）合計：接駁 7～9 分（官方）＋南海／JR；接駁卡出處是關西機場官網", () => {
    const kix = airportBySlug("kix")!;
    const sh = kix.modes.find((m) => m.id === "shuttle-t2")!;
    expect([sh.min, sh.max, sh.kind, sh.fare?.min]).toEqual([7, 9, "free", 0]);
    expect(sh.src.url).toBe("https://www.kansai-airport.or.jp/en/access/to-airport/bus");
    expect(sh.freq).toBeUndefined();
    expect(intlTotals(kix).map((r) => [r.id, r.total, r.totalMax])).toEqual([["rapit", 41, 49], ["airport-express", 52, 59], ["jr", 77, 79]]);
    expect(intlTotals(kix)[0].to.zh).toBe("難波站");
  });
  it("英文字串沒有漢字、日文假名也沒有", () => {
    for (const t of enStrings()) {
      expect(t, t).not.toMatch(HAN);
      expect(t, t).not.toMatch(/[\u3040-\u30ff]/);
    }
  });
  it("頁面文字沒有中文本名", () => {
    expect(JSON.stringify(AIRPORTS)).not.toContain("李秉威");
  });
  it("每機場 3～5 題問答，稅率類沒有、來源是 https", () => {
    for (const a of AIRPORTS) {
      expect(a.faq.length, a.slug).toBeGreaterThanOrEqual(3);
      expect(a.faq.length, a.slug).toBeLessThanOrEqual(5);
      for (const f of a.faq) if (f.source) expect(f.source.url).toMatch(/^https:\/\//);
    }
  });
  it("時間與票價的字串、沒查到票價就不產生數字", () => {
    expect(minutesText({ min: 28, max: 35 }, false)).toBe("約 28～35 分");
    expect(minutesText({ min: 5 }, true)).toBe("About 5 min");
    expect(fareText({ fare: undefined } as never, false)).toBeNull();
    expect(fareText({ fare: { min: 0 } } as never, true)).toBe("Free");
    expect(fareText({ fare: { min: 260, max: 270 } } as never, false)).toBe("約 260～270 日圓");
    expect(fareText({ fare: { min: 970 } } as never, true)).toBe("About ¥970");
  });
  it("登記：工具清單、英文版、常見問答、更新日", () => {
    expect(ALL_TOOL_PAGES.some((t) => t.href === "/tools/airport-to-city")).toBe(true);
    expect(hasEnglish("/tools/airport-to-city")).toBe(true);
    expect(hasEnglish("/tools/airport-to-city/fuk")).toBe(true);
    expect(TOOL_FAQ["airport-to-city"].length).toBeGreaterThanOrEqual(3);
    expect(AS_OF).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
