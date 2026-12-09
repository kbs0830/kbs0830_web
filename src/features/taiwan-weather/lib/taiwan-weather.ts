import type { Route } from "next";
import type { FaqItem, FaqSource } from "@/shared/registry/faq-sources";
import normals from "@/features/taiwan-weather/data/taiwan-normals.json";
import { cityMonthData, MONTHS, outfitFor } from "@/features/japan-weather/lib/fukuoka-climate";
import { OUTFIT_JA } from "@/features/japan-weather/lib/climate-ja";
import { routeInfo } from "@/features/airport-distance/lib/popular-routes";
import { AIRPORT_JA, routeJa } from "@/features/airport-distance/lib/popular-routes-ja";
import { twCity, type TwCityId } from "@/shared/registry/taiwan-cities";
import type { Locale } from "@/shared/i18n/config";

// 台灣（台北・台中・高雄）的天氣與服裝（2026-12-08，日文版需求：「要來台灣的日本人看」）。
// 日本城市的頁面是中文／英文／日文三語；台灣這三城的中文版跟日文版一起做（網站的語言切換、hreflang 都假設有中文對應頁），沒有英文版。
// 每月數字：交通部中央氣象署「氣候統計 月平均」1991～2020（taiwan-normals.json，2026-12-08 從氣象署頁面抄下並逐月加總對過年總量）。
// 跟東京比：東京用 climate-data.json（Open-Meteo 近 10 年平均）——兩邊資料來源、年份不同，頁面上有註明，只拿來看「大概差幾度」。
// 降水日數的門檻是氣象署自己的定義（不一定等於日本氣象庁的「1 mm 以上」），所以頁面不拿它跟日本城市的雨天數直接比。

export { TW_CITIES, TW_CITY_IDS, twCity, twCityBySlug, type TwCity, type TwCityId } from "@/shared/registry/taiwan-cities";

export const CWA_SOURCE: FaqSource = {
  label: "交通部中央氣象署：氣候統計「月平均」（1991～2020）",
  labelEn: "Central Weather Administration (Taiwan): monthly climate normals, 1991–2020",
  labelJa: "台湾・交通部中央気象署：気候統計「月平均」（1991〜2020年）",
  url: normals.urls.high,
};

export interface TwMonth {
  high: number;
  low: number;
  /** 月降水量 mm */
  precip: number;
  /** 降水日數（氣象署的定義） */
  rainyDays: number;
}

export const twMonths = (id: TwCityId): TwMonth[] => {
  const c = normals.cities[id];
  return MONTHS.map((m) => ({ high: c.high[m - 1], low: c.low[m - 1], precip: c.precip[m - 1], rainyDays: c.precipDays[m - 1] }));
};

const r1 = (n: number) => Math.round(n * 10) / 10;

/** 東京の同じ月（日本人読者の基準）：最高・最低の差（台灣 − 東京） */
export function vsTokyo(id: TwCityId, month: number) {
  const t = cityMonthData("tokyo")[month - 1];
  const c = twMonths(id)[month - 1];
  return { tokyo: t, highGap: r1(c.high - t.high), lowGap: r1(c.low - t.low) };
}

const gapJa = (g: number, what: string) => (Math.abs(g) < 1 ? `${what}は東京とほぼ同じ` : `${what}は東京より約${Math.round(Math.abs(g))}°C${g > 0 ? "高い" : "低い"}`);
const gapZh = (g: number, what: string) => (Math.abs(g) < 1 ? `${what}跟東京差不多` : `${what}比東京${g > 0 ? "高" : "低"}約 ${Math.round(Math.abs(g))}°C`);

/** 雨・颱風的提醒（颱風 7～9 月、梅雨 5～6 月是氣象署的說法；其餘是從每月資料算出的） */
export function twRainNote(id: TwCityId, month: number, locale: Locale): string | null {
  const ja = locale === "ja";
  const c = twMonths(id)[month - 1];
  const notes: string[] = [];
  if (month === 5 || month === 6) notes.push(ja ? "5〜6月は梅雨（台湾でも「梅雨」と呼ばれる長雨の時期）で、急な強い雨も増えます" : "5～6 月是梅雨季，常有長時間的雨與突然的豪雨");
  if (month >= 7 && month <= 9) notes.push(ja ? "7〜9月は台風シーズンです。飛行機や高鉄（台湾新幹線）が止まることもあるので、出発前に天気予報を確認してください" : "7～9 月是颱風季，班機與交通可能受影響，出發前看一下預報");
  if (c.precip >= 300) notes.push(ja ? `月間の雨量は平年で約${Math.round(c.precip)}mmと多く、傘は必須です` : `平均月雨量約 ${Math.round(c.precip)} mm，一定要帶傘`);
  else if (c.rainyDays >= 13) notes.push(ja ? `雨の日が平均${c.rainyDays}日（台湾の中央気象署の基準）と多めなので、折りたたみ傘があると安心です` : `平均有 ${c.rainyDays} 天下雨，包包放一把摺疊傘比較安心`);
  else if (c.rainyDays <= 5) notes.push(ja ? `雨はとても少なく（平均${c.rainyDays}日）、ほとんど傘がいらない乾季です` : `雨很少（平均 ${c.rainyDays} 天），幾乎不用帶傘`);
  return notes.length ? (ja ? `${notes.join("。")}。` : `${notes.join("；")}。`) : null;
}

export interface TwMonthInfo {
  month: number;
  city: TwMonth;
  outfit: ReturnType<typeof outfitFor>;
  outfitJa: (typeof OUTFIT_JA)[string];
  rainNote: string | null;
  highGap: number;
  lowGap: number;
  tokyo: { high: number; low: number };
  title: string;
  description: string;
  answer: string;
}

export function twMonthInfo(id: TwCityId, month: number, locale: Locale): TwMonthInfo | null {
  if (!MONTHS.includes(month)) return null;
  const ja = locale === "ja";
  const c = twMonths(id)[month - 1];
  const name = ja ? twCity(id).ja : twCity(id).zh;
  const outfit = outfitFor(c.high, c.low);
  const oj = OUTFIT_JA[outfit.tier];
  const g = vsTokyo(id, month);
  const answer = ja
    ? `${name}の${month}月は、平均最低 ${c.low}°C・平均最高 ${c.high}°C。服装は「${oj.tier}」が目安です。${oj.summary}${gapJa(g.highGap, "日中の最高気温")}（東京の${month}月は平均最低 ${g.tokyo.low}°C・平均最高 ${g.tokyo.high}°C）。`
    : `${name} ${month} 月平均最低 ${c.low}°C、最高 ${c.high}°C，穿「${outfit.tier}」：${outfit.summary}${gapZh(g.highGap, "白天最高溫")}（東京 ${month} 月平均 ${g.tokyo.low}～${g.tokyo.high}°C）。`;
  return {
    month,
    city: c,
    outfit,
    outfitJa: oj,
    rainNote: twRainNote(id, month, locale),
    highGap: g.highGap,
    lowGap: g.lowGap,
    tokyo: g.tokyo,
    answer,
    // 標題照日文／中文搜尋的寫法：「<月>月の台北の天気と服装」「<月> 月台北天氣與穿著」，數字從資料算
    title: ja ? `${name}の${month}月の天気と服装｜平均 ${c.low}〜${c.high}°C・東京との差` : `${month} 月${name}天氣與穿著｜平均 ${c.low}～${c.high}°C、下雨 ${Math.round(c.rainyDays)} 天`,
    description: ja
      ? `${answer}台湾の中央気象署の平年値（1991〜2020年）で、予報ではありません。`
      : `${answer}交通部中央氣象署 1991～2020 年平年值，不是預報。`,
  };
}

/** 「幾月去最舒服」：日本城市同一組門檻（平均最高 17～27°C、最低 ≥ 5°C、雨天不多）。台灣雨天門檻另算——降水日數的定義不同，改用月雨量 < 200 mm */
export const TW_COMFORT = { highMin: 17, highMax: 29, lowMin: 5, precipMax: 200 } as const;

export function twBestMonths(id: TwCityId): number[] {
  const ms = twMonths(id);
  return MONTHS.filter((m) => {
    const c = ms[m - 1];
    return c.high >= TW_COMFORT.highMin && c.high < TW_COMFORT.highMax && c.low >= TW_COMFORT.lowMin && c.precip < TW_COMFORT.precipMax;
  });
}

const fmtMonths = (ms: number[], ja: boolean) => {
  const runs: [number, number][] = [];
  for (const m of ms) {
    const last = runs.at(-1);
    if (last && last[1] === m - 1) last[1] = m;
    else runs.push([m, m]);
  }
  return runs.map(([a, b]) => (ja ? (a === b ? `${a}月` : `${a}〜${b}月`) : a === b ? `${a} 月` : `${a}～${b} 月`)).join("、");
};
export { fmtMonths as twFmtMonths };

/** 這座城市最冷、最熱、雨最多的月份（從資料算） */
export function twExtremes(id: TwCityId) {
  const ms = twMonths(id);
  const pick = (f: (m: TwMonth) => number, dir: 1 | -1) => MONTHS.reduce((a, b) => (dir * (f(ms[b - 1]) - f(ms[a - 1])) > 0 ? b : a));
  const cold = pick((m) => m.low, -1);
  const hot = pick((m) => m.high, 1);
  const wet = pick((m) => m.precip, 1);
  return { cold, hot, wet, coldLow: ms[cold - 1].low, hotHigh: ms[hot - 1].high, wetMm: Math.round(ms[wet - 1].precip) };
}

// ── 從日本飛過來（日文頁：日本人用；連到日本發的機場距離頁） ──

export interface TwFlightLink {
  slug: string;
  label: string;
  time: string;
}

/** 日本の主要空港 → この都市の空港（日文版の「機場距離」頁があるものだけ）。最大 4 本 */
export function flightsFromJapan(id: TwCityId, limit = 4): TwFlightLink[] {
  const out: TwFlightLink[] = [];
  for (const jp of ["NRT", "KIX", "FUK", "NGO", "CTS", "OKA", "HND"]) {
    for (const tw of twCity(id).airports) {
      const slug = `${jp.toLowerCase()}-${tw.toLowerCase()}`;
      const r = routeInfo(slug);
      if (!r) continue;
      out.push({ slug, label: `${AIRPORT_JA[jp].label}から${AIRPORT_JA[tw].label}`, time: routeJa(r).time });
      break;
    }
    if (out.length >= limit) break;
  }
  return out;
}

export const twMonthHref = (id: TwCityId, m: number) => `/tools/${twCity(id).slug}/${m}` as Route;

// ── FAQ（FAQPage JSON-LD、llms.txt、Markdown 版共用；中文 q/a＋日文 qJa/aJa） ──

export function twCityFaq(id: TwCityId): FaqItem[] {
  const c = twCity(id);
  const ex = twExtremes(id);
  const best = twBestMonths(id);
  const dec = twMonthInfo(id, 12, "zh-Hant")!;
  const decJa = twMonthInfo(id, 12, "ja")!;
  const jul = twMonthInfo(id, 7, "zh-Hant")!;
  const julJa = twMonthInfo(id, 7, "ja")!;
  return [
    {
      q: `${c.zh}現在幾度？要穿什麼？`,
      a: `工具即時顯示${c.zh}現在的氣溫、體感溫度與接下來幾天的最高、最低溫，並依氣溫給白天與早晚的穿著建議。`,
      qJa: `${c.ja}は今何度？何を着ればいい？`,
      aJa: `${c.ja}の今の気温・体感温度と、これから数日の最高・最低気温に合わせた服装の目安を表示します。東京の今の気温との差もひと目で分かります。`,
      source: CWA_SOURCE,
    },
    {
      q: `${c.zh}幾月去最舒服？`,
      a: best.length
        ? `${c.zh}氣溫較舒服（平均最高 ${TW_COMFORT.highMin}～${TW_COMFORT.highMax}°C、最低不低於 ${TW_COMFORT.lowMin}°C、月雨量 ${TW_COMFORT.precipMax} mm 以下）的月份是 ${fmtMonths(best, false)}（依氣象署 1991～2020 年平年值算出）。最冷是 ${ex.cold} 月（平均最低 ${ex.coldLow}°C），最熱是 ${ex.hot} 月（平均最高 ${ex.hotHigh}°C），雨最多是 ${ex.wet} 月（約 ${ex.wetMm} mm）。`
        : `${c.zh}沒有哪個月同時符合「不冷不熱、雨又不多」，要依想做的事挑月份。`,
      qJa: `${c.ja}は何月に行くのがいい？`,
      aJa: best.length
        ? `${c.ja}で過ごしやすい月（日最高の平均が${TW_COMFORT.highMin}〜${TW_COMFORT.highMax}°C、日最低が${TW_COMFORT.lowMin}°C以上、月間雨量${TW_COMFORT.precipMax}mm未満）は ${fmtMonths(best, true)} です（台湾の中央気象署の平年値 1991〜2020年から計算）。いちばん寒いのは${ex.cold}月（平均最低 ${ex.coldLow}°C）、いちばん暑いのは${ex.hot}月（平均最高 ${ex.hotHigh}°C）、雨がいちばん多いのは${ex.wet}月（約${ex.wetMm}mm）です。`
        : `${c.ja}には「暑くも寒くもなく雨も少ない」月がないので、やりたいことに合わせて月を選んでください。`,
      source: CWA_SOURCE,
    },
    {
      q: `${c.zh} 12 月會冷嗎？穿什麼？`,
      a: `${c.zh} 12 月平均最低 ${dec.city.low}°C、最高 ${dec.city.high}°C，建議穿「${dec.outfit.tier}」：${dec.outfit.summary}${dec.rainNote ?? ""}`,
      qJa: `${c.ja}の12月は寒い？何を着る？`,
      aJa: `${c.ja}の12月は平均最低 ${decJa.city.low}°C、平均最高 ${decJa.city.high}°C。目安は「${decJa.outfitJa.tier}」：${decJa.outfitJa.summary}${decJa.rainNote ?? ""}`,
      source: CWA_SOURCE,
    },
    {
      q: `${c.zh} 7 月很熱嗎？颱風怎麼辦？`,
      a: `${c.zh} 7 月平均最高 ${jul.city.high}°C、最低 ${jul.city.low}°C，建議穿「${jul.outfit.tier}」。${jul.rainNote ?? ""}`,
      qJa: `${c.ja}の7月は暑い？台風が心配…`,
      aJa: `${c.ja}の7月は平均最高 ${julJa.city.high}°C、平均最低 ${julJa.city.low}°C。目安は「${julJa.outfitJa.tier}」。${julJa.rainNote ?? ""}`,
      source: CWA_SOURCE,
    },
    {
      q: `${c.zh}每月氣溫的數字從哪來？`,
      a: `來自交通部中央氣象署「氣候統計」的 ${c.station}測站 1991～2020 年月平均（平均最高溫、平均最低溫、月降水量、降水日數）。現在的溫度與預報來自 Open-Meteo；跟東京比的數字用 Open-Meteo 近 10 年平均，兩邊年份不同，只適合看大概差幾度。`,
      qJa: `${c.ja}の月ごとの気温はどこのデータ？`,
      aJa: `台湾の中央気象署「気候統計」の${c.ja}観測所の1991〜2020年の月平均（平均最高気温・平均最低気温・月間雨量・降水日数）です。現在の気温と予報は Open-Meteo から取得しています。東京との比較は Open-Meteo の過去10年平均を使っているため、年代が異なり、おおよその差を見る目安です。`,
      source: CWA_SOURCE,
    },
  ];
}
