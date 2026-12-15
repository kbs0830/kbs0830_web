import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { arrivalClock, flightHours, greatCircleKm, hm, roundDist } from "@/features/airport-distance/lib/flight-calc";
import { routeJa } from "@/features/airport-distance/lib/popular-routes-ja";
import { allRouteSlugs, CITY_AIRPORTS, DESTINATIONS, hmShortEn, ORIGINS, rankAirlines, routeInfo, routeSlug, titleWidth } from "@/features/airport-distance/lib/popular-routes";
import { AIRPORT_SLUGS } from "@/features/airport-to-city/lib/airport-city";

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
  it("去程＋回程 100 條（5×7 全部＋15 個日本地方機場只有桃園）、網址不重複、都解析得回來", () => {
    const slugs = allRouteSlugs();
    expect(slugs).toHaveLength(ORIGINS.length * 7 * 2 + 15 * 2);
    expect(new Set(slugs).size).toBe(100);
    expect(routeInfo("tpe-sdj")).not.toBeNull();
    expect(routeInfo("sdj-tpe")).not.toBeNull();
    expect(routeInfo("khh-sdj")).toBeNull(); // 地方機場只做桃園
    expect(DESTINATIONS).toHaveLength(22);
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
    // 2026-12-14：有班表的航線，答案、標題、H1 都用班表時間（r.flightTime），粗估（r.time）留在問答裡對照
    expect(r.answer).toMatch(/^台北（桃園，TPE）到福岡（FUK）的直線距離約 1,\d{3} 公里（\d{3} 英里），班表上飛行約 \d 小時 \d+ 分。$/);
    expect(r.title).toMatch(/^桃園飛福岡多久？約 \d 小時 \d+ 分｜/);
    expect(r.h1).toBe(`桃園（台北）飛福岡多久？${r.flightTime}`);
    expect(r.flightTime).toBe(`約 ${hm(r.sched!.min / 60)}`);
    expect(r.description).toContain("班表飛行");
    expect(r.zone).toContain("快 1 小時");
    expect(r.description).toContain("1,300 公里");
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
    expect(routeInfo("tpe-fuk")!.description).toMatch(/^直飛每週 \d+ 班、\d 家航空（/);
  });

  it("小港看板有時刻表的航線（高雄端、看板出現過的日本機場）：有班表時標題改寫班次與起飛時間（2026-12-14），沒班表的照舊", () => {
    const go = routeInfo("khh-fuk")!;
    expect(go.board).toBe(true);
    expect(go.title).toMatch(/^高雄飛福岡多久？約 \d 小時 \d+ 分｜.*\d\d:\d\d/);
    expect(routeInfo("fuk-khh")!.title).toContain("福岡飛高雄多久");
    expect(routeInfo("tpe-fuk")!.title).not.toContain("時刻表");
    expect(routeInfo("tpe-fuk")!.board).toBe(false); // 時刻表讀的是高雄小港看板，桃園沒有
    expect(routeInfo("tpe-fuk")!.title).toContain("多久");
  });

  it("標題直接給答案；別名、代碼、回程、問答都在（2026-12-02）", () => {
    const r = routeInfo("tpe-nrt")!;
    // 2026-12-08（cff59c3f）：日本端寫「城市（機場）」，對上「桃園飛東京多久」這種搜尋說法
    expect(r.title).toMatch(/^桃園飛東京（成田）多久？約 \d 小時 \d+ 分｜/);
    expect(routeInfo("tnn-nrt")!.description).toContain("TNN→NRT");
    // 有班表：前 3 題（頁面與 FAQPage 只放前 3 題）＝多久、最早最晚幾點、哪些航空公司；距離往後
    expect(r.faq.slice(0, 3).map((f) => f.q)).toEqual(["桃園飛成田要多久？", "桃園飛成田最早、最晚幾點有班機？", "桃園飛成田有直飛嗎？是哪些航空公司？"]);
    expect(r.faq.map((f) => f.q)).toContain("桃園到成田距離幾公里？");
    expect(routeInfo("tnn-nrt")!.faq.slice(0, 2).map((f) => f.q)).toEqual(["台南飛成田要多久？", "從成田回台南要多久？"]);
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
    expect(routeInfo("tpe-fuk")!.faq[0].a).toContain(`看班表${routeInfo("tpe-fuk")!.flightTime}`);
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

  it("title／description：沒班表的寫粗估＋距離（2026-12-05）；有班表的寫班表時間＋搜尋結果沒有的每週班次、起飛時間（2026-12-14），長度在上限內", () => {
    const nf = new Intl.NumberFormat("en-US");
    const km10 = (km: number) => nf.format(Math.round(km / 10) * 10);
    // 全部 100 條：中文 title ≤ 32 個全形字（全形 1、半形 0.5）、description ≤ 110；英文 title ≤ 70、description ≤ 190
    for (const slug of allRouteSlugs()) {
      const r = routeInfo(slug)!;
      expect(titleWidth(r.title), r.title).toBeLessThanOrEqual(32);
      expect(titleWidth(r.description), r.description).toBeGreaterThanOrEqual(60);
      expect(titleWidth(r.description), r.description).toBeLessThanOrEqual(110);
      expect(r.en.title.length, r.en.title).toBeLessThanOrEqual(70);
      expect(r.en.description.length, r.en.description).toBeLessThanOrEqual(190);
      expect(r.description).toContain(`${km10(r.km)} 公里`);
      expect(r.description).toContain("快 1 小時");
    }
    // 沒有班表（台南→成田）：照舊，粗估時間＋距離，不列航空公司
    const tnn = routeInfo("tnn-nrt")!;
    expect(tnn.sched).toBeNull();
    expect(tnn.flightTime).toBe(tnn.time);
    expect(tnn.title).toBe(`台南飛東京（成田）多久？${tnn.time}｜直線 ${km10(tnn.km)} km`);
    expect(tnn.en.title).toContain(`~${hmShortEn(tnn.hours)}`);
    expect(tnn.description).toContain("本站沒有直飛班次資料");
    expect(tnn.en.description).toContain("No direct-flight data");
    expect(tnn.description).not.toContain("直飛：");
    // 有班表（桃園→福岡）：每週班次、最早最晚起飛都從 TDX 表定算，跟頁面「直飛航空與班號」同一份 flights
    const fuk = routeInfo("tpe-fuk")!;
    const s = fuk.sched!;
    expect(s.weekly).toBe(fuk.flights.reduce((n, f) => n + f.weekly, 0));
    expect(s.min).toBe(fuk.block.out);
    expect(s.other).toBe(fuk.block.back);
    const first = fuk.flights.find((f) => f.code === s.first)!;
    const last = fuk.flights.find((f) => f.code === s.last)!;
    expect(fuk.flights.filter((f) => f.weekly >= 1).every((f) => f.dep >= first.dep && f.dep <= last.dep)).toBe(true);
    expect(fuk.title).toContain(`每週 ${s.weekly} 班`);
    expect(fuk.title).toContain(`${first.dep}～${last.dep} 起飛`);
    expect(fuk.description).toContain(`最早 ${first.dep} 起飛 ${first.arr} 到、最晚 ${last.dep} 起飛`);
    expect(fuk.en.title).toContain(`~${hmShortEn(s.min / 60)}`);
    expect(fuk.en.description).toContain(`First ${first.dep}, lands ${first.arr}; last ${last.dep}`);
    // 回程頁的時間是回程那個方向的班表
    expect(routeInfo("fuk-tpe")!.sched!.min).toBe(fuk.block.back);
    // 起飛時間只有兩個（桃園→羽田只有深夜班）：兩個都列，不寫成範圍
    const hnd = routeInfo("tpe-hnd")!;
    if (hnd.sched && hnd.sched.deps.length === 2) expect(hnd.title).toContain(`${hnd.sched.deps[0]}、${hnd.sched.deps[1]} 起飛`);
    // 日文（日本發）：有班表寫班表時間，沒班表照舊寫距離
    for (const slug of allRouteSlugs().filter((x) => routeInfo(x)!.inbound)) {
      const r = routeInfo(slug)!;
      const ja = routeJa(r);
      expect(titleWidth(ja.description), ja.description).toBeLessThanOrEqual(115);
      expect(ja.description).toContain(`${km10(r.km)} km`);
      if (r.sched) {
        expect(ja.title).toContain(ja.flightTime);
        expect(ja.description).toContain(`週${r.sched.weekly}便`);
      } else {
        expect(ja.title).toContain(`距離${km10(r.km)}km`);
      }
    }
    // 週◯便まで入れると 32 を超えるときは出発時刻だけ（福岡→桃園）
    expect(routeJa(routeInfo("fuk-tpe")!).title).toMatch(/^福岡から台北（桃園）の飛行時間は約\d時間\d+分｜(週\d+便・)?\d\d:\d\d〜\d\d:\d\d発$/);
  });

  it("共掛另列一列、時間差幾分鐘的不重複算（2026-12-14：桃園→成田 TR874 是 CI108 的共掛）", () => {
    const nrt = routeInfo("tpe-nrt")!;
    const codes = nrt.flights.map((f) => f.code);
    expect(codes).toContain("CI108");
    expect(codes).not.toContain("TR874");
    // 每條航線：營運班號不會又是另一個營運班號的共掛
    for (const slug of allRouteSlugs()) {
      const r = routeInfo(slug)!;
      const cs = new Set(r.flights.flatMap((f) => f.codeshare));
      expect(r.flights.filter((f) => cs.has(f.code) && r.flights.some((o) => o.codeshare.includes(f.code) && Math.abs(Number(o.dep.replace(":", "")) - Number(f.dep.replace(":", ""))) <= 15)).map((f) => f.code), slug).toEqual([]);
    }
  });

  it("航空公司依每週班次加總排序；有「機場到市區」頁的機場兩邊一致", () => {
    expect(rankAirlines([
      { airline: "A", weekly: 7 },
      { airline: "B", weekly: 7 },
      { airline: "B", weekly: 3 },
      { airline: null, weekly: 20 },
    ])).toEqual(["B", "A"]);
    expect([...CITY_AIRPORTS].map((c) => c.toLowerCase()).toSorted()).toEqual([...AIRPORT_SLUGS].toSorted());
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
