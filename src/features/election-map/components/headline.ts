import { DS_LABEL, dsDef, isRefDs, refTotal, refView, winnerOf } from "@/features/election-map/lib/model";
import { partyShort } from "@/features/election-map/lib/palette";
import { prevCycle, recAt, refAt, unitName, type Data, type State } from "@/features/election-map/lib/view";

// 選舉地圖最上面的「一句結論」（2026-12-03 全站 UI/UX 健檢包 F）：這一屆各黨拿下幾個縣市、跟上屆比換了哪幾個。
// 數字全部從資料算（同一份 Data），不寫死年份或黨名。純函式，單元測試在 headline.test.ts。

export interface Headline {
  /** 主句，例：「2022 縣市長：國民黨 14、民進黨 5、民眾黨 1、無黨籍 1 個縣市」 */
  lead: string;
  /** 各黨幾個（由多到少），畫成小色塊用 */
  parts: { party: string; full: string; n: number }[];
  /** 跟上一屆比換黨的地方（只列前幾個，其餘用 more 表示） */
  flips: { name: string; from: string; to: string }[];
  more: number;
  /** 上一屆的輪次（沒有上一屆＝null） */
  prev: string | null;
  /** 沒有可比資料的單位數 */
  nodata: number;
}

/** 「拿下」這個動詞只適合縣市長；其他用資料集設定裡的列表欄名（區域最大政黨、最多里長政黨…） */
function basis(s: State): string {
  if (s.ds === "M") return s.county ? "得票第一" : "當選";
  if (s.ds === "P") return "得票第一";
  return dsDef(s.ds).ui.table?.winner ?? "第一名";
}

const MAX_FLIPS = 6;

export function headline(s: State, data: Data): Headline | null {
  const unit = s.county ? "鄉鎮市區" : "縣市";
  const keys = s.county ? Object.keys(data.town?.town[s.county]?.t ?? {}) : Object.keys(data.county.county);
  if (!keys.length) return null;
  const scope = s.county ? `${s.county}` : "";

  if (isRefDs(s.ds)) {
    const ref = data.ref;
    const c = ref?.cases.find((x) => x.k === s.kase);
    if (!ref || !c) return null;
    let yes = 0;
    let no = 0;
    let nodata = 0;
    for (const k of keys) {
      const rr = refAt(ref, s.kase, s.county, k);
      if (!rr) nodata++;
      else if (refView(rr).ag >= 50) yes++;
      else no++;
    }
    const [a, d] = refTotal(Object.values((s.county ? ref.town[s.county]?.[s.kase] : ref.nat[s.kase]) ?? {}));
    const ag = a + d ? (a / (a + d)) * 100 : 0;
    const where = s.county ? `${scope}全部` : "全台";
    return {
      lead: `${c.date.slice(0, 4)} 公投案${c.no}：${where}同意 ${ag.toFixed(1)}%，${yes} 個${unit}同意較多、${no} 個不同意較多；中選會公告${c.res === "Y" ? "通過" : "不通過"}。`,
      parts: [],
      flips: [],
      more: 0,
      prev: null,
      nodata,
    };
  }

  const ds = data.ds;
  if (!ds) return null;
  const prev = prevCycle(ds, s);
  const counts = new Map<string, number>();
  const fullName = new Map<string, string>();
  const flips: Headline["flips"] = [];
  let nodata = 0;
  for (const k of keys) {
    const r = recAt(ds, s.cyc, s.county, k);
    if (!r) {
      nodata++;
      continue;
    }
    const full = ds.parties[winnerOf(r)[1]] ?? "";
    const p = partyShort(full);
    fullName.set(p, full);
    counts.set(p, (counts.get(p) ?? 0) + 1);
    const pr = prev ? recAt(ds, prev, s.county, k) : undefined;
    if (pr) {
      const q = partyShort(ds.parties[winnerOf(pr)[1]] ?? "");
      if (q !== p) flips.push({ name: unitName(data, s.county, k), from: q, to: p });
    }
  }
  if (!counts.size) return null;
  const parts = [...counts.entries()].map(([party, n]) => ({ party, full: fullName.get(party) ?? party, n })).toSorted((x, y) => y.n - x.n);
  const list = parts.map((x) => `${x.party} ${x.n}`).join("、");
  const lead = `${s.cyc} ${DS_LABEL[s.ds]}${scope ? `（${scope}）` : ""}：${basis(s)}的是 ${list} 個${unit}${nodata ? `（另 ${nodata} 個沒有可比資料）` : ""}。`;
  return { lead, parts, flips: flips.slice(0, MAX_FLIPS), more: Math.max(0, flips.length - MAX_FLIPS), prev, nodata };
}

/** 換黨那半句（沒有上一屆就是 null）：「跟 2018 比，換黨的有 3 個：新竹市（國民黨→民眾黨）…」 */
export function flipSentence(h: Headline, unit: string): string | null {
  if (!h.prev) return null;
  if (!h.flips.length) return `跟 ${h.prev} 比，沒有${unit}換黨。`;
  const total = h.flips.length + h.more;
  const names = h.flips.map((f) => `${f.name}（${f.from}→${f.to}）`).join("、");
  return `跟 ${h.prev} 比，換黨的有 ${total} 個：${names}${h.more ? ` 等` : ""}。`;
}
