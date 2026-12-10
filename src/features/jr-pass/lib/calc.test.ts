import { describe, expect, it } from "vitest";
import { compare, decodePicks, encodePicks, jrpFor, passPrice, PRESETS, verdict, type Picks } from "@/features/jr-pass/lib/calc";
import { JRP, NOZOMI_TICKET, REGIONAL_PASSES } from "@/features/jr-pass/lib/passes";
import { SEGMENTS } from "@/features/jr-pass/lib/segments";

// 數字都是手算過的：單買票價來自 japan-intercity.ts（2026-12-08 官方檢索），券價來自 passes.ts（2026-12-09 官網）
const run = (picks: Picks, days = 7, nozomi = false) => compare(SEGMENTS, picks, { days, nozomi });
const preset = (id: string) => PRESETS.find((p) => p.id === id)!;

describe("資料", () => {
  it("每個區段都有票價、id 不重複；票價跟 japan-intercity 一致", () => {
    expect(new Set(SEGMENTS.map((s) => s.id)).size).toBe(SEGMENTS.length);
    const fare = Object.fromEntries(SEGMENTS.map((s) => [s.id, s.yen]));
    expect(fare["tokyo-shin-osaka"]).toBe(14720);
    expect(fare["osaka-nara"]).toBe(840); // JR 大和路快速，不是近鐵 680
    expect(fare["kyoto-nara"]).toBe(720);
    expect(fare["tokyo-hakata"]).toBe(23810);
  });
  it("地區券涵蓋的區段都存在、のぞみ利用券只設在有のぞみ／みずほ的區段", () => {
    const ids = new Set(SEGMENTS.map((s) => s.id));
    for (const p of REGIONAL_PASSES) for (const c of p.covers) expect(ids.has(c)).toBe(true);
    for (const id of Object.keys(NOZOMI_TICKET)) expect(ids.has(id as never)).toBe(true);
  });
  it("全國 JR Pass：2023 漲價前 29,650 → 現在官網 50,000；海外代理店 53,000", () => {
    expect(JRP.before2023[0].yen).toBe(29650);
    expect(JRP.ordinary[0].yen).toBe(50000);
    expect(JRP.agencyOrdinary[0].yen).toBe(53000);
  });
  it("常見行程裡的區段都存在", () => {
    const ids = new Set<string>(SEGMENTS.map((s) => s.id));
    for (const p of PRESETS) for (const id of Object.keys(p.picks)) expect(ids.has(id)).toBe(true);
  });
});

describe("全國 JR Pass 天數", () => {
  it("取第一個 ≥ 行程天數的", () => {
    expect(jrpFor(1).days).toBe(7);
    expect(jrpFor(7).days).toBe(7);
    expect(jrpFor(8)).toEqual({ days: 14, yen: 80000 });
    expect(jrpFor(21).days).toBe(21);
    expect(jrpFor(99).days).toBe(21);
  });
});

describe("比較", () => {
  it("福岡→廣島→大阪→京都→東京（7 天）：單買 35,330 最便宜，JR Pass 貴 14,670", () => {
    const c = run(preset("west").picks);
    expect(c.single.yen).toBe(9630 + 10950 + 580 + 14170);
    expect(c.jrp.yen).toBe(50000);
    // 山陽山陰券 23,000＋東京→京都單買 14,170
    expect(c.regional?.yen).toBe(37170);
    expect(c.regional?.passes.map((p) => p.id)).toEqual(["sanyo-sanin"]);
    expect(c.best).toBe("single");
    expect(verdict(c)).toBe("你的行程單買便宜 14,670 日圓，不建議買全國 JR Pass。地區券也沒有比較省（山陽山陰券合計多 1,840 日圓）。");
  });

  it("のぞみ・みずほ利用券：每坐一次加一張", () => {
    const c = run(preset("west").picks, 7, true);
    // 博多～廣島 3,400＋新大阪～廣島 4,170＋東京～京都 4,960（大阪→京都是新快速，不用）
    expect(c.jrp.nozomiTickets).toBe(3);
    expect(c.jrp.yen).toBe(50000 + 3400 + 4170 + 4960);
    const twice = run({ "tokyo-shin-osaka": 2 }, 7, true);
    expect(twice.jrp.yen).toBe(50000 + 4960 * 2);
  });

  it("東京⇄博多來回：單買 47,620 還是比 7 日 JR Pass 便宜", () => {
    const c = run({ "tokyo-hakata": 2 });
    expect(c.single.yen).toBe(47620);
    expect(c.regional).toBeNull();
    expect(c.best).toBe("single");
    expect(verdict(c)).toBe("你的行程單買便宜 2,380 日圓，不建議買全國 JR Pass。");
  });

  it("博多出發玩長崎、熊本、由布院（5 天）：北九州券 5 日 17,000 最划算", () => {
    const c = run(preset("kyushu").picks, 5);
    expect(c.single.yen).toBe((6490 + 5840 + 6130) * 2);
    expect(c.regional?.yen).toBe(17000);
    expect(c.best).toBe("regional");
    expect(verdict(c)).toBe("買北九州券（5 日）最划算：比單買省 19,920 日圓，比全國 JR Pass 省 33,000 日圓。");
  });

  it("北海道 7 天：北海道券 7 日 28,000（比札幌富良野券＋函館單買 30,540 便宜）", () => {
    const c = run(preset("hokkaido").picks, 7);
    expect(c.single.yen).toBe((800 + 5440 + 9770) * 2);
    expect(c.regional?.passes.map((p) => `${p.id}:${p.days}`)).toEqual(["hokkaido:7"]);
    expect(c.regional?.yen).toBe(28000);
  });

  it("單張地區券照行程天數挑天數；兩張以上每張用最短天數", () => {
    expect(run({ "hakata-kagoshima": 2 }, 6).regional?.passes[0]).toMatchObject({ id: "kyushu-all", days: 7, yen: 26000 });
    expect(run({ "hakata-kagoshima": 2 }, 3).regional?.passes[0]).toMatchObject({ days: 3, yen: 22000 });
    const two = run({ "hakata-kagoshima": 2, "sapporo-hakodate": 2 }, 10);
    expect(two.regional?.passes.map((p) => `${p.id}:${p.days}`).sort()).toEqual(["hokkaido:5", "kyushu-all:3"]);
  });

  it("買很多段時全國 JR Pass 才划算", () => {
    const c = run({ "tokyo-hakata": 2, "tokyo-kanazawa": 2 }, 7);
    expect(c.single.yen).toBe(23810 * 2 + 14600 * 2);
    expect(c.best).toBe("jrp");
    expect(verdict(c)).toBe("買全國 JR Pass（7 日）比單買省 26,820 日圓。");
  });

  it("東京一路到鹿兒島（7 天）：單買 47,280、山陽山陰券組合 49,120；全程のぞみ・みずほ的 JR Pass 67,680", () => {
    const c = run(preset("long").picks);
    expect(c.single.yen).toBe(47280);
    expect(c.regional?.yen).toBe(49120);
    expect(c.best).toBe("single");
    expect(run(preset("long").picks, 7, true).jrp.yen).toBe(67680);
  });

  it("東京⇄大阪來回＋京都奈良：單買 32,040、關西廣域券組合 41,440", () => {
    const c = run(preset("golden").picks);
    expect(c.single.yen).toBe(32040);
    expect(c.regional?.yen).toBe(41440);
  });

  it("JR 東日本券：東京⇄輕井澤來回（3 天）單買 12,260 比東京廣域券 16,000 便宜；來回 3 次以上才輪到廣域券", () => {
    // 單買 6,130×2 = 12,260；東京廣域券 3 日 16,000（只涵蓋輕井澤）；全國 JR Pass 7 日 50,000
    const c = run({ "tokyo-karuizawa": 2 }, 3);
    expect(c.single.yen).toBe(12260);
    expect(c.regional?.yen).toBe(16000);
    expect(c.regional?.passes.map((p) => `${p.id}:${p.days}`)).toEqual(["east-wide:3"]);
    expect(c.best).toBe("single");
    expect(verdict(c)).toBe("你的行程單買便宜 37,740 日圓，不建議買全國 JR Pass。地區券也沒有比較省（東京廣域券合計多 3,740 日圓）。");
    // 6,130×3 = 18,390 > 16,000：廣域券省 2,390
    const three = run({ "tokyo-karuizawa": 3 }, 3);
    expect(three.single.yen).toBe(18390);
    expect(three.regional?.yen).toBe(16000);
    expect(three.best).toBe("regional");
    expect(verdict(three)).toBe("買東京廣域券（3 日）最划算：比單買省 2,390 日圓，比全國 JR Pass 省 34,000 日圓。");
  });

  it("JR 東日本券：東京→仙台來回單買 23,260，東日本券 5 日 35,000 沒有比較省；仙台來回＋輕井澤來回（5 天）才回本", () => {
    // 11,630×2 = 23,260；東日本券 5 日 35,000（涵蓋仙台）；東京廣域券不涵蓋仙台；東日本・南北海道券 6 日 40,000
    const s = run({ "tokyo-sendai": 2 }, 5);
    expect(s.single.yen).toBe(23260);
    expect(s.regional?.yen).toBe(35000);
    expect(s.regional?.passes.map((p) => p.id)).toEqual(["east-pass"]);
    expect(s.best).toBe("single");
    // 仙台來回 23,260＋輕井澤來回 12,260 = 35,520；東日本券 5 日 35,000 一張全包（省 520）；東京廣域券 16,000＋仙台單買 23,260 = 39,260 比較貴
    const both = run({ "tokyo-sendai": 2, "tokyo-karuizawa": 2 }, 5);
    expect(both.single.yen).toBe(35520);
    expect(both.regional?.yen).toBe(35000);
    expect(both.regional?.passes.map((p) => `${p.id}:${p.days}`)).toEqual(["east-pass:5"]);
    expect(both.best).toBe("regional");
    // 行程超過 5 天：東日本券改用 10 日券 50,000
    expect(passPrice(REGIONAL_PASSES.find((p) => p.id === "east-pass")!, 8)).toEqual({ days: 10, yen: 50000 });
  });

  it("沒涵蓋的區段不算：東京→金澤、札幌→旭川、東京→大阪都不在 JR 東日本券範圍", () => {
    for (const id of ["tokyo-kanazawa", "sapporo-asahikawa", "tokyo-shin-osaka"] as const) {
      for (const p of REGIONAL_PASSES.filter((x) => x.id.startsWith("east-"))) expect(p.covers).not.toContain(id);
    }
    // 東京→金澤：JR 東日本三張券都不涵蓋，所以沒有地區券方案
    expect(run({ "tokyo-kanazawa": 2 }, 5).regional).toBeNull();
    // 東日本・南北海道券涵蓋函館、小樽，但 40,000 遠比單買貴；札幌→旭川不算
    const h = run({ "sapporo-otaru": 2, "sapporo-hakodate": 2 }, 6);
    expect(h.regional?.passes.map((p) => `${p.id}:${p.days}`)).toEqual(["hokkaido:7"]);
    expect(REGIONAL_PASSES.find((p) => p.id === "east-hokkaido")?.prices).toEqual([{ days: 6, yen: 40000 }]);
  });

  it("8 天的行程要用 14 日券", () => {
    const c = run(preset("west").picks, 8);
    expect(c.jrp).toMatchObject({ days: 14, yen: 80000 });
  });

  it("沒選區段", () => {
    const c = run({});
    expect(c.rides).toBe(0);
    expect(verdict(c)).toBe("先選要搭的區段，這裡會算出哪一種買法最便宜。");
  });
});

describe("網址參數", () => {
  const valid = SEGMENTS.map((s) => s.id);
  it("編碼解碼來回一致", () => {
    const p: Picks = { "hakata-hiroshima": 1, "osaka-kyoto": 2 };
    expect(encodePicks(p)).toBe("hakata-hiroshima,osaka-kyoto.2");
    expect(decodePicks(encodePicks(p), valid)).toEqual(p);
  });
  it("不認得的 id、怪數字丟掉；次數上限 9", () => {
    expect(decodePicks("nope,osaka-kyoto.x,osaka-kobe.0,tokyo-kyoto.50", valid)).toEqual({ "tokyo-kyoto": 9 });
    expect(decodePicks(null, valid)).toEqual({});
  });
});
