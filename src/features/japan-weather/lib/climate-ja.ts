import { clothingAdvice } from "@/features/japan-weather/lib/weather";
import { cityMonthInfo, MONTHS, rainSeasonsFor, type CityMonthInfo } from "@/features/japan-weather/lib/fukuoka-climate";
import { JP_WEATHER_CITIES, jpCity, type JpCityId } from "@/shared/registry/weather-cities";

// 日本語版の天気・服装（2026-12-02 日文版第一階段）：数字・区間・判定は中文版（fukuoka-climate.ts、features/japan-weather/lib/weather.ts）と同じものを使い、
// 文章だけを日本語にする。気温の区間を二重に持たないよう、中文の「区分名」「穿著建議の文」をキーにして対応させる
// （climate-ja.test.ts が、全区分・全文言に日本語があることを確認する）。

export const CITY_JA = Object.fromEntries(JP_WEATHER_CITIES.map((c) => [c.id, c.ja])) as Record<JpCityId, string>;

/** weatherLabel()（中国語の一文字天気）→ 日本語 */
export const WEATHER_JA: Record<string, string> = { 晴: "晴れ", 多雲: "晴れ時々くもり", 陰: "くもり", 霧: "霧", 雨: "雨", 雪: "雪", 雷雨: "雷雨", "–": "–" };
export const weatherJa = (label: string) => WEATHER_JA[label] ?? label;

/** clothingAdvice()（気温 → 中国語の一文）の日本語。台湾の人の体感（寒がりめ）で書かれた目安なので、そのまま使う */
export const CLOTHING_JA: Record<string, string> = {
  "短袖、透氣的衣服，注意防曬": "半袖で通気性のよい服。日焼け対策を",
  "短袖或薄長袖": "半袖か薄手の長袖",
  "長袖，帶一件薄外套": "長袖に、薄手の上着を1枚",
  "薄外套或針織衫": "薄手の上着かニット",
  "外套＋長褲，可以帶圍巾": "上着に長ズボン。マフラーがあると安心",
  "厚外套（大衣或羽絨）": "厚手のコート（ウールコートかダウン）",
  "羽絨衣＋保暖內衣、手套": "ダウンに保温インナー、手袋",
};
export const clothingAdviceJa = (temp: number) => {
  const zh = clothingAdvice(temp);
  return CLOTHING_JA[zh] ?? zh;
};

type OutfitJa = { tier: string; summary: string; items: string[] };
/** outfitFor() の区分名（中国語）→ 日本語の服装 */
export const OUTFIT_JA: Record<string, OutfitJa> = {
  冬季重裝: {
    tier: "冬の防寒フル装備",
    summary: "とても寒いので、厚手のコートが必要です。",
    items: ["ダウンジャケットか厚手のコート", "保温インナー＋セーター（室内は暖房が強いので、1枚ずつ脱げる重ね着に）", "マフラー・手袋・ニット帽", "屋内外の温度差が大きいので、脱ぎ着しやすい上着を"],
  },
  "大衣・厚外套": {
    tier: "コート・厚手の上着",
    summary: "やや寒いので、コートか厚手のジャケットにニットを合わせます。",
    items: ["コートか厚手のジャケット", "長袖にニットか薄手のセーター", "朝晩はさらに冷えるので、マフラーが重宝します"],
  },
  "薄外套・長袖": {
    tier: "薄手の上着・長袖",
    summary: "過ごしやすい気温ですが朝晩は涼しいので、長袖に薄手の上着を。",
    items: ["長袖のトップス", "薄手の上着、シャツジャケット、軽いトレンチコートなど", "夜用に1枚持ち、日中は脱げるように"],
  },
  短袖加薄外套: {
    tier: "半袖＋薄手の羽織り",
    summary: "日中はやや暖かく半袖で十分です。室内の冷房や夜用に、薄い1枚を。",
    items: ["半袖か薄手の長袖", "軽い羽織り（室内の冷房・夜用）", "日焼け対策"],
  },
  "夏裝・防曬": {
    tier: "夏服・日焼け対策",
    summary: "とても暑いので、薄手で通気性のよい服、日焼け対策、こまめな水分補給を。",
    items: ["半袖、通気性のよい素材", "帽子・サングラス・日焼け止め", "水筒を持ち、正午ごろは屋外に長くいない"],
  },
};

/** 雨（雪）のひとこと：雨の日が多い、梅雨・台風シーズンにあたる月、雪の日が多い月（梅雨・台風の時期は fukuoka-climate.ts の rainSeasonsFor と共通） */
function rainNoteJa(month: number, rainyDays: number, id: JpCityId, snowDays = 0): string | null {
  const { plum, typhoon } = rainSeasonsFor(id);
  const notes: string[] = [];
  if (plum?.months.includes(month)) notes.push(plum.ja);
  if (typhoon?.months.includes(month)) notes.push(typhoon.ja);
  if (snowDays >= 3) notes.push(`気象庁の平年値で雪の日は月に約 ${snowDays} 日${snowDays >= 10 ? "あり、路面の積雪・凍結に注意。滑りにくい靴底を" : ""}`);
  if (rainyDays >= 15) notes.push(`1か月に平均 ${rainyDays} 日、雨が降ります（日降水量1mm以上）。折りたたみ傘か軽いレインコートを`);
  else if (rainyDays >= 11) notes.push(`1か月に平均約 ${rainyDays} 日、雨が降るので、バッグに折りたたみ傘を入れておくと安心です`);
  return notes.length ? `${notes.join("。")}。` : null;
}

export interface CityMonthInfoJa extends Omit<CityMonthInfo, "outfit"> {
  outfit: OutfitJa;
}

/** 福岡・大阪・東京の月別ページ（日本語）。数字は中国語版と同じ cityMonthInfo() の値 */
export function cityMonthInfoJa(id: JpCityId, month: number): CityMonthInfoJa | null {
  const zh = cityMonthInfo(id, month);
  if (!zh) return null;
  const outfit = OUTFIT_JA[zh.outfit.tier];
  if (!outfit) throw new Error(`服装区分「${zh.outfit.tier}」の日本語がありません`);
  const { city: c, kaohsiung: k } = zh;
  const name = CITY_JA[id];
  // 中国語版と同じ条件（日中の差が2度未満なら「差なし」）
  const highGap = Math.round((k.high - c.high) * 10) / 10;
  const lowGap = Math.round((k.low - c.low) * 10) / 10;
  const vs = highGap >= 2 ? `高雄（台湾）より、日中で約 ${Math.round(highGap)} 度、朝晩で約 ${Math.round(Math.max(lowGap, 0))} 度低めです。` : "高雄（台湾）とほぼ同じ気温です。";
  // 福岡は「博多 天気 服装」で検索されるので、タイトルと description に「博多」を添える（本文の answer は e2e が見ているので変えない）
  const shown = id === "fk" ? "福岡（博多）" : name;
  const answer = `${name}の${month}月は、平均気温が最低 ${c.low}°C・最高 ${c.high}°C。服装は「${outfit.tier}」が目安です。${outfit.summary}台湾からお越しの方は、${vs}`;
  return {
    ...zh,
    outfit,
    rainNote: rainNoteJa(month, c.rainyDays, id, c.snowDays),
    // 2026-12-14：検索語は「<都市> <N>月 気温」「<都市> <N>月 天気」の語順なので、都市名→月→「天気・気温と服装」の順にし、平均気温の数字をタイトルに残す（雨の日数は description へ）
    title: `${shown} ${month}月の天気・気温と服装｜平均${c.low}〜${c.high}°C`,
    // description は答えの一文（気温の数字＋服装の目安）＋雨の日数＋出典。ページ本文の answer より短く
    description: `${shown}の${month}月の気温は、平均で最低${c.low}°C・最高${c.high}°C。服装は「${outfit.tier}」が目安で、雨や雪の日は約${Math.round(c.rainyDays)}日です。${jpCity(id).data === "jma" ? "気象庁の平年値（予報ではありません）。" : "過去10年の平均値（予報ではありません）。"}`,
    answer,
  };
}

/** 城市頁 description 用：年間でいちばん寒い月の最低気温と、いちばん暑い月の最高気温（月別の平年値から計算。数字は月ページと同じ） */
export function cityYearRangeJa(id: JpCityId): { coldMonth: number; coldLow: number; hotMonth: number; hotHigh: number } {
  const rows = MONTHS.map((m) => ({ m, c: cityMonthInfo(id, m)!.city }));
  const cold = rows.reduce((a, b) => (b.c.low < a.c.low ? b : a));
  const hot = rows.reduce((a, b) => (b.c.high > a.c.high ? b : a));
  return { coldMonth: cold.m, coldLow: cold.c.low, hotMonth: hot.m, hotHigh: hot.c.high };
}

export { MONTHS };
