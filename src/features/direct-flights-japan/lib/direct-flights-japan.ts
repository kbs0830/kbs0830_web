import type { FaqEntry } from "@/shared/registry/faq-sources";
import { AIR_SCHEDULE_UPDATED } from "@/features/airport-distance/lib/air-schedule";
import { destinationsOf, ORIGINS, routeInfo, routeSlug, type RouteAirport } from "@/features/airport-distance/lib/popular-routes";

// 「從 X 飛日本有哪些直飛」總表（2026-12-02，流量研究 #2；2026-12-06 起改由 TDX 航空表定產生）：/tools/direct-flights-japan/khh。
// 航點、航空公司、每週班次全部從 air-schedule.ts（public/air-schedule/tw-jp.json，scripts/build-air-schedule.mjs 每週從交通部 TDX 抓）算出來；
// 距離、時間來自 popular-routes.ts。表定裡沒有的城市放在下面另一組、只給距離與時間，不寫有沒有直飛。
// 人工整理時代（高雄看板 7 天＋飛行紀錄）的資料沒有備註之類 TDX 沒有的資訊，所以沒有留覆寫表。

export type DirectRow = {
  slug: string;
  dest: RouteAirport;
  km: number;
  /** 「約 2 小時 10 分」 */
  time: string;
  timeEn: string;
  airlines: string[];
  airlinesEn: string[];
  codes: string[];
  /** 每週班次（表定，共掛只算一次） */
  weekly: number;
};

export type OriginSummary = {
  origin: RouteAirport;
  slug: string;
  withFlights: DirectRow[];
  others: DirectRow[];
  /** 班次資料來源：tdx＝交通部 TDX 航空表定；none＝這個機場表定裡沒有日本直飛 */
  source: "tdx" | "none";
  /** 這個機場飛日本每週總班次 */
  weekly: number;
  /** 有直飛的日本城市數（東京成田＋羽田算一個；withFlights.length 是機場數） */
  cities: number;
  title: string;
  h1: string;
  description: string;
  faq: FaqEntry[];
  en: { title: string; h1: string; description: string; faq: FaqEntry[] };
};

export const originSlugs = () => ORIGINS.map((o) => o.code.toLowerCase());

export function originSummary(slug: string): OriginSummary | null {
  const origin = ORIGINS.find((o) => o.code.toLowerCase() === slug && slug === slug.toLowerCase());
  if (!origin) return null;
  const rows: DirectRow[] = destinationsOf(origin).map((dest) => {
    const r = routeInfo(routeSlug(origin.code, dest.code))!;
    return {
      slug: r.slug,
      dest,
      km: r.km,
      time: r.time,
      timeEn: r.en.time,
      airlines: [...new Set(r.flights.map((f) => f.airline).filter(Boolean))] as string[],
      airlinesEn: [...new Set(r.en.flights.map((f) => f.airline).filter(Boolean))] as string[],
      codes: r.flights.map((f) => f.code),
      weekly: r.flights.reduce((n, f) => n + f.weekly, 0),
    };
  });
  const withFlights = rows.filter((r) => r.codes.length > 0).toSorted((a, b) => a.km - b.km);
  const others = rows.filter((r) => r.codes.length === 0).toSorted((a, b) => a.km - b.km);
  const weekly = withFlights.reduce((n, r) => n + r.weekly, 0);
  const source: OriginSummary["source"] = withFlights.length === 0 ? "none" : "tdx";

  const n = withFlights.length;
  const nc = new Set(withFlights.map((r) => r.dest.city)).size;
  // 東京有成田、羽田兩個機場：同一個城市在清單出現兩次時寫「東京（成田）」，不然會出現「東京、東京」
  const cityOf = (r: DirectRow) => (rows.filter((x) => x.codes.length > 0 && x.dest.city === r.dest.city).length > 1 ? r.dest.label : r.dest.city);
  const names = withFlights.map(cityOf);
  const namesEn = withFlights.map((r) => r.dest.snEn);
  const allAirlines = [...new Set(withFlights.flatMap((r) => r.airlines))];
  const allAirlinesEn = [...new Set(withFlights.flatMap((r) => r.airlinesEn))];
  const fast = withFlights[0];
  const slow = withFlights.at(-1);
  // 只有一個城市時不寫「1 小時 33 分～1 小時 33 分」
  const range = !fast || !slow ? "" : fast === slow ? fast.time.replace("約 ", "") : `${fast.time.replace("約 ", "")}～${slow.time.replace("約 ", "")}`;
  const rangeEn = !fast || !slow ? "" : fast === slow ? fast.timeEn.replace("about ", "") : `${fast.timeEn.replace("about ", "")} to ${slow.timeEn.replace("about ", "")}`;
  const tokyo = withFlights.filter((r) => r.dest.city === "東京");
  const srcZh = `依交通部 TDX 航空表定（更新於 ${AIR_SCHEDULE_UPDATED}）`;
  const srcEn = `from the MOTC TDX air timetable (updated ${AIR_SCHEDULE_UPDATED})`;

  // 2026-12-09 流量第二輪①（Search Console：「台南機場飛日本」「台中機場飛日本」「高雄直飛日本哪些城市」）：標題帶「機場」「有哪些城市」＋每週班次；
  // 城市名單不全寫進標題（Gemini：搜「有哪些」的人在結果頁看完就走），只有 1 個城市時寫出來；名單在 description 和 FAQ
  const title =
    n === 1
      ? `${origin.sn}機場直飛日本有哪些城市？${names[0]}每週約 ${weekly} 班，班號與飛行時間`
      : n > 0
        ? `${origin.sn}機場直飛日本有哪些城市？${nc} 個城市、每週約 ${weekly} 班與飛行時間`
        : `${origin.sn}飛日本：各城市飛行時間與距離（直飛班次資料整理中）`;
  const titleEn = n
    ? `Direct flights from ${origin.snEn} to Japan: ${nc} cit${nc === 1 ? "y" : "ies"}, airlines and flight times`
    : `Flying from ${origin.snEn} to Japan: flight time and distance by city (no direct-flight data yet)`;
  const h1 = n ? `${origin.sn}直飛日本有哪些？${nc} 個城市` : `${origin.sn}飛日本：飛行時間與距離`;
  const h1En = n ? `Direct flights from ${origin.snEn} to Japan: ${nc} cit${nc === 1 ? "y" : "ies"}` : `Flying from ${origin.snEn} to Japan: time and distance`;

  const description = n
    ? `${origin.name}（${origin.code}）直飛日本的城市：${names.join("、")}，共 ${nc} 個城市、每週約 ${weekly} 班；航空公司有${allAirlines.join("、")}，飛行約 ${range}（粗估）。${srcZh.replace("依", "資料：")}，每個城市都連到班號、距離與時刻表頁。`
    : `${origin.sn}（${origin.code}）飛日本各城市的距離與粗估飛行時間，共 ${others.length} 個日本機場。本站目前沒有${origin.sn}出發的直飛班次資料，所以不列航空公司，有沒有直飛請查航空公司或機場官網。`;
  const descriptionEn = n
    ? `Japanese cities with scheduled direct flights from ${origin.snEn} (${origin.code}), ${srcEn}: ${namesEn.join(", ")}. About ${weekly} flights a week. Airlines: ${allAirlinesEn.join(", ")}; flight times about ${rangeEn} (rough estimate). Each city links to its distance and flight-number page.`
    : `Distance and rough flight time from ${origin.snEn} (${origin.code}) to ${others.length} Japanese airports. This site has no direct-flight data departing ${origin.snEn}, so no airlines are listed; check the airline or airport website.`;

  const faq: FaqEntry[] = n
    ? [
        {
          q: `${origin.sn}直飛日本有哪些城市？有飛東京嗎？`,
          a: `${srcZh}，有直飛班次的是${names.join("、")}（${nc} 個城市），合計每週約 ${weekly} 班；${
            tokyo.length ? `東京每週約 ${tokyo.reduce((k, r) => k + r.weekly, 0)} 班（${tokyo.map((r) => r.dest.sn).join("、")}）` : "這份表定裡沒有飛東京（成田、羽田）的直飛班次"
          }。班表依季節調整，也可能有這份資料沒涵蓋的航線，訂票前請以航空公司或機場官網為準。`,
        },
        { q: `${origin.sn}飛日本有哪些航空公司？`, a: `現行班表有${allAirlines.join("、")}；各城市是哪幾家、班號是什麼，見上方清單與各城市頁。` },
        { q: `${origin.sn}飛日本要多久？`, a: `粗估約 ${range}：${withFlights.map((r) => `${cityOf(r)}${r.time}`).join("、")}。時間用 800 km/h 加 30 分鐘起降粗估，實際依風向與航路不同。` },
        { q: `${origin.sn}到日本的哪個城市最近？`, a: `有直飛班次的城市裡，${fast!.dest.city}最近（直線約 ${Math.round(fast!.km / 10) * 10} 公里，${fast!.time}）。` },
      ]
    : [
        { q: `${origin.sn}有直飛日本嗎？`, a: `本站沒有${origin.sn}（${origin.code}）出發的直飛班次資料，所以不回答有沒有、哪幾家（不確定的不寫）。請查航空公司或${origin.name}官網；高雄、桃園的資料可以到對應的總表看。` },
        { q: `${origin.sn}飛日本要多久？`, a: `以直線距離粗估：${others.slice(0, 4).map((r) => `${r.dest.city}${r.time}`).join("、")}等；時間用 800 km/h 加 30 分鐘起降估算，實際依風向、航路與是否轉機不同。` },
      ];
  const faqEn: FaqEntry[] = n
    ? [
        { q: `Which Japanese cities have direct flights from ${origin.snEn}?`, a: `Scheduled direct flights, ${srcEn}: ${namesEn.join(", ")} (${n}), about ${weekly} flights a week in total. Schedules change by season and other routes may exist that this data does not cover, so check the airline or airport website before booking.` },
        { q: `Which airlines fly from ${origin.snEn} to Japan?`, a: `In the timetable: ${allAirlinesEn.join(", ")}. See the list above and each city page for which airline flies where and the flight numbers.` },
        { q: `How long is the flight from ${origin.snEn} to Japan?`, a: `About ${rangeEn} by a rough estimate: ${withFlights.map((r) => `${r.dest.snEn} ${r.timeEn}`).join(", ")}. Time is estimated at 800 km/h plus 30 minutes for takeoff and landing; real flights vary with wind and routing.` },
        { q: `Which Japanese city is closest to ${origin.snEn}?`, a: `Among cities with scheduled direct flights, ${fast!.dest.snEn} is closest (about ${Math.round(fast!.km / 10) * 10} km in a straight line, ${fast!.timeEn}).` },
      ]
    : [
        { q: `Are there direct flights from ${origin.snEn} to Japan?`, a: `This site has no direct-flight data departing ${origin.snEn} (${origin.code}), so it does not say whether there are any or which airlines fly them (nothing uncertain is written down). Check the airline or the airport's website; the Kaohsiung and Taoyuan pages have the data this site does hold.` },
        { q: `How long is the flight from ${origin.snEn} to Japan?`, a: `By straight-line distance, roughly: ${others.slice(0, 4).map((r) => `${r.dest.snEn} ${r.timeEn}`).join(", ")} and so on. Time is estimated at 800 km/h plus 30 minutes for takeoff and landing; real trips vary with wind, routing and connections.` },
      ];

  return {
    origin,
    slug,
    withFlights,
    others,
    source,
    weekly,
    cities: nc,
    title,
    h1,
    description,
    faq,
    en: { title: titleEn, h1: h1En, description: descriptionEn, faq: faqEn },
  };
}

