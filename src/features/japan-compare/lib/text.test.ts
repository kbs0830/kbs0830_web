import { describe, expect, it, vi } from "vitest";
import { zhOnlyChar } from "@/shared/i18n/zh-only-chars";
import { buildCompareCities } from "@/features/japan-compare/lib/data";
import { COMPARE_TEXT, bankName, kindLabel, ratingText, twLongName } from "@/features/japan-compare/lib/text";
import { TW_LONG } from "@/features/jp-holidays/lib/tw-jp-holidays";
import { fmtRange } from "@/features/japan-compare/lib/compare";

vi.mock("server-only", () => ({}));

// 春節／228 城市比較器的英文、日文版（2026-12-15）：英文版看得到的字不能有漢字（e2e/i18n.spec.ts 也會掃整頁）、日文版不能混進繁體中文獨有的字、中文版的字照舊

const HAN = /\p{Script=Han}/u;

/** 把字串表裡每個字串、每個函式（用範例參數呼叫）的結果攤平 */
function leaves(x: unknown, out: string[] = []): string[] {
  if (typeof x === "string") out.push(x);
  else if (typeof x === "function") {
    const f = x as (...a: unknown[]) => unknown;
    for (const args of [["sample", "sample", "sample", 3, "sample"], [2, "7", 7, 7, null], ["high", "3.4", 12]]) {
      try {
        leaves(f(...args), out);
      } catch {
        // 範例參數不適用這個函式（例如月份拿到字串）：換下一組
      }
    }
  } else if (x && typeof x === "object") for (const v of Object.values(x)) leaves(v, out);
  return out;
}

describe("英文版字串", () => {
  it("沒有漢字", () => {
    for (const s of leaves(COMPARE_TEXT.en)) expect(s, s).not.toMatch(HAN);
  });
  it("連休名稱、評等、台灣連假、銀行名沒有漢字", () => {
    for (const k of ["yearend", "gw", "obon", "silver", "long"] as const) expect(kindLabel("en", k)).not.toMatch(HAN);
    for (const r of ["go", "ok", "avoid"] as const) expect(JSON.stringify(ratingText("en", r))).not.toMatch(HAN);
    for (const t of TW_LONG[2027]) expect(twLongName("en", t.name)).not.toMatch(HAN);
    for (const b of ["台灣銀行", "玉山銀行", "兆豐銀行", "永豐銀行", "華南銀行"]) expect(bankName("en", b)).not.toMatch(HAN);
  });
  it("城市名、每月特色、穿著建議都是英文（沒有漢字）", () => {
    for (const c of buildCompareCities("en")) {
      expect(c.name, c.id).not.toMatch(HAN);
      for (const m of c.months) {
        for (const h of m.highlights) expect(h, `${c.id} ${h}`).not.toMatch(HAN);
        expect(m.outfit, c.id).toBeDefined();
        expect(JSON.stringify(m.outfit)).not.toMatch(HAN);
      }
    }
  });
});

describe("日文版字串", () => {
  it("沒有繁體中文獨有的字", () => {
    for (const s of leaves(COMPARE_TEXT.ja)) expect(zhOnlyChar(s), s).toBeNull();
  });
  it("連休名稱、評等、台灣連假、城市名、特色、穿著建議也沒有", () => {
    for (const k of ["yearend", "gw", "obon", "silver", "long"] as const) expect(zhOnlyChar(kindLabel("ja", k))).toBeNull();
    for (const r of ["go", "ok", "avoid"] as const) expect(zhOnlyChar(JSON.stringify(ratingText("ja", r)))).toBeNull();
    for (const t of TW_LONG[2027]) expect(zhOnlyChar(twLongName("ja", t.name)), t.name[2]).toBeNull();
    for (const c of buildCompareCities("ja")) {
      expect(zhOnlyChar(c.name), c.id).toBeNull();
      for (const m of c.months) {
        for (const h of m.highlights) expect(zhOnlyChar(h), `${c.id} ${h}`).toBeNull();
        expect(zhOnlyChar(JSON.stringify(m.outfit)), c.id).toBeNull();
      }
    }
  });
});

describe("中文版沒有變", () => {
  const t = COMPARE_TEXT["zh-Hant"];
  it("摘要、控制項、區塊標題照舊", () => {
    expect(t.summaryLine("2/4～2/10", 7, 2)).toBe("2/4～2/10（7 天）・以 2 月常年值比較");
    expect(t.headline("福岡、札幌", "福岡", "札幌")).toBe("福岡、札幌：福岡最暖、札幌最冷。");
    expect(t.headline("福岡、札幌", null, null)).toBe("福岡、札幌：這幾個城市的氣溫差不多。");
    expect(t.tempRange("3.4", "10.2")).toBe("低 3.4° ～ 高 10.2°C");
    expect(t.rainText("8", "2")).toBe("約 8 天，其中雪日數約 2 天");
    expect(t.rankTitle(13)).toBe("13 個城市排名");
    expect(t.pickCities(2, 3, 3)).toBe("比較哪幾個城市（選 2～3 個，已選 3 個）");
    expect(t.card.rate("68,000", "台灣銀行", "2026-12-15 10:00")).toBe("¥10,000 ≈ NT$68,000（台灣銀行 現金賣出・2026-12-15 10:00）");
    expect(fmtRange("2027-02-04", 7)).toBe("2/4～2/10");
  });
  it("城市名＝zh、沒有帶 outfit（畫面照舊用 outfitFor）", () => {
    const c = buildCompareCities()[0];
    expect(c.name).toBe(c.zh);
    expect(c.months[0].outfit).toBeUndefined();
  });
});
