// MCP 的「網站實用工具」（2026-12-13）：福岡今天天氣、JR Pass 划不划算、日幣匯率、行動電源能不能帶、機場距離、日本／台灣連假。
// 硬規則：**只讀既有快取、磁碟快照、內建資料，絕不連外部 API**（12 月 TDX 點數與 Open-Meteo 每日額度很緊）。
//   快取沒資料就回 { available: false }＋工具頁網址，不觸發抓取；純計算的直接呼叫各功能的 lib，不抄一份邏輯。
// 每個回應都帶 source（資料來源）、dataTime（資料時間，ISO；純計算的沒有）、url（對應的工具頁完整網址）。
// 不記錄使用者輸入（沒有 log，也不寫檔）；限流在 app/mcp/route.ts（每 IP 每分鐘 120 則）。
import { airportByCode } from "@/features/airport-distance/lib/airport-table";
import { flightHours, greatCircleKm, hm, kmToMiles } from "@/features/airport-distance/lib/flight-calc";
import { routeInfo, routeSlug } from "@/features/airport-distance/lib/popular-routes";
import { clothingAdvice, peekJapanForecast, peekWeather } from "@/features/japan-weather/lib/weather";
import { peekJpyRates } from "@/features/jpy/lib/jpy-rate";
import { compare, MAX_DAYS, PRESETS, verdict, type Picks } from "@/features/jr-pass/lib/calc";
import { PASS_CHECKED, PASS_SRC } from "@/features/jr-pass/lib/passes";
import { AREA_LABEL, FARE_CHECKED, SEGMENTS } from "@/features/jr-pass/lib/segments";
import { holidaysOfYear, longWeekends, supportedYear, WEEKDAY_ZH, weekdayOf } from "@/features/jp-holidays/lib/jp-holidays";
import { CAO_SOURCE, hasTwData, OBON, TW_LONG, TW_SOURCE } from "@/features/jp-holidays/lib/tw-jp-holidays";
import { AIRLINES, airlineVerdict, checkPowerBank, classify, CHECKED as POWER_BANK_CHECKED, fmtWh, LIMITS, SRC as POWER_BANK_SRC, whFromMah, worstLevel } from "@/features/power-bank/lib/rules";
import { JP_WEATHER_CITIES, type JpWeatherCity } from "@/shared/registry/weather-cities";
import { SITE_URL } from "@/shared/site/site";
import { twDate } from "@scripts/lib/tw-time.js";

export type Json = Record<string, unknown>;
export interface Tool {
  name: string;
  title: string;
  description: string;
  inputSchema: Json;
  /** 可以回傳 Promise（語意搜尋要呼叫本機 Ollama） */
  run: (args: Json) => unknown;
}

/** 參數錯誤、找不到東西這類「呼叫的人可以修正」的錯：回 isError（不是協定錯誤） */
export class ToolError extends Error {}

export const asString = (v: unknown) => (typeof v === "string" ? v : undefined);
const asNumber = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v)) ? Number(v) : undefined);

const page = (path: string) => `${SITE_URL}${path}`;
const iso = (ms: number) => new Date(ms).toISOString();

/** 快取沒有資料：不是錯誤，也不去抓；告訴呼叫的人去工具頁看 */
const noData = (url: string, what: string) => ({
  available: false,
  message: `暫時沒有資料：${what}的快取目前是空的（剛重啟、或外部來源暫時抓不到）。這個 MCP 工具不會自己去外部 API 抓，請看工具頁。`,
  url,
});

// ── 日本天氣 ────────────────────────────────────────────────

const matchCity = (q: string): JpWeatherCity | undefined => {
  const s = q.trim().toLowerCase();
  return JP_WEATHER_CITIES.find((c) => [c.id, c.slug.replace(/-weather$/, ""), c.zh, c.en, c.ja, c.airport].some((k) => k.toLowerCase() === s));
};
const CITY_LIST = JP_WEATHER_CITIES.map((c) => `${c.zh}（${c.en}）`).join("、");

function japanWeather(a: Json) {
  const q = asString(a.city)?.trim();
  const city = q ? matchCity(q) : undefined;
  if (q && !city) throw new ToolError(`不支援的城市「${q}」。可以查：${CITY_LIST}`);
  const now = peekWeather();
  const kh = now?.value.find((c) => c.id === "kh");
  const url = page(city ? `/tools/${city.slug}` : "/tools/japan-weather");
  const base = { source: "Open-Meteo（網站伺服器快取，30 分鐘～3 小時更新一次）", url };

  if (!city) {
    const cities = JP_WEATHER_CITIES.flatMap((c) => {
      const w = now?.value.find((x) => x.id === c.id);
      return w ? [{ city: c.zh, en: c.en, tempC: w.temp, feelsC: w.feels, weather: w.label }] : [];
    });
    if (!now || !cities.length) return noData(url, "日本城市天氣");
    return { available: true, ...base, dataTime: iso(now.at), stale: now.stale, cities, kaohsiung: kh ? { tempC: kh.temp, feelsC: kh.feels, weather: kh.label } : null, hint: "給 city 參數可以再看單一城市的體感建議與未來 4 天預報" };
  }

  const w = now?.value.find((x) => x.id === city.id);
  const fc = peekJapanForecast(city.id);
  if (!w && !fc?.value.length) return noData(url, `${city.zh}天氣`);
  return {
    available: true,
    ...base,
    city: city.zh,
    en: city.en,
    now: w ? { tempC: w.temp, feelsC: w.feels, weather: w.label, clothing: clothingAdvice(w.feels), vsKaohsiungC: kh ? w.temp - kh.temp : null } : null,
    nowDataTime: now ? iso(now.at) : null,
    forecast: fc?.value.length ? fc.value.map((d) => ({ date: d.date, maxC: d.max, minC: d.min, weather: d.label })) : null,
    forecastDataTime: fc ? iso(fc.at) : null,
    stale: Boolean(now?.stale || fc?.stale),
    note: "溫度單位 °C；預報日期為日本時間；體感溫度與穿著建議是以台灣人偏怕冷的標準寫的。",
  };
}

// ── 機場距離 ────────────────────────────────────────────────

function airportDistance(a: Json) {
  const [f, t] = [asString(a.from), asString(a.to)];
  if (!f || !t) throw new ToolError("from、to 都要給（三碼 IATA 機場代碼，例如 TPE、FUK）");
  const from = airportByCode(f);
  const to = airportByCode(t);
  if (!from) throw new ToolError(`找不到機場代碼「${f.slice(0, 8)}」（要三碼 IATA，例如 TPE）`);
  if (!to) throw new ToolError(`找不到機場代碼「${t.slice(0, 8)}」（要三碼 IATA，例如 FUK）`);
  const km = greatCircleKm(from, to);
  const hours = flightHours(km);
  const info = routeInfo(routeSlug(from.code, to.code));
  return {
    available: true,
    from: { code: from.code, name: from.name, city: from.city, country: from.country },
    to: { code: to.code, name: to.name, city: to.city, country: to.country },
    distanceKm: Math.round(km),
    distanceMiles: Math.round(kmToMiles(km)),
    estimatedFlightTime: `約 ${hm(hours)}`,
    estimatedFlightMinutes: Math.round(hours * 60),
    estimateNote: "大圓直線距離；時間用 800 km/h 巡航＋30 分鐘起降粗估，不含風向，實際以航空公司時刻表為準。",
    // 台灣⇄日本有直飛航線頁的，多給班表（交通部 TDX 航空表定，建置時整理成靜態檔，不即時連線）
    scheduled: info
      ? {
          scheduledBlockMinutes: info.inbound ? info.block.back : info.block.out,
          flights: info.flights.map((x) => ({ flight: x.code, airline: x.airline, perWeek: x.weekly, departs: x.dep, arrives: x.arr, days: x.days })),
          note: info.flights.length ? "起降為當地時間；日本比台灣快 1 小時。" : "本站沒有這條航線的直飛班次資料。",
        }
      : null,
    source: info ? "OurAirports（公共領域）座標＋交通部 TDX 航空表定" : "OurAirports（公共領域）座標",
    url: page(info ? `/tools/airport-distance/${routeSlug(from.code, to.code)}` : "/tools/airport-distance"),
  };
}

// ── JR Pass ────────────────────────────────────────────────

const SEG_IDS = SEGMENTS.map((s) => s.id);

function jrPass(a: Json) {
  const url = page("/tools/jr-pass");
  const base = { source: "JR 官網價格與 /tools/japan-intercity 的單買票價（內建資料，非即時）", priceCheckedOn: { passes: PASS_CHECKED, fares: FARE_CHECKED }, url };
  const preset = PRESETS.find((p) => p.id === asString(a.preset));
  const raw = Array.isArray(a.segments) ? a.segments : undefined;
  if (!raw && !preset) {
    return {
      available: true,
      ...base,
      message: "沒有指定行程。用 segments（區段 id 與搭乘次數）加 days，或用 preset 帶入常見行程。",
      segments: SEGMENTS.map((s) => ({ id: s.id, route: `${s.from}→${s.to}`, area: AREA_LABEL[s.area], singleFareYen: s.yen, train: s.train })),
      presets: PRESETS.map((p) => ({ id: p.id, label: p.label, days: p.days })),
    };
  }
  const picks: Picks = {};
  for (const item of raw ?? []) {
    const o = (typeof item === "string" ? { id: item } : item) as { id?: unknown; count?: unknown };
    const id = asString(o.id);
    if (!id || !SEG_IDS.includes(id as never)) throw new ToolError(`不認識的區段「${String(id).slice(0, 40)}」。不帶 segments 與 preset 呼叫一次可以拿到全部 id`);
    const n = Math.round(asNumber(o.count) ?? 1);
    if (n < 1 || n > 9) throw new ToolError("count 要在 1～9 之間");
    picks[id as keyof Picks] = Math.min(9, (picks[id as keyof Picks] ?? 0) + n);
  }
  const chosen = raw ? picks : preset!.picks;
  if (!Object.keys(chosen).length) throw new ToolError("segments 不能是空的");
  const days = Math.round(asNumber(a.days) ?? preset?.days ?? 7);
  if (days < 1 || days > MAX_DAYS) throw new ToolError(`days 要在 1～${MAX_DAYS} 之間（第一趟到最後一趟相隔幾天，含頭尾）`);
  const nozomi = a.nozomi === true;
  const c = compare(SEGMENTS, chosen, { days, nozomi });
  const plan = (p: { yen: number; parts: { label: string; yen: number }[] }) => ({ totalYen: p.yen, parts: p.parts });
  return {
    available: true,
    ...base,
    input: { days, nozomi, rides: c.rides },
    verdict: verdict(c),
    cheapest: c.best === "single" ? "單買" : c.best === "jrp" ? "全國 JR Pass" : "地區周遊券",
    singleTickets: plan(c.single),
    nationalJrPass: { ...plan(c.jrp), passDays: c.jrp.days, nozomiMizuhoTickets: c.jrp.nozomiTickets },
    regionalPasses: c.regional ? { ...plan(c.regional), passes: c.regional.passes } : null,
    note: "大人、普通車、官網購買價；單買是指定席票價。價格以查證日為準，買之前請看官方頁。",
    sources: Object.values(PASS_SRC).slice(0, 4).map((s) => ({ label: s.label, url: s.url })),
  };
}

// ── 日幣匯率 ────────────────────────────────────────────────

function jpyRate(a: Json) {
  const url = page("/tools/jpy");
  const r = peekJpyRates();
  if (!r) return noData(url, "日幣匯率");
  const cash = r.banks.filter((b) => b.cashSell !== null).toSorted((x, y) => x.cashSell! - y.cashSell!);
  const twd = asNumber(a.twd);
  if (a.twd !== undefined && (twd === undefined || twd <= 0 || twd > 100_000_000)) throw new ToolError("twd 要是大於 0 的台幣金額");
  const best = cash[0];
  return {
    available: true,
    unit: "每 1 日圓換多少新台幣",
    banks: r.banks.map((b) => ({ bank: b.name, cashBuy: b.cashBuy, cashSell: b.cashSell, spotBuy: b.spotBuy, spotSell: b.spotSell, dataTime: iso(b.at), stale: b.stale })),
    cheapestCash: best ? { bank: best.name, cashSell: best.cashSell } : null,
    ...(twd && best?.cashSell ? { exchange: { twd, jpyAtCheapestCash: Math.floor(twd / best.cashSell), bank: best.name } } : {}),
    marketMid: r.latestMid ? { date: r.latestMid.date, rate: r.latestMid.rate, note: "Yahoo Finance JPYTWD 市場中價，不是銀行牌價" } : null,
    note: "cashSell＝銀行現金賣出（你去換日幣現鈔付的價格，越低越划算）；cashBuy＝銀行買入（把日幣換回台幣）；spot＝即期（匯款、刷卡用的）。",
    dataTime: iso(r.at),
    source: "台灣銀行、玉山、兆豐、永豐、華南的官網牌價（網站伺服器快取，10 分鐘更新一次）",
    url,
  };
}

// ── 行動電源 ────────────────────────────────────────────────

function powerBank(a: Json) {
  const mah = asNumber(a.mah);
  const volt = asNumber(a.volt) ?? LIMITS.defaultV;
  const whIn = asNumber(a.wh);
  const qty = Math.round(asNumber(a.quantity) ?? 1);
  if (whIn === undefined && mah === undefined) throw new ToolError("要給 wh，或給 mah（電壓 volt 沒寫就用 3.7 V）");
  if (qty < 1 || qty > 20) throw new ToolError("quantity 要在 1～20 之間");
  const wh = whIn ?? whFromMah(mah!, volt);
  if (!(wh > 0) || wh > 10_000) throw new ToolError("容量要是合理的正數（wh 或 mah × volt）");
  if (whIn === undefined && (!(mah! > 0) || !(volt > 0) || volt > 60)) throw new ToolError("mah 與 volt 要是合理的正數");
  const findings = checkPowerBank({ wh, qty });
  return {
    available: true,
    wh: Number(fmtWh(wh)),
    whFrom: whIn !== undefined ? "wh" : `${mah} mAh × ${volt} V ÷ 1000`,
    class: classify(wh),
    classMeaning: "ok＝100 Wh 以下可隨身帶；ask＝100～160 Wh 要先問航空公司；banned＝超過 160 Wh 不能帶",
    worstLevel: worstLevel(findings),
    quantity: qty,
    findings: findings.map((f) => ({ level: f.level, text: f.zh })),
    airlines: AIRLINES.map((al) => ({ airline: al.zh, verdict: airlineVerdict(al, wh), inFlightUse: al.useZh, note: al.noteZh ?? null, source: POWER_BANK_SRC[al.src].url })),
    airlineVerdictMeaning: "ok＝可以；no＝這家官網寫不行；ask＝官網沒寫清楚，要問航空公司",
    rules: "只能手提、不能託運；每人最多 2 顆；機上禁止使用與充電（台灣 2026-04-08、日本 2026-04-24 起）。",
    checkedOn: POWER_BANK_CHECKED,
    source: "日本國土交通省、台灣民航局與各航空公司官網（內建資料，非即時）",
    officialSources: [POWER_BANK_SRC.mlit, POWER_BANK_SRC.caa2026].map((s) => ({ label: s.zh, url: s.url })),
    url: page("/tools/power-bank"),
  };
}

// ── 日本祝日・連假、台灣連假 ─────────────────────────────────

function holidays(a: Json) {
  const thisYear = Number(twDate(Date.now()).slice(0, 4));
  const year = Math.round(asNumber(a.year) ?? thisYear);
  if (!supportedYear(year)) throw new ToolError("year 只支援 2022～2099");
  const tw = hasTwData(year) ? TW_LONG[year] : null;
  return {
    available: true,
    year,
    japanHolidays: holidaysOfYear(year).map((h) => ({ date: h.date, weekday: WEEKDAY_ZH[weekdayOf(h.date)], name: h.name, kind: h.kind })),
    japanLongWeekends: longWeekends(year).map((l) => ({ start: l.start, end: l.end, days: l.days, names: l.names, includesYearEnd: l.yearEnd })),
    japanObon: { ...OBON(year), note: "お盆（約 8/13～16）不是國定假日，但很多公司放假、交通與住宿很擠" },
    taiwanLongWeekends: tw ? tw.map((l) => ({ start: l.start, end: l.end, days: l.days, name: l.name[0] })) : null,
    taiwanNote: tw ? "台灣連假依行政院人事行政總處辦公日曆（3 天以上）" : `台灣 ${year} 年的辦公日曆這裡還沒收錄，只有日本資料`,
    source: "日本：依「国民の祝日に関する法律」計算（內閣府公布日期對照過）；台灣：行政院人事行政總處辦公日曆（內建資料，非即時）",
    officialSources: [CAO_SOURCE, TW_SOURCE],
    url: page("/tools/jp-holidays"),
    leavePlannerUrl: page("/tools/leave-planner"),
  };
}

const str = (description: string) => ({ type: "string", description });
const num = (description: string) => ({ type: "number", description });

export const UTILITY_TOOLS: Tool[] = [
  {
    name: "get_japan_weather",
    title: "日本城市天氣",
    description: `日本 20 個城市（${CITY_LIST}）現在幾度、體感幾度、跟高雄差幾度，加上未來 4 天最高最低溫與穿著建議。例如「福岡今天天氣」。只讀網站快取，沒資料時回 available:false。`,
    inputSchema: { type: "object", properties: { city: str("城市，中文、英文、日文或機場代碼都可以（福岡、Fukuoka、FUK）；不給就列出 20 城現在的天氣") } },
    run: japanWeather,
  },
  {
    name: "airport_distance",
    title: "機場距離與飛行時間",
    description: "兩個機場之間的大圓距離（公里、英里）與粗估飛行時間；台灣⇄日本有直飛的航線另附班次（航空公司、每週幾班、起降時間）。機場用三碼 IATA 代碼，全球約 3,200 個機場。",
    inputSchema: { type: "object", properties: { from: str("出發機場 IATA 代碼，例如 TPE"), to: str("抵達機場 IATA 代碼，例如 FUK") }, required: ["from", "to"] },
    run: airportDistance,
  },
  {
    name: "jr_pass_compare",
    title: "JR Pass 划不划算",
    description:
      "給行程（要搭哪幾段、各幾次、第一趟到最後一趟幾天），算單買、全國 JR Pass、地區周遊券哪個最便宜、差多少。不給 segments 與 preset 會列出可選的區段與常見行程。價格是官方查證過的內建資料。",
    inputSchema: {
      type: "object",
      properties: {
        segments: {
          type: "array",
          description: "要搭的區段，例如 [{\"id\":\"tokyo-kyoto\",\"count\":1}]；id 從不帶參數的呼叫取得",
          items: { type: "object", properties: { id: str("區段 id"), count: num("搭乘次數，預設 1，最多 9") }, required: ["id"] },
        },
        preset: str("改用常見行程：west、golden、kyushu、hokkaido、long（有給 segments 就以 segments 為準）"),
        days: num(`第一趟到最後一趟相隔幾天（含頭尾），1～${MAX_DAYS}，預設 7`),
        nozomi: { type: "boolean", description: "持全國 JR Pass 也要坐のぞみ・みずほ（要加買利用券），預設 false" },
      },
    },
    run: jrPass,
  },
  {
    name: "get_jpy_rate",
    title: "日幣匯率",
    description: "台灣銀行、玉山、兆豐、永豐、華南 5 家的日圓牌價（現金買賣、即期買賣）、現金賣出最低的銀行；給 twd 可以順便算這筆台幣能換多少日圓。只讀網站快取，沒資料時回 available:false。",
    inputSchema: { type: "object", properties: { twd: num("想換的台幣金額（選填）") } },
    run: jpyRate,
  },
  {
    name: "check_power_bank",
    title: "行動電源能不能帶上飛機",
    description: "輸入行動電源的 mAh（與電壓，沒寫用 3.7 V）或直接輸入 Wh，算出幾 Wh、能不能帶上飛機、帶幾顆，以及中華、長榮、星宇、台灣虎航、樂桃、JAL、ANA 各家官網怎麼規定。",
    inputSchema: {
      type: "object",
      properties: { mah: num("容量 mAh，例如 20000"), volt: num("電壓 V，沒寫就用 3.7"), wh: num("容量 Wh（有給就不用 mah）"), quantity: num("要帶幾顆，預設 1") },
    },
    run: powerBank,
  },
  {
    name: "get_holidays",
    title: "日本祝日・台日連假",
    description: "某一年（2022～2099，預設今年）的日本國定假日、振替休日、連假（含黃金週、お盆、年末年始），以及台灣 3 天以上的連假（目前收錄 2027 年），規劃請假與避開人潮用。",
    inputSchema: { type: "object", properties: { year: num("西元年，2022～2099，預設今年") } },
    run: holidays,
  },
];
