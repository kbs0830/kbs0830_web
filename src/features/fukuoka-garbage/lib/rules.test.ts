import { describe, expect, it } from "vitest";
import { BULKY_STEPS, CATEGORIES, NEW_RULES_FROM, RULES_EFFECTIVE_UNTIL, SRC, WARD_DAYS } from "@/features/fukuoka-garbage/data/rules";
import { FUKUOKA_GARBAGE_FAQ } from "@/features/fukuoka-garbage/lib/faq";

const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Taipei" });

describe("福岡垃圾規則的有效期限", () => {
  it("現行規則還沒到期（到期時這個測試會失敗：福岡市 2027-02-01 起新增プラスチック分別，要把頁面改成新制）", () => {
    expect(today() <= RULES_EFFECTIVE_UNTIL, `規則已過 ${RULES_EFFECTIVE_UNTIL}，請對照官方新制更新 data/rules.ts、頁面與 FAQ`).toBe(true);
  });
  it("新制開始日是現行規則結束日的隔天", () => {
    const next = new Date(`${RULES_EFFECTIVE_UNTIL}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    expect(next.toISOString().slice(0, 10)).toBe(NEW_RULES_FROM);
  });
});

describe("資料完整性", () => {
  it("四個分類都有頻率、收集時間、袋子、官方連結", () => {
    expect(CATEGORIES.map((c) => c.id)).toEqual(["burn", "nonburn", "bottle", "bulky"]);
    for (const c of CATEGORIES) {
      expect(c.freq && c.time && c.bag && c.line).toBeTruthy();
      expect(c.src.url).toMatch(/^https:\/\/www\.city\.fukuoka\.lg\.jp\//);
      expect(c.notes.length).toBeGreaterThan(0);
    }
  });
  it("不寫袋子顏色（官網頁面沒寫）", () => {
    const all = JSON.stringify([CATEGORIES, BULKY_STEPS, FUKUOKA_GARBAGE_FAQ]);
    expect(all).not.toMatch(/(黃色|黄色|藍色|青色|綠色|紅色|粉紅|橘色|白色袋|半透明)/);
  });
  it("七個區都有官方持ち出し日連結", () => {
    expect(WARD_DAYS).toHaveLength(7);
    for (const w of WARD_DAYS) expect(w.url).toMatch(/^https:\/\/www\.city\.fukuoka\.lg\.jp\/kankyo\/kateigomi\/life\//);
  });
  it("所有出處都是福岡市官網", () => {
    for (const s of Object.values(SRC)) expect(s.url).toMatch(/^https:\/\/www\.city\.fukuoka\.lg\.jp\//);
  });
});
