// JR Pass 划算計算機的計算（純函式，瀏覽器跟單元測試共用；不 import 大資料檔）。
// 三種買法：
// 1. 單買：每一段各買一張（車票＋特急券，普通車指定席；新幹線用のぞみ／みずほ的票價）
// 2. 全國 JR Pass（普通車、官網購買價）：天數取 7／14／21 日裡第一個 ≥ 行程天數的；要坐のぞみ、みずほ就每坐一次加買「のぞみ・みずほ利用券」
// 3. 地區周遊券組合：把幾張地區券（可以不只一張）跟「沒涵蓋的區段單買」加起來，挑最便宜的組合（最多 7 張券 → 127 種組合，直接全算）。
//    只用一張券時天數照行程天數挑；同時用兩張以上（例：九州券＋北海道券），每張用最短天數——假設同一區的車在那幾天內搭完，畫面會寫出天數
import { JRP, NOZOMI_TICKET, REGIONAL_PASSES, type RegionalPass, type SegId } from "@/features/jr-pass/lib/passes";

export type Area = "east" | "kansai" | "kyushu" | "hokkaido";

export interface Segment {
  id: SegId;
  from: string;
  to: string;
  area: Area;
  /** 單買一次的票價（日圓，大人單程） */
  yen: number;
  /** 坐什麼車（白話） */
  train: string;
}

/** 選了哪些區段、各坐幾次 */
export type Picks = Partial<Record<SegId, number>>;

export interface Opts {
  /** 第一趟到最後一趟相隔幾天（含頭尾），1～21 */
  days: number;
  /** 持全國 JR Pass 也要坐のぞみ・みずほ（要加買利用券） */
  nozomi: boolean;
}

export interface Part {
  label: string;
  yen: number;
}

export interface Plan {
  kind: "single" | "jrp" | "regional";
  yen: number;
  /** 組成（畫面上長條下面的小字） */
  parts: Part[];
}

export interface PassUse {
  id: string;
  short: string;
  days: number;
  yen: number;
}

export interface RegionalPlan extends Plan {
  kind: "regional";
  passes: PassUse[];
}

export interface Compare {
  rides: number;
  single: Plan;
  jrp: Plan & { days: number; nozomiTickets: number };
  /** 沒有任何地區券涵蓋所選區段時是 null */
  regional: RegionalPlan | null;
  best: Plan["kind"];
}

export const MAX_DAYS = 21;
export const MAX_COUNT = 9;

export const yen = (n: number) => `${Math.round(n).toLocaleString("en-US")} 日圓`;
const clampDays = (d: number) => Math.min(MAX_DAYS, Math.max(1, Math.round(d) || 1));

/** 全國 JR Pass（普通車）幾日券：第一個 ≥ 行程天數的 */
export function jrpFor(days: number) {
  const d = clampDays(days);
  return JRP.ordinary.find((p) => p.days >= d) ?? JRP.ordinary[JRP.ordinary.length - 1];
}

/** 地區券挑哪一種天數：wantDays 以上最便宜的一種；都不夠長就用最長的 */
export function passPrice(p: RegionalPass, wantDays: number) {
  const ok = p.prices.filter((x) => x.days >= wantDays);
  return ok.length ? ok.reduce((a, b) => (b.yen < a.yen ? b : a)) : p.prices[p.prices.length - 1];
}

const shortest = (p: RegionalPass) => p.prices.reduce((a, b) => (b.days < a.days ? b : a));

function picked(segs: Segment[], picks: Picks) {
  return segs.flatMap((s) => {
    const n = Math.min(MAX_COUNT, Math.max(0, Math.round(picks[s.id] ?? 0)));
    return n > 0 ? [{ s, n }] : [];
  });
}

export function compare(segs: Segment[], picks: Picks, opts: Opts, passes: RegionalPass[] = REGIONAL_PASSES): Compare {
  const list = picked(segs, picks);
  const days = clampDays(opts.days);
  const rides = list.reduce((a, x) => a + x.n, 0);
  const singleYen = list.reduce((a, x) => a + x.s.yen * x.n, 0);
  const single: Plan = { kind: "single", yen: singleYen, parts: list.map(({ s, n }) => ({ label: `${s.from}→${s.to}${n > 1 ? ` ×${n}` : ""}`, yen: s.yen * n })) };

  // 全國 JR Pass
  const jp = jrpFor(days);
  const nz = opts.nozomi ? list.filter((x) => NOZOMI_TICKET[x.s.id]) : [];
  const nozomiTickets = nz.reduce((a, x) => a + x.n, 0);
  const nozomiYen = nz.reduce((a, x) => a + (NOZOMI_TICKET[x.s.id] ?? 0) * x.n, 0);
  const jrp: Compare["jrp"] = {
    kind: "jrp",
    days: jp.days,
    nozomiTickets,
    yen: jp.yen + nozomiYen,
    parts: [{ label: `全國 JR Pass ${jp.days} 日`, yen: jp.yen }, ...(nozomiTickets ? [{ label: `のぞみ・みずほ利用券 ${nozomiTickets} 張`, yen: nozomiYen }] : [])],
  };

  // 地區券：只看至少涵蓋一段的券，全部組合算一遍
  const useful = passes.filter((p) => list.some((x) => p.covers.includes(x.s.id)));
  let regional: RegionalPlan | null = null;
  for (let mask = 1; mask < 1 << useful.length; mask++) {
    const set = useful.filter((_, i) => mask & (1 << i));
    const uses: PassUse[] = set.map((p) => {
      const pr = set.length === 1 ? passPrice(p, days) : shortest(p);
      return { id: p.id, short: p.short, days: pr.days, yen: pr.yen };
    });
    // 組合裡每張券都要有「只有它涵蓋」的區段，不然只是多買一張（也避免兩張短天數的券湊出比一張長天數便宜的假組合）
    if (!set.every((p) => list.some((x) => p.covers.includes(x.s.id) && !set.some((q) => q !== p && q.covers.includes(x.s.id))))) continue;
    const covered = new Set(set.flatMap((p) => p.covers));
    const rest = list.filter((x) => !covered.has(x.s.id));
    const total = uses.reduce((a, u) => a + u.yen, 0) + rest.reduce((a, x) => a + x.s.yen * x.n, 0);
    if (!regional || total < regional.yen || (total === regional.yen && uses.length < regional.passes.length)) {
      regional = {
        kind: "regional",
        yen: total,
        passes: uses,
        parts: [
          ...uses.map((u) => ({ label: `${u.short} ${u.days} 日`, yen: u.yen })),
          ...(rest.length ? [{ label: `其他 ${rest.reduce((a, x) => a + x.n, 0)} 段單買`, yen: rest.reduce((a, x) => a + x.s.yen * x.n, 0) }] : []),
        ],
      };
    }
  }

  // 同價時偏向不用買券（單買最自由）→ 地區券 → 全國
  const order: Plan[] = [single, ...(regional ? [regional] : []), jrp];
  const best = order.reduce((a, b) => (b.yen < a.yen ? b : a)).kind;
  return { rides, single, jrp, regional, best };
}

/** 一句白話結論 */
export function verdict(c: Compare): string {
  if (!c.rides) return "先選要搭的區段，這裡會算出哪一種買法最便宜。";
  const s = c.single.yen;
  const j = c.jrp.yen;
  const r = c.regional;
  if (c.best === "single") {
    const tail = r && r.yen > s ? `地區券也沒有比較省（${r.passes.map((p) => p.short).join("＋")}合計多 ${yen(r.yen - s)}）。` : "";
    return `你的行程單買便宜 ${yen(j - s)}，不建議買全國 JR Pass。${tail}`;
  }
  if (c.best === "jrp") {
    const tail = r ? `，也比地區券組合省 ${yen(r.yen - j)}` : "";
    return `買全國 JR Pass（${c.jrp.days} 日）比單買省 ${yen(s - j)}${tail}。`;
  }
  const names = r!.passes.map((p) => `${p.short}（${p.days} 日）`).join("＋");
  return `買${names}最划算：比單買省 ${yen(s - r!.yen)}，比全國 JR Pass 省 ${yen(j - r!.yen)}。`;
}

/** 網址參數：s=hakata-hiroshima,osaka-kyoto.2 ；d=7 ；nz=1 */
export function encodePicks(picks: Picks): string {
  return Object.entries(picks)
    .filter(([, n]) => (n ?? 0) > 0)
    .map(([id, n]) => (n === 1 ? id : `${id}.${n}`))
    .join(",");
}

export function decodePicks(s: string | null, valid: readonly string[]): Picks {
  const out: Picks = {};
  for (const part of (s ?? "").split(",")) {
    const [id, n] = part.split(".");
    if (!valid.includes(id)) continue;
    const c = n === undefined ? 1 : Math.round(Number(n));
    if (Number.isFinite(c) && c > 0) out[id as SegId] = Math.min(MAX_COUNT, (out[id as SegId] ?? 0) + c);
  }
  return out;
}

export interface Preset {
  id: string;
  label: string;
  days: number;
  picks: Picks;
}

/** 常見行程（一鍵帶入）。第一個是頁面預設 */
export const PRESETS: Preset[] = [
  { id: "west", label: "福岡→廣島→大阪→京都→東京", days: 7, picks: { "hakata-hiroshima": 1, "shin-osaka-hiroshima": 1, "osaka-kyoto": 1, "tokyo-kyoto": 1 } },
  { id: "golden", label: "東京⇄大阪來回＋京都奈良", days: 7, picks: { "tokyo-shin-osaka": 2, "osaka-kyoto": 2, "kyoto-nara": 2 } },
  { id: "kyushu", label: "博多出發：長崎、熊本、由布院", days: 5, picks: { "hakata-nagasaki": 2, "hakata-kumamoto": 2, "hakata-yufuin": 2 } },
  { id: "hokkaido", label: "札幌出發：小樽、旭川、函館", days: 7, picks: { "sapporo-otaru": 2, "sapporo-asahikawa": 2, "sapporo-hakodate": 2 } },
  { id: "long", label: "東京→京都→大阪→廣島→博多→鹿兒島", days: 7, picks: { "tokyo-kyoto": 1, "osaka-kyoto": 1, "shin-osaka-hiroshima": 1, "hakata-hiroshima": 1, "hakata-kagoshima": 1 } },
];
