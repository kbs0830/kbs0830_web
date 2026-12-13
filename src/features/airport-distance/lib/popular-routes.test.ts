import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { arrivalClock, flightHours, greatCircleKm, hm, roundDist } from "@/features/airport-distance/lib/flight-calc";
import { routeJa } from "@/features/airport-distance/lib/popular-routes-ja";
import { allRouteSlugs, DESTINATIONS, hmShortEn, ORIGINS, routeInfo, routeSlug } from "@/features/airport-distance/lib/popular-routes";

describe("flight-calc", () => {
  it("大圓距離：同一點是 0；已知航線在合理範圍（桃園→福岡約 1,300 公里）", () => {
    const p = { lat: 25.078, lon: 121.233 };
    expect(greatCircleKm(p, p)).toBeCloseTo(0, 5);
    const km = greatCircleKm(p, { lat: 33.586, lon: 130.451 });
    expect(km).toBeGreaterThan(1250);
    expect(km).toBeLessThan(1350);
  });
  it("hm 不會出現 60 分（2.9999 小時 → 3 小時 0 分）", () => {
    expect(hm(2.9999)).toBe("3 小時 0 分");
    expect(hm(2.1667)).toBe("2 小時 10 分");
    expect(hm(0.5)).toBe("0 小時 30 分");
    expect(flightHours(800)).toBeCloseTo(1.5, 5);
  });
});

describe("熱門航線（V3）", () => {
  it("去程＋回程 90 條（5×7 全部＋10 個日本地方機場只有桃園）、網址不重複、都解析得回來", () => {
    const slugs = allRouteSlugs();
    expect(slugs).toHaveLength(ORIGINS.length * 7 * 2 + 10 * 2);
    expect(new Set(slugs).size).toBe(90);
    expect(routeInfo("tpe-sdj")).not.toBeNull();
    expect(routeInfo("sdj-tpe")).not.toBeNull();
    expect(routeInfo("khh-sdj")).toBeNull(); // 地方機場只做桃園
    expect(DESTINATIONS).toHaveLength(17);
    for (const s of slugs) expect(routeInfo(s)?.slug).toBe(s);
  });

  it("座標跟 public/data/airports.json（工具用的那份）一致", () => {
    const rows = JSON.parse(fs.readFileSync("public/data/airports.json", "utf8")).airports as [string, string, string, string, number, number][];
    const byCode = new Map(rows.map((r) => [r[0], r]));
    for (const a of [...ORIGINS, ...DESTINATIONS]) {
      const r = byCode.get(a.code);
      expect(r, `${a.code} 不在 airports.json`).toBeTruthy();
      expect([a.lat, a.lon]).toEqual([r![4], r![5]]);
    }
  });

  it("第一句就是答案：有距離、英里、飛行時間；標題帶搜尋字", () => {
    const r = routeInfo("tpe-fuk")!;
    expect(r.answer).toMatch(/^台北（桃園，TPE）到福岡（FUK）的直線距離約 1,\d{3} 公里（\d{3} 英里），飛行約 \d 小時 \d+ 分。$/);
    expect(r.title).toMatch(/^桃園飛福岡多久？約 \d 小時 \d+ 分｜直線 1,3\d\d km$/);
    expect(r.h1).toBe(`桃園（台北）飛福岡多久？${r.time}`);
    expect(r.description).toContain("TPE");
    expect(r.description).toContain("飛行時間");
    expect(r.zone).toContain("快 1 小時");
    expect(r.description).toContain("距離約");
    expect(routeSlug("KHH", "CTS")).toBe("khh-cts");
  });

  it("回程頁：福岡到台北解析得到、距離跟去程一樣；台灣到台灣、日本到日本不存在", () => {
    const go = routeInfo("tpe-fuk")!;
    const back = routeInfo("fuk-tpe")!;
    expect(back.inbound).toBe(true);
    expect(back.km).toBeCloseTo(go.km, 6);
    expect(back.title).toContain("福岡飛桃園多久");
    for (const bad of ["tpe-khh", "fuk-nrt"]) expect(routeInfo(bad)).toBeNull();
  });

  it("直飛班次來自 TDX 表定：每個班號查得到航空公司、同一班號同時間不重複、共掛不算班次", async () => {
    const { airlineOf } = await import("@/features/airport-distance/lib/route-flights");
    const { scheduledFlights, weeklyFlights, daysLabel, AIR_SCHEDULE_UPDATED } = await import("@/features/airport-distance/lib/air-schedule");
    expect(AIR_SCHEDULE_UPDATED).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const slug of allRouteSlugs()) {
      const r = routeInfo(slug)!;
      const list = scheduledFlights(`${r.from.code}-${r.to.code}`);
      expect(new Set(list.map((f) => f.code)).size, slug).toBe(list.length);
      expect(r.flights.map((f) => f.code), slug).toEqual(list.map((f) => f.code));
      for (const f of list) {
        expect(airlineOf(f.code), `${slug} ${f.code}`).not.toBeNull();
        expect(f.perWeek, `${slug} ${f.code}`).toBeGreaterThan(0);
        expect(f.perWeek, `${slug} ${f.code}`).toBeLessThanOrEqual(14 * 2); // 一個班號一週最多每天兩個時間
        expect(f.codeshare, `${slug} ${f.code}`).not.toContain(f.code);
      }
      expect(weeklyFlights(`${r.from.code}-${r.to.code}`)).toBe(list.reduce((n, f) => n + f.perWeek, 0));
    }
    expect(daysLabel([true, true, true, true, true, true, true])).toBe("每天");
    expect(daysLabel([true, false, true, false, true, false, false])).toBe("週一三五");
    expect(daysLabel([true, false, true, false, true, false, false], "en")).toBe("Mon Wed Fri");
    // 高雄飛福岡、東京：這幾條長年有直飛，表定一定有（具體班號會變，不寫死）
    for (const slug of ["khh-fuk", "khh-nrt", "fuk-khh"]) expect(routeInfo(slug)!.flights.length, slug).toBeGreaterThan(0);
    expect(routeInfo("khh-fuk")!.flights[0]).toMatchObject({ src: "tdx" });
    expect(routeInfo("tpe-fuk")!.description).toContain("直飛：");
  });

  it("小港看板有時刻表的航線（高雄端、看板出現過的日本機場）：標題帶「時刻表」、描述寫班次；其他航線標題不帶", () => {
    const go = routeInfo("khh-fuk")!;
    expect(go.board).toBe(true);
    expect(go.title).toMatch(/^高雄飛福岡多久？約 \d 小時 \d+ 分｜直線 [\d,]+ km・時刻表$/);
    expect(go.description).toContain("起飛時刻表");
    expect(routeInfo("fuk-khh")!.title).toContain("福岡飛高雄多久");
    expect(routeInfo("fuk-khh")!.description).toContain("抵達時刻表");
    expect(routeInfo("tpe-fuk")!.title).not.toContain("時刻表");
    expect(routeInfo("tpe-fuk")!.board).toBe(false); // 時刻表讀的是高雄小港看板，桃園沒有
    expect(routeInfo("tpe-fuk")!.title).toContain("多久");
  });

  it("標題直接給答案；別名、代碼、回程、問答都在（2026-12-02）", () => {
    const r = routeInfo("tpe-nrt")!;
    // 2026-12-08（cff59c3f）：日本端寫「城市（機場）」，對上「桃園飛東京多久」這種搜尋說法
    expect(r.title).toMatch(/^桃園飛東京（成田）多久？約 \d 小時 \d+ 分｜直線 [\d,]+ km$/);
    expect(r.description).toContain("TPE→NRT");
    expect(r.faq.map((f) => f.q)).toEqual(expect.arrayContaining(["桃園飛成田要多久？", "從成田回桃園要多久？", "桃園到成田距離幾公里？", "桃園飛成田有直飛嗎？是哪些航空公司？"]));
    expect(r.faq.some((f) => f.q.includes("東京") && f.a.includes("羽田"))).toBe(true);
    expect(routeInfo("tsa-cts")!.faq.some((f) => f.q.includes("札幌") && f.q.includes("北海道"))).toBe(true);
    expect(routeInfo("tpe-cts")!.faq.some((f) => f.a.includes("函館"))).toBe(true);
    expect(routeInfo("tpe-nrt")!.en.title).toContain("Taipei to Tokyo flight time (TPE-NRT)");
    expect(routeInfo("tpe-kmq")!.en.title).toContain("Taipei to Kanazawa flight time (TPE-KMQ)");
    expect(routeInfo("oka-khh")!.en.title).toContain("Okinawa to Kaohsiung flight time (OKA-KHH)");
    // 沒有直飛資料的航線 FAQ 不編班次
    expect(routeInfo("tnn-nrt")!.faq.find((f) => f.q.includes("直飛"))!.a).toContain("沒有");
    // 問答的數字跟頁面一致
    for (const f of routeInfo("tpe-fuk")!.faq.slice(0, 1)) expect(f.a).toContain(routeInfo("tpe-fuk")!.time);
  });

  it("班表去程／回程飛行時間（2026-12-12）：兩個方向的頁拿到同一組數字，回程比去程久；沒直飛的是 null；問答帶出數字", () => {
    const go = routeInfo("tpe-nrt")!;
    const back = routeInfo("nrt-tpe")!;
    expect(back.block).toEqual(go.block);
    expect(go.block.out).not.toBeNull();
    expect(go.block.back!).toBeGreaterThan(go.block.out!);
    // 日本→台灣比台灣→日本多 20～100 分鐘（TDX 表定中位數，2026-12 實測桃園成田 185／250）
    expect(go.block.back! - go.block.out!).toBeGreaterThanOrEqual(20);
    expect(go.block.back! - go.block.out!).toBeLessThanOrEqual(100);
    expect(routeInfo("tnn-nrt")!.block).toEqual({ out: null, back: null });
    expect(back.faq.some((f) => f.q.includes("班表上的飛行時間一樣嗎") && f.a.includes(`${go.block.back! - go.block.out!} 分鐘`))).toBe(true);
    expect(back.en.faq.some((f) => f.q.includes("same each way") && f.a.includes(`${go.block.back! - go.block.out!} minutes`))).toBe(true);
    expect(routeInfo("tnn-nrt")!.faq.some((f) => f.q.includes("班表上的飛行時間"))).toBe(false);
  });

  it("title／description 答案先行（2026-12-05）：時間、距離從計算結果帶入，長度在上限內；沒直飛資料的不編航空公司", () => {
    const nf = new Intl.NumberFormat("en-US");
    // 全形字算 1、半形（數字、空白、km）算 0.5：Google 標題是看像素寬度，約 32 個全形字
    const width = (t: string) => [...t].reduce((n, c) => n + (c.charCodeAt(0) < 0x2e80 ? 0.5 : 1), 0);
    const km10 = (km: number) => nf.format(Math.round(km / 10) * 10);
    for (const slug of ["tpe-nrt", "khh-fuk", "tnn-nrt"]) {
      const r = routeInfo(slug)!;
      const km = km10(r.km);
      // 中文：title ≤ 32 字，description 約 80～120 字，第一句有時間、距離、時差
      const jp = r.to.city && !r.to.sn.includes(r.to.city) ? `${r.to.city}（${r.to.sn}）` : r.to.sn;
      expect(r.title.startsWith(`${r.from.sn}飛${jp}多久？${r.time}`), r.title).toBe(true);
      expect(r.title).toContain(`${km} km`);
      expect(width(r.title), r.title).toBeLessThanOrEqual(32);
      expect(r.description).toContain(r.time);
      expect(r.description).toContain(`${km} 公里`);
      expect(r.description).toContain("快 1 小時");
      expect(width(r.description), r.description).toBeGreaterThanOrEqual(60);
      expect(width(r.description), r.description).toBeLessThanOrEqual(110);
      // 英文
      const t = hmShortEn(r.hours);
      expect(r.en.title).toContain(`~${t}`);
      expect(r.en.title).toContain(`${km} km`);
      expect(r.en.title.length, r.en.title).toBeLessThanOrEqual(70);
      expect(r.en.description).toContain(t);
      expect(r.en.description).toContain(`${km} km`);
      expect(r.en.description.length, r.en.description).toBeLessThanOrEqual(190);
    }
    // 沒有直飛資料的航線（台南→成田）：不列航空公司
    expect(routeInfo("tnn-nrt")!.description).toContain("本站沒有直飛班次資料");
    expect(routeInfo("tnn-nrt")!.en.description).toContain("No direct-flight data");
    expect(routeInfo("tnn-nrt")!.description).not.toContain("直飛：");
    // 日文（日本發）：福岡→桃園、沒資料的與有看板的都檢查
    for (const slug of ["fuk-tpe", "khh-fuk".split("-").reverse().join("-")]) {
      const r = routeInfo(slug)!;
      const ja = routeJa(r);
      const km = km10(r.km);
      expect(ja.title).toContain(ja.time);
      expect(ja.title).toContain(`距離${km}km`);
      expect(width(ja.title), ja.title).toBeLessThanOrEqual(32);
      expect(ja.description).toContain(ja.time);
      expect(ja.description).toContain(`${km} km`);
      expect(width(ja.description), ja.description).toBeLessThanOrEqual(110);
    }
    expect(routeJa(routeInfo("fuk-tpe")!).title).toBe(`福岡から台北（桃園）の飛行時間は約2時間${routeInfo("fuk-tpe")!.ja.time.match(/(\d+)分/)![1]}分｜距離${km10(routeInfo("fuk-tpe")!.km)}km`);
  });

  it("不存在的航線、格式怪的網址回 null", () => {
    for (const bad of ["tpe-xxx", "TPE-FUK", "tpe", "tpe-fuk-extra", "", "../x"]) expect(routeInfo(bad)).toBeNull();
  });
});

describe("距離統一取整（2026-12-14）", () => {
  it("roundDist：一律四捨五入到十位（使用者回報的 2,988 與 2,990 打架 → 都是 2,990）", () => {
    expect(roundDist(2988)).toBe(2990);
    expect(roundDist(2984.9)).toBe(2980);
    expect(roundDist(2985)).toBe(2990);
    expect(roundDist(0)).toBe(0);
  });

  it("所有航線：工具互動區、標題、問答、日文頁寫出的公里數都是同一個 roundDist（含札幌 CTS）", () => {
    const nf = new Intl.NumberFormat("en-US");
    const slugs = allRouteSlugs();
    expect(slugs).toContain("khh-cts");
    for (const slug of slugs) {
      const r = routeInfo(slug)!;
      const km = nf.format(roundDist(r.km));
      expect(roundDist(r.km) % 10, slug).toBe(0);
      expect(r.title, slug).toContain(`${km} km`);
      expect(r.answer, slug).toContain(`${km} 公里`);
      const ja = routeJa(r);
      expect(ja.title, slug).toContain(`${km}km`);
      expect(ja.answer, slug).toContain(`${km} km`);
    }
  });
});

describe("幾點到（arrivalClock）", () => {
  it("高雄 10:00 起飛、飛 2 小時 35 分、日本快 1 小時 → 13:35 同一天", () => {
    expect(arrivalClock(600, 155, 8, 9)).toMatchObject({ hh: 13, mm: 35, days: 0 });
  });
  it("深夜起飛跨午夜：台灣 23:30 飛 2 小時 40 分到日本 → 03:10 隔天", () => {
    expect(arrivalClock(23 * 60 + 30, 160, 8, 9)).toMatchObject({ hh: 3, mm: 10, days: 1 });
  });
  it("日本回台灣：日本 00:30 起飛飛 3 小時，台灣慢 1 小時 → 02:30 同一天；日本 00:10 起飛飛 20 分 → 前一天 23:30", () => {
    expect(arrivalClock(30, 180, 9, 8)).toMatchObject({ hh: 2, mm: 30, days: 0 });
    expect(arrivalClock(10, 20, 9, 8)).toMatchObject({ hh: 23, mm: 30, days: -1 });
  });
});
