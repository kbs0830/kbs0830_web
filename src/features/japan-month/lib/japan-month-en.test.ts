import { describe, expect, it } from "vitest";
import { monthSummary } from "@/features/japan-month/lib/japan-month";
import { monthPathEn, monthSummaryEn, MONTHS } from "@/features/japan-month/lib/japan-month-en";

// English "Japan in <month>" pages (2026-12-09): no Han characters anywhere a visitor can see, same numbers as the Chinese pages.
const han = /\p{Script=Han}/u;

/** Every string inside an object, with its path */
function strings(v: unknown, path = ""): [string, string][] {
  if (typeof v === "string") return [[path, v]];
  if (Array.isArray(v)) return v.flatMap((x, i) => strings(x, `${path}[${i}]`));
  if (v && typeof v === "object") return Object.entries(v).flatMap(([k, x]) => strings(x, path ? `${path}.${k}` : k));
  return [];
}

describe("japan-month-en", () => {
  it("12 months, no Han characters in any visible string", () => {
    for (const m of MONTHS) {
      const s = monthSummaryEn(m)!;
      for (const [p, t] of strings(s)) expect(han.test(t), `${m} ${p}: ${t}`).toBe(false);
    }
  });

  it("numbers come from the Chinese monthSummary()", () => {
    for (const m of MONTHS) {
      const zh = monthSummary(m)!;
      const en = monthSummaryEn(m)!;
      expect(en.cities.map((c) => [c.id, c.low, c.high, c.rainyDays])).toEqual(zh.cities.map((c) => [c.id, c.low, c.high, c.rainyDays]));
      expect(en.holidays.map((h) => h.date)).toEqual(zh.holidays.map((h) => h.date));
      expect(en.longWeekends.map((l) => l.start)).toEqual(zh.longWeekends.map((l) => l.start));
      expect(en.features.length).toBe(zh.features.length);
      expect(en.features.map((f) => f.kind)).toEqual(zh.features.map((f) => f.kind));
      // every city appears in exactly one outfit group
      expect(en.wear.flatMap((g) => g.cities).toSorted()).toEqual(en.cities.map((c) => c.name).toSorted());
    }
  });

  it("titles target the search wording and links stay in English", () => {
    expect(monthSummaryEn(12)!.title).toBe("Japan Weather in December: Temperatures & What to Wear");
    expect(monthPathEn(3)).toBe("/en/tools/japan-month/3");
    for (const m of MONTHS) {
      const s = monthSummaryEn(m)!;
      for (const c of s.cities) expect(c.href).toMatch(new RegExp(`^/en/tools/[a-z]+-weather/${m}$`));
      for (const f of s.features) if (f.href) expect(f.href).toMatch(/^\/en\//);
    }
  });

  it("first-screen answers", () => {
    expect(monthSummaryEn(1)!.headline).toMatch(/^For snow, head to Sapporo \(Snow Festival from Feb 4\)\..*Many restaurants and smaller shops close Jan 1–3\.$/);
    expect(monthSummaryEn(12)!.headline).toContain("Many restaurants and smaller shops close from Dec 29.");
    expect(monthSummaryEn(5)!.headline).toContain("Golden Week (Apr 29 to May 5)");
    expect(monthSummaryEn(4)!.headline).toContain("Cherry blossoms peak in");
    expect(monthSummaryEn(5)!.longWeekends.some((l) => l.nickname === "Golden Week")).toBe(true);
    expect(monthSummaryEn(0)).toBeNull();
  });
});
