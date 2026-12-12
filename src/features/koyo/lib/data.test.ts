import { describe, expect, it } from "vitest";
import raw from "@/features/koyo/data/data.json";
import { AUTUMN_STATIONS, FETCHED, FORECAST_LINKS, POPULAR, REGIONS, SOURCES, STATIONS, sakuraStations, stationById, weatherHref, type MD } from "@/features/koyo/lib/data";
import { citiesAtBest } from "@/features/koyo/lib/best";
import { AUTUMN, bloomEstimate, dayOf, fromDay, headline, spanOf, statusOf, verdictOf } from "@/features/koyo/lib/status";
import { REGION_ORDER, SAKURA_NORMALS } from "@/features/sakura/lib/sakura";

const validMD = ([m, d]: MD) => {
  const t = new Date(Date.UTC(2027, m - 1, d));
  return t.getUTCMonth() === m - 1 && t.getUTCDate() === d;
};
const S = (id: string) => stationById(id)!;

describe("氣象廳平年日資料檔", () => {
  it("來源都是氣象廳官方頁，有查證日（YYYY-MM-DD）、平年基準 1991-2020", () => {
    expect(FETCHED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(raw.basis).toBe("1991-2020");
    expect(Object.keys(SOURCES).toSorted()).toEqual(["bloom", "full", "ichoFall", "ichoYellow", "kaedeFall", "kaedeRed"]);
    for (const s of Object.values(SOURCES)) expect(s.url).toMatch(/^https:\/\/www\.data\.jma\.go\.jp\/sakura\/data\/[a-z_0-9]+\.html$/);
  });

  it("58 個觀測站、每站至少有一個官方數字、站名與網址 id 不重複", () => {
    expect(STATIONS).toHaveLength(58);
    expect(new Set(STATIONS.map((s) => s.name)).size).toBe(58);
    expect(new Set(STATIONS.map((s) => s.id)).size).toBe(58);
    for (const s of STATIONS) expect(!!(s.sakura || s.ichou || s.kaede), s.name).toBe(true);
  });

  it("每個站都有中文名、地區在清單內（不是漏登記而退回日文）", () => {
    const regions = REGIONS.map((r) => r.ja);
    for (const s of STATIONS) {
      expect(regions, s.name).toContain(s.region);
      expect(s.id, s.name).toMatch(/^[a-z]+$/);
      expect(s.zh, s.name).not.toBe("");
    }
    expect(POPULAR.every((id) => stationById(id))).toBe(true);
  });

  it("每個日期都是真的日期（月-日格式）", () => {
    const all: [string, MD][] = [];
    for (const s of STATIONS) {
      if (s.sakura) all.push([`${s.name} 開花`, s.sakura.bloom], [`${s.name} 滿開`, s.sakura.full]);
      for (const k of ["ichou", "kaede"] as const) {
        const v = s[k];
        if (v?.color) all.push([`${s.name} ${k} 變色`, v.color]);
        if (v?.fall) all.push([`${s.name} ${k} 落葉`, v.fall]);
      }
    }
    expect(all.length).toBeGreaterThan(250);
    for (const [label, d] of all) expect(validMD(d), label).toBe(true);
  });

  it("順序合理：開花 < 滿開（2～25 天；石垣島寒緋櫻 23 天）、變色 < 落葉（3～30 天）", () => {
    for (const s of STATIONS) {
      if (s.sakura) {
        const gap = dayOf(s.sakura.full) - dayOf(s.sakura.bloom);
        expect(gap, s.name).toBeGreaterThanOrEqual(2);
        expect(gap, s.name).toBeLessThanOrEqual(25);
      }
      for (const k of ["ichou", "kaede"] as const) {
        const v = s[k];
        if (v?.color && v.fall) {
          const gap = dayOf(v.fall) - dayOf(v.color);
          expect(gap, `${s.name} ${k}`).toBeGreaterThanOrEqual(3);
          expect(gap, `${s.name} ${k}`).toBeLessThanOrEqual(30);
        }
      }
    }
  });

  it("每個有紅葉／黃葉的站，json 裡記著用哪幾年反推（兩年算出同一天才寫入，腳本不一致就中止）", () => {
    for (const s of raw.stations) {
      for (const k of ["ichoYellow", "ichoFall", "kaedeRed", "kaedeFall"] as const) {
        const v = (s as Record<string, { years?: number[] }>)[k];
        if (v) expect(v.years?.length, `${s.name} ${k}`).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("跟 /tools/sakura 的 13 城櫻花平年日一致（同一份氣象廳頁，兩邊不能各說各話）", () => {
    const idToName: Record<string, string> = { naha: "那覇", fk: "福岡", tokyo: "東京", nagoya: "名古屋", hiroshima: "広島", kyoto: "京都", osaka: "大阪", sendai: "仙台", kumamoto: "熊本", kagoshima: "鹿児島", hakodate: "函館", kanazawa: "金沢", sapporo: "札幌" };
    for (const n of SAKURA_NORMALS) {
      const s = STATIONS.find((x) => x.name === idToName[n.id])!;
      expect(s.sakura?.bloom, n.id).toEqual(n.bloom);
      expect(s.sakura?.full, n.id).toEqual(n.full);
    }
  });

  it("對照氣象廳頁面手算：楓葉紅葉日 東京 11/28、大阪 12/1、京都 12/5；銀杏 東京 11/23；櫻花 東京 3/24 開花", () => {
    // 頁面「觀測日 − 平年差」：東京 2025 年 11/23（−5）、2026 年 11/30（+2）都是 11/28；大阪 12/4（+3）＝12/1；京都 12/10（+5）＝12/5
    expect(S("tokyo").kaede?.color).toEqual([11, 28]);
    expect(S("osaka").kaede?.color).toEqual([12, 1]);
    expect(S("kyoto").kaede?.color).toEqual([12, 5]);
    expect(S("tokyo").ichou?.color).toEqual([11, 23]);
    expect(S("tokyo").sakura).toMatchObject({ bloom: [3, 24], full: [3, 31] });
  });

  it("北海道部分地點觀測的是代替品種，要標出來；沒資料的不補（稚內沒有楓葉、銀杏）", () => {
    expect(S("sapporo").kaede?.alt).toBe("やまもみじ");
    expect(S("tokyo").kaede?.alt).toBeUndefined();
    expect(S("wakkanai").kaede).toBeUndefined();
    expect(S("wakkanai").ichou).toBeUndefined();
    expect(S("naha").kaede).toBeUndefined();
  });

  it("預測連結：只放 https 的官方／權威機構頁", () => {
    expect(FORECAST_LINKS.length).toBeGreaterThanOrEqual(4);
    for (const l of FORECAST_LINKS) expect(l.url).toMatch(/^https:\/\/(tenki\.jp|weathernews\.jp)\//);
  });

  it("13 個有天氣頁的城市連得到天氣頁，其餘沒有", () => {
    expect(weatherHref(S("tokyo"))).toBe("/tools/tokyo-weather");
    expect(weatherHref(S("naha"))).toBe("/tools/okinawa-weather");
    expect(weatherHref(S("nara"))).toBeNull();
    expect(STATIONS.filter((s) => weatherHref(s))).toHaveLength(13);
  });
});

describe("你去的那天：狀態判斷", () => {
  const day = (m: number, d: number) => dayOf([m, d]);

  it("東京櫻花：平年 3/24 開花、3/31 滿開", () => {
    const tokyo = S("tokyo");
    expect(statusOf(tokyo, "sakura", day(3, 1))).toMatchObject({ phase: "before", diff: -30 });
    const budding = statusOf(tokyo, "sakura", day(3, 26))!;
    expect(budding.phase).toBe("budding");
    expect(budding.tenths).toBeGreaterThanOrEqual(1);
    expect(budding.tenths).toBeLessThanOrEqual(8);
    expect(statusOf(tokyo, "sakura", day(3, 31))).toMatchObject({ phase: "best", diff: 0, text: "剛好是平年的滿開日，約 8 分～滿開（估計）" });
    expect(statusOf(tokyo, "sakura", day(4, 2))).toMatchObject({ phase: "best", diff: 2, text: "滿開後 2 天，約 8 分～滿開（估計），還在最好看的時候，約 3 天後開始落花" });
    expect(statusOf(tokyo, "sakura", day(4, 8))?.phase).toBe("falling");
    expect(statusOf(tokyo, "sakura", day(4, 20))?.phase).toBe("past");
  });

  it("分開數隨日期遞增、開花當天 1 分、滿開前一天不超過 8", () => {
    const t = S("tokyo");
    const seq = [24, 25, 26, 27, 28, 29, 30].map((d) => statusOf(t, "sakura", day(3, d))!.tenths!);
    expect(seq[0]).toBe(1);
    expect(seq.toSorted((a, b) => a - b)).toEqual(seq);
    expect(Math.max(...seq)).toBeLessThanOrEqual(8);
  });

  it("「約幾分開」：開花當天 1 分、滿開前遞增、滿開到後 4 天寫約 8 分～滿開、落花期與開花前不寫（都標估計）", () => {
    const [b, f] = [day(3, 24), day(3, 31)];
    expect(bloomEstimate(day(3, 23), b, f)).toBeNull();
    expect(bloomEstimate(b, b, f)).toBe("約 1 分開（估計）");
    expect(bloomEstimate(day(3, 28), b, f)).toBe("約 5 分開（估計）");
    expect(bloomEstimate(f, b, f)).toBe("約 8 分～滿開（估計）");
    expect(bloomEstimate(day(4, 4), b, f)).toBe("約 8 分～滿開（估計）");
    expect(bloomEstimate(day(4, 5), b, f)).toBeNull();
    // 訪客實測：滿開後 1 天要直接給幾分開，不能只寫「滿開後 1 天」
    expect(statusOf(S("tokyo"), "sakura", day(4, 1))!.text).toContain("約 8 分～滿開（估計）");
    expect(statusOf(S("tokyo"), "sakura", day(4, 1))!.text).toContain("約 4 天後開始落花");
  });

  it("日期檢查下拉的地區順序跟 REGIONS 一致，13 城每一站的地區都在裡面", () => {
    expect(REGION_ORDER).toEqual(REGIONS.map((r) => r.zh));
    for (const s of sakuraStations()) expect(REGION_ORDER, s.name).toContain(s.regionZh);
  });

  it("東京楓葉：平年 11/28 紅葉、12/13 落葉", () => {
    const tokyo = S("tokyo");
    expect(statusOf(tokyo, "kaede", day(11, 20))).toMatchObject({ phase: "color-before", diff: -8 });
    expect(statusOf(tokyo, "kaede", day(11, 28))?.phase).toBe("color-best");
    expect(statusOf(tokyo, "kaede", day(12, 5))?.phase).toBe("color-leaving");
    expect(statusOf(tokyo, "kaede", day(12, 12))?.phase).toBe("color-last");
    expect(statusOf(tokyo, "kaede", day(12, 20))?.phase).toBe("color-past");
  });

  it("結論只列日期附近的現象：4 月初東京只有櫻花，11 月底東京是銀杏＋楓葉", () => {
    expect(verdictOf(S("tokyo"), day(4, 2)).items.map((i) => i.kind)).toEqual(["sakura"]);
    const nov = verdictOf(S("tokyo"), day(11, 28)).items.map((i) => i.kind);
    expect(nov.toSorted()).toEqual(["ichou", "kaede"]);
  });

  it("夏天不在任何季：回傳最近的下一個現象與幾天後", () => {
    const v = verdictOf(S("tokyo"), day(7, 20));
    expect(v.items).toEqual([]);
    expect(v.next?.kind).toBe("ichou");
    expect(headline(S("tokyo"), v)).toContain("不在東京的紅葉季");
  });

  it("跨年：12/31 看沖繩 1/16 開花的寒緋櫻，算成『還沒開花、16 天』", () => {
    expect(statusOf(S("naha"), "sakura", day(12, 31))).toMatchObject({ phase: "before", gap: 16 });
  });

  it("沒有資料的現象回 null、spanOf 也是（那霸沒有楓葉）", () => {
    expect(statusOf(S("naha"), "kaede", day(11, 28))).toBeNull();
    expect(spanOf(S("naha"), "ichou")).toBeNull();
  });

  it("結論句：城市＋現象＋狀態", () => {
    const v = verdictOf(S("tokyo"), day(4, 2));
    expect(headline(S("tokyo"), v)).toBe("你去的時候：東京的櫻花，滿開後 2 天，約 8 分～滿開（估計），還在最好看的時候，約 3 天後開始落花");
  });

  it("秋天結論楓葉先講（2026-12-12 訪客實測）：京都 11/25 銀杏離期間比較近，結論仍是「楓葉：還沒紅…；銀杏：…」", () => {
    const v = verdictOf(S("kyoto"), day(11, 25), AUTUMN);
    expect(v.items.map((i) => i.kind)).toEqual(["kaede", "ichou"]); // 銀杏的 gap 比較小，但楓葉排前面
    const h = headline(S("kyoto"), v);
    expect(h).toMatch(/^你去的時候：京都的楓葉：離平年的紅葉日還有 \d+ 天，楓葉大多還沒變色；銀杏：/);
    expect(h.indexOf("楓葉：")).toBeLessThan(h.indexOf("銀杏："));
  });

  it("秋天結論：楓葉比銀杏近（京都 12/5）時一樣楓葉先、銀杏接後面", () => {
    const h = headline(S("kyoto"), verdictOf(S("kyoto"), day(12, 5), AUTUMN));
    expect(h).toMatch(/^你去的時候：京都的楓葉：.*；銀杏：/);
  });

  it("秋天結論：日期附近只有銀杏、楓葉還很遠時，仍寫出楓葉的狀態（不讓人以為只有銀杏）", () => {
    const kyoto = S("kyoto");
    const far = { ...kyoto, kaede: { ...kyoto.kaede!, color: [2, 20] as MD, fall: [3, 5] as MD } };
    const v = verdictOf(far, day(11, 25), AUTUMN);
    expect(v.items.map((i) => i.kind)).toEqual(["ichou"]);
    expect(headline(far, v)).toMatch(/^你去的時候：京都的楓葉：.*；銀杏：/);
  });

  it("櫻花結論的寫法不變（只有秋天改成楓葉先）", () => {
    expect(headline(S("kyoto"), verdictOf(S("kyoto"), day(4, 5), ["sakura"]))).toMatch(/^你去的時候：京都的櫻花，/);
  });

  it("同一天哪些城市剛好：4/5 有京都、大阪，沒有札幌；日期要在區間內才算", () => {
    const g = citiesAtBest(day(4, 5));
    const sakura = g.find((x) => x.kind === "sakura")!;
    const names = sakura.stations.map((s) => s.id);
    expect(names).toContain("kyoto");
    expect(names).toContain("osaka");
    expect(names).not.toContain("sapporo");
    for (const s of sakura.stations) {
      const sp = spanOf(s, "sakura")!;
      expect(day(4, 5)).toBeGreaterThanOrEqual(sp.best[0]);
      expect(day(4, 5)).toBeLessThanOrEqual(sp.best[1]);
    }
    expect(sakura.stations).toHaveLength(34);
    // 由最靠近區間正中央的排起：第一個的偏移不比最後一個大
    const off = (s: (typeof sakura.stations)[number]) => {
      const sp = spanOf(s, "sakura")!;
      return Math.abs(day(4, 5) - (sp.best[0] + sp.best[1]) / 2);
    };
    expect(off(sakura.stations[0]!)).toBeLessThanOrEqual(off(sakura.stations.at(-1)!));
    expect(citiesAtBest(day(7, 20))).toEqual([]);
  });

  it("只看秋天（/tools/koyo）：4 月初東京沒有任何項目、下一個是銀杏；秋天的『剛好』名單沒有櫻花", () => {
    const v = verdictOf(S("tokyo"), day(4, 2), AUTUMN);
    expect(v.items).toEqual([]);
    expect(v.next?.kind).toBe("ichou");
    expect(citiesAtBest(day(11, 28), AUTUMN).every((g) => g.kind !== "sakura")).toBe(true);
    expect(citiesAtBest(day(4, 5), AUTUMN)).toEqual([]);
  });

  it("秋天站清單：只含有楓葉紅葉日或銀杏黃葉日的站（沒有稚內、那霸）", () => {
    const ids = AUTUMN_STATIONS.map((s) => s.id);
    expect(ids).toContain("kyoto");
    expect(ids).not.toContain("wakkanai");
    expect(ids).not.toContain("naha");
    expect(AUTUMN_STATIONS.length).toBeGreaterThanOrEqual(45);
    expect(AUTUMN_STATIONS.every((s) => spanOf(s, "kaede") || spanOf(s, "ichou"))).toBe(true);
  });

  it("/tools/sakura 補的日期檢查：13 城都有櫻花資料、順序照列表（那霸最早、札幌最晚）", () => {
    const list = sakuraStations();
    expect(list).toHaveLength(13);
    expect(list.every((s) => !!s.sakura)).toBe(true);
    expect(list[0]!.id).toBe("naha");
    expect(list.at(-1)!.id).toBe("sapporo");
    const days = list.map((s) => dayOf(s.sakura!.bloom));
    expect(days.toSorted((a, b) => a - b)).toEqual(days);
  });

  it("fromDay 與 dayOf 互逆", () => {
    expect(fromDay(dayOf([11, 28]))).toEqual([11, 28]);
    expect(fromDay(dayOf([1, 1]))).toEqual([1, 1]);
  });
});
