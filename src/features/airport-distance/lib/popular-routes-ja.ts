import { hm, roundDist } from "@/features/airport-distance/lib/flight-calc";
import { airlineOf } from "@/features/airport-distance/lib/route-flights";
import { daysLabel, scheduledFlights } from "@/features/airport-distance/lib/air-schedule";
import { fitTitle, rankAirlines, type RouteInfo } from "@/features/airport-distance/lib/popular-routes";
import type { FaqEntry } from "@/shared/registry/faq-sources";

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
  // 2026-12-15：日本の天気ページ拡充に合わせて追加（桃園発のみ）
  YGJ: { label: "米子", name: "米子鬼太郎空港" },
  KMI: { label: "宮崎", name: "宮崎空港（宮崎ブーゲンビリア空港）" },
  HSG: { label: "佐賀", name: "佐賀空港（九州佐賀国際空港）" },
  MYJ: { label: "松山（愛媛）", name: "松山空港" },
  KIJ: { label: "新潟", name: "新潟空港" },
};

const nf = new Intl.NumberFormat("en-US");
const round10 = roundDist; // 距離寫到十位：全站只有 flight-calc 的 roundDist 這一份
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
  /** 「どのくらい」の答え：時刻表があれば時刻表の所要時間、なければ概算（＝time）（2026-12-14） */
  flightTime: string;
  flights: { code: string; airline: string | null; src: "tdx"; weekly: number; dep: string; arr: string; days: string }[];
  /** よくある質問（数字は中文版と同じ計算結果。データのないことは書かない） */
  faq: FaqEntry[];
}

export function routeJa(r: RouteInfo): RouteJa {
  const from = AIRPORT_JA[r.from.code];
  const to = AIRPORT_JA[r.to.code];
  const kmText = nf.format(round10(r.km));
  const miText = nf.format(round10(r.km * MILES_PER_KM));
  const time = `約${hm(r.hours, "ja")}`;
  const s = r.sched;
  const flightTime = s ? `約${hm(s.min / 60, "ja")}` : time;
  const answer = `${withCodeJa(r.from.code)}から${withCodeJa(r.to.code)}までの直線距離は約 ${kmText} km（${miText} マイル）、飛行時間は${s ? "時刻表で" : ""}${flightTime}です。`;
  const zone = "日本と台湾の時差は1時間（日本が1時間進んでいます）。どちらも夏時間はありません。";
  const daysJa = new Map(scheduledFlights(`${r.from.code}-${r.to.code}`).map((x) => [x.code, daysLabel(x.days, "ja")]));
  const flights = r.flights.map((x) => ({ code: x.code, src: x.src, weekly: x.weekly, dep: x.dep, arr: x.arr, days: daysJa.get(x.code) ?? "", airline: airlineOf(x.code, "ja") }));
  const airlineNames = rankAirlines(flights);
  const first = s ? flights.find((x) => x.code === s.first)! : null;
  const last = s ? flights.find((x) => x.code === s.last)! : null;
  // 起飛時刻の範囲：便が少ない（時刻が2つ以下）ときは全部並べる
  const deps = !s ? "" : s.deps.length <= 2 ? s.deps.join("・") : `${s.deps[0]}〜${s.deps.at(-1)}`;
  const noAirline = "航空会社名の対応表なし";
  const f = AIRPORT_JA[r.from.code].label;
  const t = AIRPORT_JA[r.to.code].label;
  const faq: FaqEntry[] = [
    s
      ? { q: `${f}から${t}まで、飛行時間はどのくらいですか？`, a: `時刻表では${flightTime}です${s.other !== null ? `（台湾発は約${hm(s.other / 60, "ja")}）` : ""}。台湾交通部TDXの定期ダイヤから、便名ごとに最も多い離着陸時刻をとり、1時間の時差を引いて中央値を出しています。距離からの概算は${time}（直線約 ${kmText} km、巡航時速800kmに離着陸の30分）。実際は風向き・航路・機材で変わるため、正確な時刻は航空会社の時刻表でご確認ください。` }
      : { q: `${f}から${t}まで、飛行時間はどのくらいですか？`, a: `目安は${time}です。${withCodeJa(r.from.code)}と${withCodeJa(r.to.code)}の直線距離は約 ${kmText} km で、巡航時速800kmに離着陸の30分を足して概算しています。実際は風向き・航路・機材で変わるため、正確な時刻は航空会社の時刻表でご確認ください。` },
    ...(s
      ? [
          {
            q: `${f}から${t}へ、いちばん早い便・遅い便は何時ですか？`,
            a:
              (s.first === s.last
                ? `時刻表にある便名は1つだけです：${first!.code}（${first!.airline ?? noAirline}）、${first!.days} ${first!.dep}発・${first!.arr}着（現地時間）。`
                : `時刻表（現地時間）では、いちばん早いのは${first!.code}（${first!.airline ?? noAirline}）の${first!.dep}発・${first!.arr}着、いちばん遅いのは${last!.code}（${last!.airline ?? noAirline}）の${last!.dep}発・${last!.arr}着です。`) +
              `${s.night ? "22時以降または朝5時前に出発する便もあります。" : ""}便名ごとの時刻と運航曜日は「直行便の航空会社と便名」にあります。ダイヤは季節で変わるため、ご予約の前に航空会社や空港の公式サイトでご確認ください。`,
          },
        ]
      : []),
    {
      q: `${f}から${t}への直行便はありますか？どの航空会社ですか？`,
      a: flights.length
        ? `台湾交通部TDXの定期ダイヤにある直行便は、${airlineNames.join("、")}（${flights.map((x) => x.code).join("、")}）です。出典はページ内の「直行便の航空会社と便名」に書いてあります。ダイヤは季節で変わるため、ご予約の前に航空会社や空港の公式サイトでご確認ください。`
        : `このサイトには${r.from.code}から${r.to.code}への直行便のデータがないため、航空会社は載せていません（不確かなことは書かない方針です）。直行便の有無は、航空会社や空港の公式サイトでご確認ください。`,
    },
    { q: `${f}と${t}の距離は何kmですか？`, a: `2つの空港のあいだの直線（大圏）距離は約 ${kmText} km（${miText} マイル）です。実際の航路は少し迂回するため、これよりやや長くなります。` },
    ...(r.block.out !== null && r.block.back !== null
      ? [{ q: `台湾と日本の往復で、時刻表の所要時間は同じですか？`, a: `時刻表では、台湾から日本が約${hm(r.block.out / 60, "ja")}、日本から台湾が約${hm(r.block.back / 60, "ja")}です（台湾交通部TDXの定期ダイヤ。便名ごとに最も多い離着陸時刻をとり、1時間の時差を引いて、便名間の中央値を出しています）。${r.block.back > r.block.out ? `台湾行きは約${r.block.back - r.block.out}分長くなります。西向きは向かい風になりやすいためで、` : ""}直線距離は同じでも、時刻表の所要時間は同じではありません。` }]
      : []),
    { q: "日本と台湾に時差はありますか？", a: "あります。時差は1時間で、日本が1時間進んでいます。どちらも夏時間はありません。台湾が正午12時のとき、日本は午後1時です。" },
  ];
  return {
    // 2026-12-05 答え先行：タイトルに飛行時間と距離を入れる（数字は routeInfo() と同じ計算）
    // 2026-12-14：検索結果に飛行時間はもう出ている（Google の「飛行時間」カード）→ 時刻表があれば週の便数と出発時刻を入れる
    title: s
      ? fitTitle(32, [
          `${from.label}から${to.label}の飛行時間は${flightTime}｜週${s.weekly}便・${deps}発`,
          `${from.label}から${to.label}の飛行時間は${flightTime}｜${deps}発`,
          `${from.label}から${to.label}の飛行時間は${flightTime}｜直行便 週${s.weekly}便`,
          `${from.label}から${to.label}の飛行時間は${flightTime}`,
        ])
      : `${from.label}から${to.label}の飛行時間は${time}｜距離${kmText}km${r.board ? "・時刻表" : ""}`,
    description: s
      ? `直行便は週${s.weekly}便・${s.airlines}社（${airlineNames.slice(0, 2).join("、")}${s.airlines > 2 ? "など" : ""}）。` +
        (s.first === s.last ? `${first!.dep}発・${first!.arr}着（現地時間）。` : `始発は${first!.dep}発・${first!.arr}着、最終は${last!.dep}発（現地時間）。`) +
        `時刻表の所要時間は${flightTime}${s.other !== null ? `（台湾発は約${hm(s.other / 60, "ja")}）` : ""}。日本が1時間進んでいます。直線約 ${kmText} km。`
      : `${from.label}から${to.label}の飛行時間は${time}、直線距離は約 ${kmText} km（${r.from.code}→${r.to.code}）。日本と台湾の時差は1時間（日本が1時間進んでいます）。` +
      `${airlineNames.length ? `直行便：${airlineNames.slice(0, 2).join("、")}。` : "直行便のデータはありません。"}` +
      `${r.board ? "到着時刻表、" : ""}よくある質問と他の空港との比較もあります。`,
    answer,
    zone,
    time,
    flightTime,
    flights,
    faq,
  };
}
