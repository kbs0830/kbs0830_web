"use client";

import SortControl, { type SortOption } from "@/shared/ui/SortControl";
import { compareBy, useSortState } from "@/shared/client/use-sort";
import { DS_LABEL, dsDef, indepOf, isRefDs, metricOf, pvOf, refView, villageOf, winnerOf, type TableLast, type TableLead } from "@/features/election-map/lib/model";
import { partyColor, partyShort } from "@/features/election-map/lib/palette";
import type { Rec } from "@/features/election-map/lib/types";
import { prevCycle, recAt, refAt, sortedUnits, unitName, type Data, type State } from "@/features/election-map/lib/view";

// 列表：跟地圖同一份資料的表格版（鍵盤、讀屏、手機都好用）。點一列＝選那個單位並捲回地圖。

const f1 = (x: number) => x.toFixed(1);

// 列表「領先」「最後一欄」的算法（記錄形狀相關，所以是程式）；設定檔 ui.table 用名字引用（名字清單在 datasets.json 的 vocab）
const LEAD: Record<TableLead, (r: Rec, pvLead: number | null) => string> = {
  pt: (r, pvLead) => f1(pvLead ?? r[1]),
  villages: (r) => String(villageOf(r)[0]),
};
const LAST: Record<TableLast, (r: Rec) => string> = {
  turnout: (r) => (r[2] != null ? `${f1(r[2])}%` : "—"),
  indep: (r) => `${f1(indepOf(r))}%`,
  affilFemale: (r) => {
    const [n, , f] = villageOf(r);
    return `${(100 - indepOf(r)).toFixed(0)}% · ${((f / n) * 100).toFixed(0)}%`;
  },
};

// 排序（2026-12-02，使用者要求所有排名清單都能切換方向）：預設是資料原本的順序，另可依各數字欄排
type SortKey = "rec" | "c1" | "c2";
const SORT_KEYS: readonly SortKey[] = ["rec", "c1", "c2"];

export default function ElectionTable({ s, data, onPick }: { s: State; data: Data; onPick: (k: string) => void }) {
  const baseUnits = sortedUnits(data, s.county);
  const ref = isRefDs(s.ds);
  const ds = data.ds;
  const prev = prevCycle(ds, s);
  const kase = data.ref?.cases.find((c) => c.k === s.kase);
  const title = ref ? `公投 ${s.cyc} 案${kase?.no ?? ""}` : `${DS_LABEL[s.ds]} ${s.cyc}`;
  const def = dsDef(s.ds);
  const partyOnly = def.partyOnly;
  const t = def.ui.table;

  const head = ref
    ? ["地區", "同意率", "投票率", "同意/選舉人"]
    : [
        s.county ? "鄉鎮市區" : "縣市",
        metricOf(s.ds, s.metric)?.tableWinner ?? t?.winner ?? "當選",
        t?.lead.head ?? "領先(pt)",
        t?.last.head ?? "投票率",
      ];

  // 各單位的排序用數字：公投＝同意率／投票率；選舉＝領先／最後一欄（算法跟畫面上的數字一致）
  const numeric = (k: string): { c1: number | null; c2: number | null } => {
    if (ref) {
      const rr = data.ref ? refAt(data.ref, s.kase, s.county, k) : undefined;
      if (!rr) return { c1: null, c2: null };
      const v = refView(rr);
      return { c1: v.ag, c2: v.to };
    }
    const r = data.ds ? recAt(data.ds, s.cyc, s.county, k) : undefined;
    if (!r) return { c1: null, c2: null };
    const pv = metricOf(s.ds, s.metric)?.kind === "pv" ? pvOf(r) : null;
    const leadKey = t?.lead.value ?? "pt";
    const lastKey = t?.last.value ?? "turnout";
    const c1 = leadKey === "villages" ? villageOf(r)[0] : (pv ? pv[1] : null) ?? r[1];
    const c2 = lastKey === "indep" ? indepOf(r) : lastKey === "affilFemale" ? 100 - indepOf(r) : r[2];
    return { c1, c2 };
  };
  const sortOptions: SortOption<SortKey>[] = [
    { key: "rec", label: "預設順序", asc: "預設在前", desc: "反過來" },
    { key: "c1", label: ref ? head[1] : head[2], asc: "低 → 高", desc: "高 → 低" },
    { key: "c2", label: head[ref ? 2 : 3], asc: "低 → 高", desc: "高 → 低" },
  ];
  const [sort, setSort] = useSortState<SortKey>("sort", SORT_KEYS, { key: "rec", dir: "asc" });
  const nums = new Map(baseUnits.map((u) => [u.k, numeric(u.k)]));
  const units = baseUnits.map((u, i) => ({ u, i })).toSorted(compareBy(({ u, i }) => (sort.key === "rec" ? i : nums.get(u.k)?.[sort.key]), sort.dir)).map((x) => x.u);

  return (
    <div className="elx-tblwrap">
      <SortControl options={sortOptions} value={sort} onChange={setSort} className="mb-2" />
      <table className="elx-list">
        <caption>
          {s.county ? `${s.county} 各鄉鎮市區` : "各縣市"} · {title}
        </caption>
        <thead>
          <tr>
            {head.map((h) => (
              <th key={h} scope="col">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {units.map((u) => {
            const on = u.k === s.sel ? "elx-on" : undefined;
            const pick = () => onPick(u.k);
            const cells = ref ? <RefCells data={data} s={s} k={u.k} /> : ds ? <PartyCells s={s} data={data} k={u.k} prev={prev} partyOnly={partyOnly} /> : null;
            return (
              <tr key={u.k} className={on}>
                <th scope="row">
                  <button type="button" onClick={pick} aria-current={u.k === s.sel || undefined}>
                    {unitName(data, s.county, u.k)}
                  </button>
                </th>
                {cells}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function RefCells({ s, data, k }: { s: State; data: Data; k: string }) {
  const rr = data.ref ? refAt(data.ref, s.kase, s.county, k) : undefined;
  if (!rr) return <td colSpan={3}>—</td>;
  const v = refView(rr);
  return (
    <>
      <td>
        <span className="elx-chip" style={{ background: v.ag >= 50 ? "var(--election-yes)" : "var(--election-no)" }} />
        {f1(v.ag)}%
      </td>
      <td>{v.to != null ? `${f1(v.to)}%` : "—"}</td>
      <td>{v.th != null ? `${f1(v.th)}%` : "—"}</td>
    </>
  );
}

function PartyCells({ s, data, k, prev, partyOnly }: { s: State; data: Data; k: string; prev: string | null; partyOnly: boolean }) {
  const ds = data.ds;
  const r = ds ? recAt(ds, s.cyc, s.county, k) : undefined;
  if (!ds || !r) return <td colSpan={3}>—</td>;
  const pr = prev ? recAt(ds, prev, s.county, k) : undefined;
  const t = dsDef(s.ds).ui.table;
  const pv = metricOf(s.ds, s.metric)?.kind === "pv" ? pvOf(r) : null;
  const w = pv ? pv[0][0] : winnerOf(r);
  const pname = partyShort(ds.parties[w[1]] ?? "");
  const lead = (LEAD[(t?.lead.value ?? "pt") as TableLead] ?? LEAD.pt)(r, pv ? pv[1] : null);
  const last = (LAST[(t?.last.value ?? "turnout") as TableLast] ?? LAST.turnout)(r);
  return (
    <>
      <td>
        <span className="elx-chip" style={{ background: partyColor(ds.parties[w[1]] ?? "", ds.colors) }} />
        {partyOnly ? (
          pname
        ) : (
          <>
            {w[0]} <span className="elx-pt">{pname}</span>
          </>
        )}
        {pr && winnerOf(pr)[1] !== w[1] && <span className="elx-tag">換黨</span>}
      </td>
      <td>{lead}</td>
      <td>{last}</td>
    </>
  );
}
