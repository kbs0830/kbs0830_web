import { describe, expect, it } from "vitest";
import { AIRLINE_LINKS, CATS, ITEMS, SRC, byId, norm, search, verdict, type Answer } from "./rules";

const a = (cabin: Answer["cabin"], hold: Answer["hold"], entry: Answer["entry"], v?: Answer["v"]): Answer => ({ cabin, hold, entry, zh: "", src: [], v });

describe("luggage-rules 三個關卡推結論", () => {
  it("入境不行、或手提託運都不行＝不能帶", () => {
    expect(verdict(a("na", "na", "no"))).toBe("no");
    expect(verdict(a("no", "no", "na"))).toBe("no");
    expect(verdict(a("ok", "no", "no"))).toBe("no"); // 電子菸回台灣：能上飛機但入境禁止
  });
  it("要申報檢疫優先於手提託運；查不到的關卡＝官方沒寫明", () => {
    expect(verdict(a("na", "na", "declare"))).toBe("declare");
    expect(verdict(a("unknown", "ok", "na"))).toBe("unclear");
    expect(verdict(a("na", "na", "unknown"))).toBe("unclear");
  });
  it("手提不行＝只能託運；託運不行＝只能手提；手提有條件＝大的放託運；其餘都可以", () => {
    expect(verdict(a("no", "ok", "na"))).toBe("check");
    expect(verdict(a("limit", "no", "na"))).toBe("carry");
    expect(verdict(a("limit", "ok", "na"))).toBe("limit");
    expect(verdict(a("ok", "ok", "limit"))).toBe("both");
    expect(verdict(a("na", "na", "ok"))).toBe("both");
  });
  it("寫了 v 就用 v（藥品申報後可手提）", () => {
    expect(verdict(a("limit", "ok", "limit", "both"))).toBe("both");
  });
});

describe("luggage-rules 官方規定（2026-12-09 讀過的原文）", () => {
  const v = (id: string, dir: "go" | "back") => verdict(byId(id)![dir]);
  it("剪刀：台灣出發只能託運（塑膠圓頭除外）、日本出發 6 cm 以下圓頭可以手提", () => {
    expect(v("scissors", "go")).toBe("check");
    expect(v("scissors", "back")).toBe("limit");
    expect(byId("scissors")!.back.zh).toContain("6 cm");
  });
  it("打火機：兩邊都是隨身 1 個、不能託運", () => {
    expect(v("lighter", "go")).toBe("carry");
    expect(v("lighter", "back")).toBe("carry");
  });
  it("肉製品兩邊都不能帶；日本罰則 300 萬日圓、台灣 1 萬～100 萬（不寫網路說的「首次 20 萬」）", () => {
    expect(v("meat", "go")).toBe("no");
    expect(v("meat", "back")).toBe("no");
    expect(byId("meat")!.go.zh).toContain("300 萬日圓");
    expect(byId("meat")!.back.zh).toContain("1 萬到 100 萬");
    expect(ITEMS.some((it) => /20 萬/.test(it.go.zh + it.back.zh))).toBe(false);
  });
  it("鳳梨進日本要申報檢疫（芒果不行），回台灣新鮮水果都不行", () => {
    expect(v("pineapple", "go")).toBe("declare");
    expect(v("fruit", "go")).toBe("no");
    expect(v("pineapple", "back")).toBe("no");
  });
  it("電子菸回台灣不行；行動電源只能手提", () => {
    expect(v("ecig", "back")).toBe("no");
    expect(v("powerbank", "go")).toBe("carry");
    expect(v("powerbank", "back")).toBe("carry");
  });
});

describe("luggage-rules 資料完整", () => {
  it("每個物品兩個方向都有理由與至少一個出處，出處都存在、都是 https", () => {
    for (const it of ITEMS)
      for (const d of ["go", "back"] as const) {
        expect(it[d].zh.length, `${it.id}.${d}`).toBeGreaterThan(10);
        expect(it[d].src.length, `${it.id}.${d}`).toBeGreaterThan(0);
        for (const s of it[d].src) expect(SRC[s].url, `${it.id}.${d}.${s}`).toMatch(/^https:\/\//);
      }
    for (const l of AIRLINE_LINKS) expect(l.url).toMatch(/^https:\/\//);
  });
  it("id 不重複、每個分類至少一項", () => {
    expect(new Set(ITEMS.map((i) => i.id)).size).toBe(ITEMS.length);
    for (const c of CATS) expect(ITEMS.some((i) => i.cat === c.id), c.id).toBe(true);
  });
  it("查不到的關卡一定要在理由裡說（沒寫明／查不到／問航空公司）", () => {
    for (const it of ITEMS)
      for (const d of ["go", "back"] as const) {
        const x = it[d];
        if ([x.cabin, x.hold, x.entry].includes("unknown")) expect(x.zh, `${it.id}.${d}`).toMatch(/沒寫|查不到|沒點名|沒查到|問航空公司/);
      }
  });
});

describe("luggage-rules 搜尋", () => {
  it("名稱、別名、全形與空白都找得到", () => {
    expect(search("剪刀")[0].id).toBe("scissors");
    expect(search("芒果")[0].id).toBe("fruit");
    expect(search("ＺＩＰＰＯ")[0].id).toBe("lighter");
    expect(search(" 鳳梨酥 ")[0].id).toBe("pineapplecake");
    expect(search("鳳梨").map((i) => i.id)).toContain("pineapple");
    expect(search("牛肉乾")[0].id).toBe("meat");
  });
  it("空字串回全部、找不到回空陣列", () => {
    expect(search("")).toHaveLength(ITEMS.length);
    expect(search("潛水艇")).toHaveLength(0);
    expect(norm("Ａ Ｂ")).toBe("ab");
  });
});
