import { cityMonthData } from "@/features/japan-weather/lib/fukuoka-climate";
import { CITY_JA, clothingAdviceJa } from "@/features/japan-weather/lib/climate-ja";
import type { JpCityId } from "@/shared/registry/weather-cities";

// 日本語版だけの「気温別の服装」「衣替え」ガイド（2026-12-12、Search Console の日本語クエリ：「今日の服装」「N度 服装」「衣替え いつ」）。
// 気温の区間は weather.ts の clothingAdvice() と同じ（区間の下限が合っているかは outfit-guide-ja.test.ts が確認する）。
// 服装の文は clothingAdviceJa() をそのまま使い、区間ごとに別の文を二重に持たない。衣替えの時期は各都市の月平均最高気温から計算する。

export interface OutfitBandJa {
  /** この区間の下限（clothingAdvice の境目） */
  min: number;
  range: string;
  /** 月ごとの帯に載せる短い呼び名 */
  short: string;
  text: string;
}

const DEFS: { min: number; range: string; short: string }[] = [
  { min: 28, range: "28°C以上", short: "夏服" },
  { min: 23, range: "23〜27°C", short: "半袖" },
  { min: 18, range: "18〜22°C", short: "長袖" },
  { min: 13, range: "13〜17°C", short: "薄上着" },
  { min: 8, range: "8〜12°C", short: "上着" },
  { min: 3, range: "3〜7°C", short: "コート" },
  { min: -Infinity, range: "2°C以下", short: "ダウン" },
];

/** 暑い順。text は clothingAdviceJa()（日々の予報の服装と同じ文） */
export const OUTFIT_BANDS_JA: OutfitBandJa[] = DEFS.map((d) => ({ ...d, text: clothingAdviceJa(Number.isFinite(d.min) ? d.min : 0) }));

/** 気温 → OUTFIT_BANDS_JA の添字（0＝いちばん暑い区間） */
export const bandIndexJa = (temp: number) => {
  const i = DEFS.findIndex((d) => temp >= d.min);
  return i < 0 ? DEFS.length - 1 : i;
};

export interface KoromogaeJa {
  name: string;
  /** 月ごとの平均最高気温と、その区間 */
  months: { month: number; high: number; band: number }[];
  /** 夏服（半袖）へ：月の平均最高が 23°C 以上になる最初の月 */
  summer: number | null;
  /** 秋物（長袖＋薄手の上着）へ：ピーク後に 23°C を下回る最初の月 */
  autumn: number | null;
  /** 冬物（ニット・上着）へ：ピーク後に 18°C を下回る最初の月 */
  winter: number | null;
  /** コート：ピーク後に 13°C を下回る最初の月 */
  coat: number | null;
  /** 1年でいちばん寒い月とその平均最高気温（冬物がいらない都市の説明用） */
  coldest: { month: number; high: number };
}

export function koromogaeJa(id: JpCityId): KoromogaeJa {
  const data = cityMonthData(id);
  const highs = data.map((m) => m.high);
  const peak = highs.indexOf(Math.max(...highs));
  const firstAfterPeak = (limit: number) => {
    for (let i = peak + 1; i < 12; i++) if (highs[i] < limit) return i + 1;
    return null;
  };
  const si = highs.findIndex((h, i) => i <= peak && h >= 23);
  const cold = highs.indexOf(Math.min(...highs));
  return {
    name: CITY_JA[id],
    months: highs.map((high, i) => ({ month: i + 1, high, band: bandIndexJa(high) })),
    summer: si < 0 ? null : si + 1,
    autumn: firstAfterPeak(23),
    winter: firstAfterPeak(18),
    coat: firstAfterPeak(13),
    coldest: { month: cold + 1, high: highs[cold] },
  };
}

/** 「N度のとき何を着る？」の答え（5度刻み）。FAQ 用 */
export const degreeAnswersJa = (temps: number[]) => temps.map((t) => `${t}°Cは${clothingAdviceJa(t)}`).join("。") + "。";
