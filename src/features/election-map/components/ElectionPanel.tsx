"use client";

import type { ReactNode } from "react";
import {
  dsDef,
  DS_LABEL,
  historyRows,
  indepOf,
  isRefDs,
  pvOf,
  refView,
  seatsOf,
  summarize,
  villageOf,
  winnerOf,
  yearFrac,
  type HistRow,
  type PanelBlock,
} from "@/features/election-map/lib/model";
import { partyColor, partyShort } from "@/features/election-map/lib/palette";
import { nominalOf, prevCycle, recAt, refAt, unitName, electionDate, type Data, type State } from "@/features/election-map/lib/view";
import { popAt, popMetric, snapFor, snapLabel } from "@/features/election-map/lib/pop";
import type { Cand, PartyDs, Rec } from "@/features/election-map/lib/types";

// 明細：桌機在右側欄，手機是底部抽屜（收合時只露出名稱與一句話，點標題列展開）。

const f1 = (x: number) => x.toFixed(1);
const nf = (x: number) => x.toLocaleString("zh-TW");

export default function ElectionPanel({ s, data, open, onToggle, onDrill }: { s: State; data: Data | null; open: boolean; onToggle: () => void; onDrill: (k: string) => void }) {
  const k = s.sel;
  const name = k && data ? (s.county ? `${s.county} ${unitName(data, s.county, k)}` : k) : "";

  let body: ReactNode = <p className="elx-pt">點地圖上的{s.county ? "鄉鎮" : "縣市"}看明細</p>;
  if (k && data) body = isRefDs(s.ds) ? <RefBody s={s} data={data} k={k} name={name} onDrill={onDrill} open={open} onToggle={onToggle} /> : <PartyBody s={s} data={data} k={k} name={name} onDrill={onDrill} open={open} onToggle={onToggle} />;

  return (
    <aside className={`elx-panel${open ? " elx-open" : ""}`} aria-live="polite" aria-label="明細">
      {body}
    </aside>
  );
}

function Head({ name, sub, k, s, data, open, onToggle, onDrill }: { name: string; sub: string; k: string; s: State; data: Data; open: boolean; onToggle: () => void; onDrill: (k: string) => void }) {
  const canDrill = !s.county && data.town === null ? true : !s.county && !!data.town?.town[k];
  return (
    <div
      className="elx-ph"
      onClick={(e) => {
        // 手機：點標題列（不是按鈕）也能展開／收合
        if (!(e.target as HTMLElement).closest("button") && matchMedia("(width < 820px)").matches) onToggle();
      }}
    >
      <div>
        <h2>{name}</h2>
        <div className="elx-sub2">{sub}</div>
      </div>
      <div className="elx-ph-btns">
        {canDrill && !s.county && (
          <button type="button" className="elx-go" onClick={() => onDrill(k)}>
            看鄉鎮 →
          </button>
        )}
        <button type="button" className="elx-tog" aria-label={open ? "收合明細" : "展開明細"} aria-expanded={open} onClick={onToggle}>
          {open ? "▾" : "▴"}
        </button>
      </div>
    </div>
  );
}

// ── 縣市長、總統、立委、議員、村里長 ─────────────────────────────────
function PartyBody({ s, data, k, name, onDrill, open, onToggle }: { s: State; data: Data; k: string; name: string; onDrill: (k: string) => void; open: boolean; onToggle: () => void }) {
  const ds = data.ds;
  if (!ds) return <p className="elx-pt">載入中…</p>;
  const def = dsDef(s.ds);
  const r = recAt(ds, s.cyc, s.county, k);
  const prev = prevCycle(ds, s);
  const pr = prev ? recAt(ds, prev, s.county, k) : undefined;
  const pname = (p: number) => partyShort(ds.parties[p] ?? "");

  return (
    <>
      <Head name={name} sub={`${DS_LABEL[s.ds]} ${s.cyc}${r ? ` · 領先 ${f1(r[1])} pt` : ""}`} k={k} s={s} data={data} open={open} onToggle={onToggle} onDrill={onDrill} />
      {!r ? (
        <p className="elx-pt elx-mt">這一屆沒有可比的資料（邊界與現行不同，或資料不完整）。</p>
      ) : (
        <>
          <div className="elx-yr">
            <h3>{s.cyc} 年</h3>
            <Cands cands={r[0]} ds={ds} partyOnly={def.partyOnly} />
            {(def.ui.panel ?? ["stats"]).map((b) => {
              const Block = BLOCKS[b as PanelBlock];
              return Block ? <Block key={b} r={r} ds={ds} label={def.ui.seatsLabel ?? "席次"} /> : null;
            })}
          </div>
          {pr && winnerOf(pr)[1] !== winnerOf(r)[1] && (
            <div className="elx-chg">
              與 {prev} 比：{pname(winnerOf(pr)[1])} → {pname(winnerOf(r)[1])}
              {nominalOf(data, s)[k] && (
                <>
                  <br />
                  <span className="elx-pt">{nominalOf(data, s)[k]}</span>
                </>
              )}
            </div>
          )}
        </>
      )}
      <PopBlock s={s} data={data} k={k} />
      <History s={s} k={k} ds={ds} />
    </>
  );
}

/** 這個地區的戶籍人口結構（對應這一屆投票日前最後一個月底；人口資料還沒載入或這屆在 2018 年前就不顯示） */
function PopBlock({ s, data, k }: { s: State; data: Data; k: string }) {
  if (!data.pop) return null;
  const snap = snapFor(data.pop, electionDate(s, data.ds));
  const r = snap ? popAt(data.pop, snap, s.county, k) : undefined;
  if (!snap || !r) return null;
  return (
    <div className="elx-yr elx-popb">
      <h3>人口結構 · {snapLabel(snap)}</h3>
      <div className="elx-stats">
        <span>
          戶籍人口 <b>{nf(r[0])}</b>
        </span>
        <span>
          65 歲以上 <b>{f1(popMetric("aging").value(r))}%</b>
        </span>
        <span>
          20–39 歲 <b>{f1(popMetric("young").value(r))}%</b>
        </span>
        <span>
          中位年齡 <b>{f1(popMetric("median").value(r))}</b> 歲
        </span>
      </div>
    </div>
  );
}

function Cands({ cands, ds, partyOnly }: { cands: Cand[]; ds: PartyDs; partyOnly: boolean }) {
  return (
    <>
      {cands.map((c, i) => (
        <div key={`${c[0]}-${i}`} className={`elx-cand${i === 0 ? " elx-w" : ""}`}>
          <span className="elx-nm">
            {partyOnly ? partyShort(ds.parties[c[1]] ?? "") : c[0]}
            {!partyOnly && <span className="elx-pt"> {partyShort(ds.parties[c[1]] ?? "")}</span>}
          </span>
          <span>{f1(c[2])}%</span>
          <div className="elx-bar">
            <b style={{ width: `${c[2]}%`, background: partyColor(ds.parties[c[1]] ?? "", ds.colors) }} />
          </div>
        </div>
      ))}
    </>
  );
}

function Stats({ r }: { r: Rec }) {
  return (
    <div className="elx-stats">
      <span>
        領先 <b>{nf(r[3])}</b> 票
      </span>
      {r[2] != null && (
        <span>
          投票率 <b>{f1(r[2])}%</b>
        </span>
      )}
      <span>
        有效票 <b>{nf(r[4])}</b>
      </span>
    </div>
  );
}

function VillageStats({ r }: { r: Rec }) {
  const [n, c, f, u, pend] = villageOf(r);
  return (
    <>
      <div className="elx-stats">
        <span>
          村里 <b>{n}</b>
        </span>
        <span>
          候選人 <b>{c}</b>（平均 {(c / n).toFixed(1)} 人/里）
        </span>
      </div>
      <div className="elx-stats">
        <span>
          無競爭 <b>{u}</b> 里（{((u / n) * 100).toFixed(0)}%）
        </span>
        <span>
          女性當選 <b>{f}</b>（{((f / n) * 100).toFixed(0)}%）
        </span>
      </div>
      <div className="elx-stats">
        <span>
          政黨籍 <b>{(100 - indepOf(r)).toFixed(0)}%</b>
        </span>
        {r[2] != null && (
          <span>
            投票率 <b>{f1(r[2])}%</b>
          </span>
        )}
      </div>
      {pend > 0 && (
        <div className="elx-stats">
          <span>
            另有 <b>{pend}</b> 個村里尚未決定（同票待抽籤，或投開票所還沒送完）
          </span>
        </div>
      )}
    </>
  );
}

// 明細面板的區塊（記錄形狀相關，所以是程式）；設定檔 ui.panel 用名字引用（名字清單在 datasets.json 的 vocab.panel）
const BLOCKS: Record<PanelBlock, (p: { r: Rec; ds: PartyDs; label: string }) => ReactNode> = {
  stats: ({ r }) => <Stats r={r} />,
  villageStats: ({ r }) => <VillageStats r={r} />,
  pv: ({ r, ds }) => <PvBlock r={r} ds={ds} />,
  seats: ({ r, ds, label }) => <Seats r={r} ds={ds} label={label} />,
};

function PvBlock({ r, ds }: { r: Rec; ds: PartyDs }) {
  const q = pvOf(r);
  if (!q) return null;
  return (
    <div className="elx-yr">
      <h3>不分區政黨票</h3>
      <Cands cands={q[0]} ds={ds} partyOnly />
      <div className="elx-stats">
        <span>
          領先 <b>{nf(q[2])}</b> 票
        </span>
        <span>
          有效票 <b>{nf(q[3])}</b>
        </span>
      </div>
    </div>
  );
}

function Seats({ r, ds, label }: { r: Rec; ds: PartyDs; label: string }) {
  const seats = seatsOf(r);
  if (!seats) return null;
  return (
    <div className="elx-stats">
      <span>
        {label}{" "}
        {seats.map(([p, n], i) => (
          <span key={p}>
            {i > 0 && " · "}
            {partyShort(ds.parties[p] ?? "")} <b>{n}</b>
          </span>
        ))}
        （共 {seats.reduce((a, x) => a + x[1], 0)}）
      </span>
    </div>
  );
}

// ── 歷屆時間軸 ────────────────────────────────────────────────────
function History({ s, k, ds }: { s: State; k: string; ds: PartyDs }) {
  const hs: HistRow[] = historyRows(ds.cycles, ds.dates, (c) => recAt(ds, c, s.county, k));
  const sum = summarize(hs);
  if (!sum) return null;
  const def = dsDef(s.ds);
  const pname = (p: number) => partyShort(ds.parties[p] ?? "");
  const last = hs[hs.length - 1];
  const T0 = Math.floor(yearFrac(hs[0].d));
  const T1 = Math.ceil(yearFrac(last.d) + 4.2);
  const pos = (y: number) => ((y - T0) / (T1 - T0)) * 100;
  const ticks: number[] = [];
  for (let y = Math.ceil(T0 / 10) * 10; y < T1; y += 10) ticks.push(y);
  const rows = hs.toReversed();

  return (
    <div className="elx-hist">
      <h3>
        歷屆（{hs[0].c.slice(0, 4)}–{last.c.slice(0, 4)}）
      </h3>
      <p className="elx-sum">
        {sum.terms > 1 ? (
          <>
            {pname(last.p)} {def.ui.runLabel ?? "已連續當選"} <b>{sum.terms} 屆</b>（約 {Math.round(sum.years)} 年，自 {sum.since.slice(0, 4)}）
          </>
        ) : (
          <>
            最新一屆換黨：前一段 {pname(sum.prev?.party ?? 0)} 連續 {sum.prev?.terms} 屆
          </>
        )}
      </p>
      <p className="elx-sum2">
        {hs.length} 屆中換黨 {sum.flips} 次（平均每段 {(hs.length / sum.runs).toFixed(1)} 屆）
      </p>
      <div className="elx-track" aria-hidden="true">
        {hs.map((r, n) => {
          const a = yearFrac(r.d);
          const b = n + 1 < hs.length ? yearFrac(hs[n + 1].d) : T1 - 0.1;
          return <i key={r.c} style={{ left: `${pos(a)}%`, width: `${pos(b) - pos(a)}%`, background: partyColor(ds.parties[r.p] ?? "", ds.colors) }} title={`${r.c} ${r.w}（${pname(r.p)}）`} />;
        })}
      </div>
      <div className="elx-ticks" aria-hidden="true">
        {ticks.map((y) => (
          <span key={y} style={{ left: `${pos(y)}%` }}>
            {y}
          </span>
        ))}
      </div>
      <table className="elx-hrows">
        <caption className="elx-sr">歷屆當選與領先幅度</caption>
        <tbody>
          {rows.map((r, n) => {
            const older = rows[n + 1];
            return (
              <tr key={r.c} className={[older && older.p !== r.p ? "elx-flipRow" : "", r.c === s.cyc ? "elx-cur" : ""].filter(Boolean).join(" ")}>
                <th scope="row">{r.c}</th>
                <td>
                  <span className="elx-chip" style={{ background: partyColor(ds.parties[r.p] ?? "", ds.colors) }} />
                  {def.partyOnly ? (
                    <>
                      {pname(r.p)} <span className="elx-pt">{f1(r.pct)}%</span>
                    </>
                  ) : (
                    <>
                      {r.w} <span className="elx-pt">{pname(r.p)}</span>
                    </>
                  )}
                </td>
                <td>
                  差 {f1(r.m)} pt{r.to != null ? ` · 投票率 ${f1(r.to)}%` : ""}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="elx-note">
        <span className="elx-goldtext">●</span> ＝與前一屆政黨不同。{!s.county ? (def.ui.historyNote ?? "") : ""}
      </p>
    </div>
  );
}

// ── 公投 ─────────────────────────────────────────────────────────
function RefBody({ s, data, k, name, onDrill, open, onToggle }: { s: State; data: Data; k: string; name: string; onDrill: (k: string) => void; open: boolean; onToggle: () => void }) {
  const ref = data.ref;
  if (!ref) return <p className="elx-pt">載入中…</p>;
  const c = ref.cases.find((x) => x.k === s.kase);
  const rr = refAt(ref, s.kase, s.county, k);
  const v = rr ? refView(rr) : null;
  return (
    <>
      <Head name={name} sub={`公投 ${c?.date ?? ""} 案${c?.no ?? ""}${v ? ` · 同意 ${f1(v.ag)}%` : ""}`} k={k} s={s} data={data} open={open} onToggle={onToggle} onDrill={onDrill} />
      {!v || !c ? (
        <p className="elx-pt elx-mt">沒有資料。</p>
      ) : (
        <>
          <p className="elx-topic">{c.topic}</p>
          <div className="elx-yr">
            <h3>{c.date}</h3>
            <div className="elx-cand elx-w">
              <span className="elx-nm">同意</span>
              <span>{f1(v.ag)}%</span>
              <div className="elx-bar">
                <b style={{ width: `${v.ag}%`, background: "var(--election-yes)" }} />
              </div>
            </div>
            <div className="elx-cand">
              <span className="elx-nm">不同意</span>
              <span>{f1(100 - v.ag)}%</span>
              <div className="elx-bar">
                <b style={{ width: `${100 - v.ag}%`, background: "var(--election-no)" }} />
              </div>
            </div>
            <div className="elx-stats">
              <span>
                同意 <b>{nf(v.agree)}</b> 票
              </span>
              <span>
                不同意 <b>{nf(v.disagree)}</b> 票
              </span>
            </div>
            <div className="elx-stats">
              <span>
                投票率 <b>{v.to == null ? "—" : `${f1(v.to)}%`}</b>
              </span>
              <span>
                同意票占選舉人 <b>{v.th == null ? "—" : `${f1(v.th)}%`}</b>
              </span>
              <span>
                選舉人 <b>{nf(v.electors)}</b>
              </span>
            </div>
          </div>
          <PopBlock s={s} data={data} k={k} />
          <div className="elx-hist">
            <h3>各案同意率 · 投票率</h3>
            <table className="elx-hrows">
              <caption className="elx-sr">各案同意率與投票率</caption>
              <tbody>
                {ref.cases
                  .toReversed()
                  .map((x) => {
                    const r2 = refAt(ref, x.k, s.county, k);
                    if (!r2) return null;
                    const w = refView(r2);
                    return (
                      <tr key={x.k} className={x.k === s.kase ? "elx-cur" : ""}>
                        <th scope="row">
                          {x.date.slice(0, 4)}案{x.no}
                        </th>
                        <td>
                          <span className="elx-chip" style={{ background: w.ag >= 50 ? "var(--election-yes)" : "var(--election-no)" }} />
                          {x.topic.replace(/\s+/g, "").slice(0, 16)}…
                        </td>
                        <td>
                          {f1(w.ag)}% · {w.to == null ? "—" : `${w.to.toFixed(0)}%`}
                        </td>
                      </tr>
                    );
                  })}
              </tbody>
            </table>
            <p className="elx-note">圓點：綠＝同意較多、褐＝不同意較多。</p>
          </div>
        </>
      )}
    </>
  );
}
