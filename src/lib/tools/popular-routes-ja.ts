import { hm } from "@/lib/tools/flight-calc";
import { airlineOf, type RouteFlight } from "@/lib/tools/route-flights";
import type { RouteInfo } from "@/lib/tools/popular-routes";
import type { FaqEntry } from "@/lib/content/tool-faq";

// 熱門航線頁の日本語版（2026-12-02 日文版第一階段）。日本の空港から台湾の空港へ向かう「回程」35 路線だけ日文版がある
// （日本人が「福岡 台北 飛行時間」のように検索するのは日本発のほう）。距離・時間・時差は popular-routes.ts の同じ計算結果を使い、
// 文章だけを日本語にする（数字を二重に持たない）。

export const AIRPORT_JA: Record<string, { label: string; name: string }> = {
  TPE: { label: "台北（桃園）", name: "桃園国際空港" },
  TSA: { label: "台北（松山）", name: "松山空港" },
  KHH: { label: "高雄", name: "高雄国際空港（小港）" },
  RMQ: { label: "台中", name: "台中空港" },
  TNN: { label: "台南", name: "台南空港" },
  FUK: { label: "福岡", name: "福岡空港" },
  NRT: { label: "東京（成田）", name: "成田国際空港" },
  HND: { label: "東京（羽田）", name: "羽田空港" },
  KIX: { label: "大阪（関西）", name: "関西国際空港" },
  NGO: { label: "名古屋", name: "中部国際空港（セントレア）" },
  CTS: { label: "札幌（新千歳）", name: "新千歳空港" },
  OKA: { label: "沖縄（那覇）", name: "那覇空港" },
  // 2026-12-02：機場距離擴充的日本地方機場（只有桃園出發），日本側の正式名称
  SDJ: { label: "仙台", name: "仙台空港" },
  HIJ: { label: "広島", name: "広島空港" },
  KMJ: { label: "熊本", name: "熊本空港（阿蘇くまもと空港）" },
  KOJ: { label: "鹿児島", name: "鹿児島空港" },
  KMQ: { label: "小松（金沢）", name: "小松空港" },
  OKJ: { label: "岡山", name: "岡山空港" },
  TAK: { label: "高松", name: "高松空港" },
  HKD: { label: "函館", name: "函館空港" },
  AKJ: { label: "旭川", name: "旭川空港" },
  TOY: { label: "富山", name: "富山空港" },
};

const nf = new Intl.NumberFormat("en-US");
const round10 = (n: number) => Math.round(n / 10) * 10;
const MILES_PER_KM = 1 / 1.609344;

/** 「福岡（FUK）」「台北（桃園、TPE）」：括弧がすでにあればコードを同じ括弧の中へ */
export const withCodeJa = (code: string) => {
  const l = AIRPORT_JA[code].label;
  return l.includes("（") ? l.replace("）", `、${code}）`) : `${l}（${code}）`;
};

export interface RouteJa {
  title: string;
  description: string;
  answer: string;
  zone: string;
  time: string;
  flights: { code: string; airline: string | null; src: RouteFlight["src"] }[];
  /** よくある質問（数字は中文版と同じ計算結果。データのないことは書かない） */
  faq: FaqEntry[];
}

export function routeJa(r: RouteInfo): RouteJa {
  const from = AIRPORT_JA[r.from.code];
  const to = AIRPORT_JA[r.to.code];
  const kmText = nf.format(round10(r.km));
  const miText = nf.format(round10(r.km * MILES_PER_KM));
  const time = `約${hm(r.hours, "ja")}`;
  const answer = `${withCodeJa(r.from.code)}から${withCodeJa(r.to.code)}までの直線距離は約 ${kmText} km（${miText} マイル）、飛行時間は${time}です。`;
  const zone = "日本は台湾より1時間早い時刻です（どちらも夏時間はありません）";
  const flights = r.flights.map((x) => ({ code: x.code, src: x.src, airline: airlineOf(x.code, "ja") }));
  const airlineNames = [...new Set(flights.map((x) => x.airline).filter(Boolean))] as string[];
  const flightText = flights.length
    ? `${r.board ? "高雄（小港）空港の運航情報に記録された直行便" : "直行便の記録"}：${airlineNames.join("、")}（${flights.map((x) => x.code).join("、")}）${r.board ? "。到着時刻の時刻表つき" : ""}。`
    : "このサイトには、この路線の直行便のデータがありません。";
  const f = AIRPORT_JA[r.from.code].label;
  const t = AIRPORT_JA[r.to.code].label;
  const faq: FaqEntry[] = [
    { q: `${f}から${t}まで、飛行時間はどのくらいですか？`, a: `目安は${time}です。${withCodeJa(r.from.code)}と${withCodeJa(r.to.code)}の直線距離は約 ${kmText} km で、巡航時速800kmに離着陸の30分を足して概算しています。実際は風向き・航路・機材で変わるため、正確な時刻は航空会社の時刻表でご確認ください。` },
    { q: `${f}と${t}の距離は何kmですか？`, a: `2つの空港のあいだの直線（大圏）距離は約 ${kmText} km（${miText} マイル）です。実際の航路は少し迂回するため、これよりやや長くなります。` },
    {
      q: `${f}から${t}への直行便はありますか？どの航空会社ですか？`,
      a: flights.length
        ? `このサイトに記録のある直行便は、${airlineNames.join("、")}（${flights.map((x) => x.code).join("、")}）です。出典はページ内の「直行便の航空会社と便名」に書いてあります。ダイヤは季節で変わるため、ご予約の前に航空会社や空港の公式サイトでご確認ください。`
        : `このサイトには${r.from.code}から${r.to.code}への直行便のデータがないため、航空会社は載せていません（不確かなことは書かない方針です）。直行便の有無は、航空会社や空港の公式サイトでご確認ください。`,
    },
    { q: "日本と台湾に時差はありますか？", a: "あります。日本は台湾より1時間早く、どちらも夏時間はありません。台湾が正午12時のとき、日本は午後1時です。" },
  ];
  return {
    title: r.board
      ? `${from.label}から${to.label}の直行便 時刻表・飛行時間と距離`
      : `${from.label}から${to.label}までの飛行時間は？距離は約 ${kmText} km、${time}${flights.length ? "、直行便の航空会社" : ""}`,
    description: `${answer}${zone}。${flightText}所要時間は時速800kmに離着陸の30分を足した概算で、実際は風向きや航路で変わります。`,
    answer,
    zone,
    time,
    flights,
    faq,
  };
}
