import type { FaqEntry } from "@/lib/content/tool-faq";
import { BOARD_PERIOD, BOARD_PERIOD_EN } from "@/lib/tools/route-flights";
import { destinationsOf, ORIGINS, routeInfo, routeSlug, type RouteAirport } from "@/lib/tools/popular-routes";

// 「從 X 飛日本有哪些直飛」總表（2026-12-02，流量研究 #2）：/tools/direct-flights-japan/khh。
// 數字全部由 popular-routes.ts（距離、時間）跟 route-flights.ts（班號、航空公司）算出來；
// 只有「有班次資料」的城市才寫航空公司，沒有資料的城市放在下面另一組、只給距離與時間，不寫有沒有直飛。
// 資料來源只有高雄小港看板（7 天）與本站飛行紀錄（桃園），所以台中、台南、松山目前沒有任何直飛資料，頁面照實說。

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
};

export type OriginSummary = {
  origin: RouteAirport;
  slug: string;
  withFlights: DirectRow[];
  others: DirectRow[];
  /** 這個機場的班次資料來源：board＝高雄看板（完整）；log＝飛行紀錄（不完整）；none＝沒有 */
  source: "board" | "log" | "none";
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
    };
  });
  const withFlights = rows.filter((r) => r.codes.length > 0).toSorted((a, b) => a.km - b.km);
  const others = rows.filter((r) => r.codes.length === 0).toSorted((a, b) => a.km - b.km);
  const flightsRaw = rows.flatMap((r) => routeInfo(r.slug)!.flights);
  const source: OriginSummary["source"] = flightsRaw.length === 0 ? "none" : flightsRaw.every((f) => f.src === "board") ? "board" : "log";

  const n = withFlights.length;
  const names = withFlights.map((r) => r.dest.city);
  const namesEn = withFlights.map((r) => r.dest.snEn);
  const allAirlines = [...new Set(withFlights.flatMap((r) => r.airlines))];
  const allAirlinesEn = [...new Set(withFlights.flatMap((r) => r.airlinesEn))];
  const fast = withFlights[0];
  const slow = withFlights.at(-1);
  const range = fast && slow ? `${fast.time.replace("約 ", "")}～${slow.time.replace("約 ", "")}` : "";
  const rangeEn = fast && slow ? `${fast.timeEn.replace("about ", "")} to ${slow.timeEn.replace("about ", "")}` : "";
  const srcZh = source === "board" ? `依高雄小港機場航班看板（${BOARD_PERIOD}）` : "依本站飛行紀錄（不是完整班表）";
  const srcEn = source === "board" ? `from the Kaohsiung Airport flight board (${BOARD_PERIOD_EN})` : "from this site's own flight log (not a full timetable)";

  const title = n
    ? `${origin.sn}直飛日本有哪些？${n} 個城市、航空公司與飛行時間`
    : `${origin.sn}飛日本：各城市飛行時間與距離（直飛班次資料整理中）`;
  const titleEn = n
    ? `Direct flights from ${origin.snEn} to Japan: ${n} cit${n === 1 ? "y" : "ies"}, airlines and flight times`
    : `Flying from ${origin.snEn} to Japan: flight time and distance by city (no direct-flight data yet)`;
  const h1 = n ? `${origin.sn}直飛日本有哪些？${n} 個城市` : `${origin.sn}飛日本：飛行時間與距離`;
  const h1En = n ? `Direct flights from ${origin.snEn} to Japan: ${n} cit${n === 1 ? "y" : "ies"}` : `Flying from ${origin.snEn} to Japan: time and distance`;

  const description = n
    ? `${origin.sn}（${origin.code}）${srcZh}有直飛紀錄的日本城市：${names.join("、")}，共 ${n} 個；航空公司有${allAirlines.join("、")}，飛行約${range}（粗估）。每個城市都連到距離、班號與時刻表頁。`
    : `${origin.sn}（${origin.code}）飛日本各城市的距離與粗估飛行時間，共 ${others.length} 個日本機場。本站目前沒有${origin.sn}出發的直飛班次資料，所以不列航空公司，有沒有直飛請查航空公司或機場官網。`;
  const descriptionEn = n
    ? `Japanese cities with direct flights on record from ${origin.snEn} (${origin.code}), ${srcEn}: ${namesEn.join(", ")}. Airlines: ${allAirlinesEn.join(", ")}; flight times about ${rangeEn} (rough estimate). Each city links to its distance and flight-number page.`
    : `Distance and rough flight time from ${origin.snEn} (${origin.code}) to ${others.length} Japanese airports. This site has no direct-flight data departing ${origin.snEn}, so no airlines are listed; check the airline or airport website.`;

  const faq: FaqEntry[] = n
    ? [
        { q: `${origin.sn}直飛日本有哪些城市？`, a: `${srcZh}，有直飛紀錄的是${names.join("、")}（${n} 個）。班表依季節調整，也可能有這份資料沒涵蓋的航線，訂票前請以航空公司或機場官網為準。` },
        { q: `${origin.sn}飛日本有哪些航空公司？`, a: `有紀錄的是${allAirlines.join("、")}；各城市是哪幾家、班號是什麼，見上方清單與各城市頁。` },
        { q: `${origin.sn}飛日本要多久？`, a: `粗估${range}：${withFlights.map((r) => `${r.dest.city}${r.time}`).join("、")}。時間用 800 km/h 加 30 分鐘起降粗估，實際依風向與航路不同。` },
        { q: `${origin.sn}到日本的哪個城市最近？`, a: `有直飛紀錄的城市裡，${fast!.dest.city}最近（直線約 ${Math.round(fast!.km / 10) * 10} 公里，${fast!.time}）。` },
      ]
    : [
        { q: `${origin.sn}有直飛日本嗎？`, a: `本站沒有${origin.sn}（${origin.code}）出發的直飛班次資料，所以不回答有沒有、哪幾家（不確定的不寫）。請查航空公司或${origin.name}官網；高雄、桃園的資料可以到對應的總表看。` },
        { q: `${origin.sn}飛日本要多久？`, a: `以直線距離粗估：${others.slice(0, 4).map((r) => `${r.dest.city}${r.time}`).join("、")}等；時間用 800 km/h 加 30 分鐘起降估算，實際依風向、航路與是否轉機不同。` },
      ];
  const faqEn: FaqEntry[] = n
    ? [
        { q: `Which Japanese cities have direct flights from ${origin.snEn}?`, a: `Direct flights on record, ${srcEn}: ${namesEn.join(", ")} (${n}). Schedules change by season and other routes may exist that this data does not cover, so check the airline or airport website before booking.` },
        { q: `Which airlines fly from ${origin.snEn} to Japan?`, a: `On record: ${allAirlinesEn.join(", ")}. See the list above and each city page for which airline flies where and the flight numbers.` },
        { q: `How long is the flight from ${origin.snEn} to Japan?`, a: `About ${rangeEn} by a rough estimate: ${withFlights.map((r) => `${r.dest.snEn} ${r.timeEn}`).join(", ")}. Time is estimated at 800 km/h plus 30 minutes for takeoff and landing; real flights vary with wind and routing.` },
        { q: `Which Japanese city is closest to ${origin.snEn}?`, a: `Among cities with direct flights on record, ${fast!.dest.snEn} is closest (about ${Math.round(fast!.km / 10) * 10} km in a straight line, ${fast!.timeEn}).` },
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
    title,
    h1,
    description,
    faq,
    en: { title: titleEn, h1: h1En, description: descriptionEn, faq: faqEn },
  };
}

