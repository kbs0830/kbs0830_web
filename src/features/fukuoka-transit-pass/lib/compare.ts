import {
  BUS_DAY_YEN,
  DAZAIFU_ONEWAY_YEN,
  FTCP_CITY_YEN,
  FTCP_DAZAIFU_YEN,
  FTCP_FACILITIES,
  SUBWAY_DAY_YEN,
  SUBWAY_ZONES,
  TOUCH_CAP_YEN,
  type FacilityId,
  type ZoneCounts,
} from "@/features/fukuoka-transit-pass/data/fares";

// 福岡市內一天的交通票券划算判斷（純函式、有單元測試）。
// 輸入是「今天搭幾趟」，輸出是每種票的一日總花費＋跟單買的差。價格全在 data/fares.ts（每個附官方出處與查證日）。

export const MAX_RIDES = 30;
export const MAX_BUS_FARE = 2000;

export interface Trip {
  /** 地下鐵各區間搭幾趟（1区〜4区） */
  zones: ZoneCounts;
  /** 西鉄バス（福岡市內）搭幾趟、每趟票價（使用者自己填：巴士依距離計價，沒有官方單一數字） */
  busRides: number;
  busFare: number;
  /** 太宰府往返（西鉄電車 天神〜太宰府，一天一次來回） */
  dazaifu: boolean;
  /** 能用觸碰支付（Visa／Mastercard／JCB 等卡或手機，同一張卡同一個媒體） */
  touch: boolean;
  /** 外國人短期停留（有護照）＝買得到 FUKUOKA TOURIST CITY PASS */
  tourist: boolean;
  /** 會去的 FTCP 折扣設施 */
  facilities: readonly FacilityId[];
}

export type TicketId = "single" | "touch" | "subway-day" | "bus-day" | "ftcp";

export interface Part {
  label: string;
  yen: number;
}

export interface Option {
  id: TicketId;
  name: string;
  total: number;
  /** 比單買多（正）或少（負）幾円 */
  diff: number;
  parts: Part[];
  /** 這張票在目前設定下的提醒（例：有觸碰支付就不必買一日券）；沒有就不寫 */
  note?: string;
}

export interface Comparison {
  /** 這個行程單買要花多少（基準） */
  baseline: number;
  /** 由便宜到貴（同價時照單買→觸碰→地下鐵券→巴士券→FTCP 的順序，單買排最前＝同價建議單買） */
  options: Option[];
  best: Option;
  /** 跟單買剛好同價、而且是最低價的非單買選項（不為 null＝剛好打平，建議單買） */
  tiedWith: Option | null;
  subwayFare: number;
  /** 地下鐵單買到上限（640）還差幾円；已超過是 0 */
  toCap: number;
  /** 超過上限幾円（沒超過 0） */
  overCap: number;
}

const clampInt = (n: number, max: number) => (Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n))) : 0);

export const emptyTrip = (): Trip => ({ zones: [0, 0, 0, 0], busRides: 0, busFare: 0, dazaifu: false, touch: true, tourist: true, facilities: [] });

export const subwayFare = (zones: ZoneCounts): number => zones.reduce((sum, n, i) => sum + clampInt(n, MAX_RIDES) * SUBWAY_ZONES[i].yen, 0);

export const ftcpSaving = (ids: readonly FacilityId[]): number => {
  const seen = new Set(ids);
  return FTCP_FACILITIES.filter((f) => seen.has(f.id)).reduce((sum, f) => sum + (f.normal - f.off), 0);
};

const ORDER: TicketId[] = ["single", "touch", "subway-day", "bus-day", "ftcp"];

export function compare(input: Trip): Comparison {
  const zones = input.zones.map((n) => clampInt(n, MAX_RIDES)) as unknown as ZoneCounts;
  const busRides = clampInt(input.busRides, MAX_RIDES);
  const busFare = clampInt(input.busFare, MAX_BUS_FARE);
  const subway = subwayFare(zones);
  const subwayRides = zones.reduce((a, b) => a + b, 0);
  const bus = busRides * busFare;
  const dz = input.dazaifu ? DAZAIFU_ONEWAY_YEN * 2 : 0;
  const baseline = subway + bus + dz;

  const rest = (parts: Part[]): Part[] => [
    ...parts,
    ...(bus > 0 ? [{ label: `巴士單買 ${busRides} 趟`, yen: bus }] : []),
    ...(dz > 0 ? [{ label: "太宰府電車來回", yen: dz }] : []),
  ];

  const raw: { id: TicketId; name: string; parts: Part[]; note?: string }[] = [
    {
      id: "single",
      name: "每趟單買",
      parts: [...(subway > 0 ? [{ label: `地下鐵單買 ${subwayRides} 趟`, yen: subway }] : []), ...(bus > 0 ? [{ label: `巴士單買 ${busRides} 趟`, yen: bus }] : []), ...(dz > 0 ? [{ label: "太宰府電車來回", yen: dz }] : [])],
    },
  ];
  // 地下鐵：有觸碰支付就列每日封頂（沒到封頂照實付）；1 日乘車券「一律列出」（2026-12-12：為一日券搜尋進來的人，預設清單要看得到它；
  // 有觸碰支付時多寫一行說明「用不到它」，不是把它藏起來）。只有真的搭地下鐵才有意義
  if (subwayRides > 0) {
    if (input.touch) raw.push({ id: "touch", name: "觸碰支付（每日封頂 640）", parts: rest([{ label: subway > TOUCH_CAP_YEN ? "地下鐵觸碰（封頂）" : "地下鐵觸碰（未達封頂）", yen: Math.min(subway, TOUCH_CAP_YEN) }]) });
    raw.push({
      id: "subway-day",
      name: "地下鐵 1 日乘車券",
      parts: rest([{ label: "地下鐵 1日乗車券", yen: SUBWAY_DAY_YEN }]),
      note: input.touch ? "用觸碰支付就不必買：封頂一樣 640，沒搭滿還更便宜" : undefined,
    });
  }
  // 巴士一日券：只有真的搭巴士才有意義；不含地下鐵與電車。地下鐵那份用「封頂／單買取便宜」（沒到 640 就單買，超過就封頂或買一日券）
  if (busRides > 0) {
    const sub = Math.min(subway, TOUCH_CAP_YEN);
    raw.push({
      id: "bus-day",
      name: "西鐵市內巴士 1 日券",
      parts: [{ label: "福岡市內1日フリー乗車券", yen: BUS_DAY_YEN }, ...(sub > 0 ? [{ label: subway > TOUCH_CAP_YEN ? (input.touch ? "地下鐵觸碰（封頂）" : "地下鐵 1日乗車券") : `地下鐵單買 ${subwayRides} 趟`, yen: sub }] : []), ...(dz > 0 ? [{ label: "太宰府電車來回", yen: dz }] : [])],
    });
  }
  // FTCP：外國觀光客限定。去太宰府要買含太宰府的那張（市內版不含西鐵電車去太宰府）
  if (input.tourist && baseline > 0) {
    const saving = ftcpSaving(input.facilities);
    raw.push({
      id: "ftcp",
      name: input.dazaifu ? "FUKUOKA TOURIST CITY PASS（含太宰府）" : "FUKUOKA TOURIST CITY PASS",
      parts: [{ label: input.dazaifu ? "市內＋太宰府版" : "市內版", yen: input.dazaifu ? FTCP_DAZAIFU_YEN : FTCP_CITY_YEN }, ...(saving > 0 ? [{ label: "設施折扣", yen: -saving }] : [])],
    });
  }

  const options: Option[] = raw
    .map((o) => {
      const total = o.parts.reduce((s, p) => s + p.yen, 0);
      return { ...o, total, diff: total - baseline };
    })
    .sort((a, b) => a.total - b.total || ORDER.indexOf(a.id) - ORDER.indexOf(b.id));

  const best = options[0];
  // best 是單買而且有別的選項同價，才算「打平」；best 不是單買代表單買被嚴格打敗（排序單買在同價最前面）
  const tiedWith = best.id === "single" ? (options.find((o) => o.id !== "single" && o.total === best.total) ?? null) : null;
  return {
    baseline,
    options,
    best,
    tiedWith,
    subwayFare: subway,
    toCap: Math.max(0, TOUCH_CAP_YEN - subway),
    overCap: Math.max(0, subway - TOUCH_CAP_YEN),
  };
}

export const yen = (n: number) => `${Math.round(n).toLocaleString("en-US")} 日圓`;

/** 一句白話結論 */
export function verdict(c: Comparison, t: Trip): string {
  if (c.baseline === 0) return "先選今天要搭幾趟，這裡會直接告訴你要不要買票。";
  const { best } = c;
  if (best.id === "single") {
    if (c.tiedWith) return `單買剛好跟「${c.tiedWith.name}」一樣是 ${yen(best.total)}，不用特地買票，單買最簡單。`;
    const next = c.options[1];
    return next ? `單買最划算（${yen(best.total)}），不用買任何票券。最接近的「${next.name}」要多花 ${yen(next.total - best.total)}。` : `單買最划算（${yen(best.total)}）。`;
  }
  const save = c.baseline - best.total;
  if (best.id === "touch") return `用觸碰支付最划算：地下鐵車資在 640 日圓封頂，今天合計 ${yen(best.total)}，比單買省 ${yen(save)}，不用另外買一日券。`;
  if (best.id === "ftcp") return `${t.dazaifu ? "含太宰府的" : ""}FUKUOKA TOURIST CITY PASS 最划算：${yen(best.total)}，比單買省 ${yen(save)}。`;
  return `買「${best.name}」最划算：${yen(best.total)}，比單買省 ${yen(save)}。`;
}
