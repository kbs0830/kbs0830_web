"use client";

import { useEffect, useRef, useState } from "react";
import { dsDef, refEvents, type RefEvent } from "@/lib/election/model";
import { loadCountyGeo, loadMeta, loadNominal, loadPartyDs, loadPop, loadRef, loadTownGeo } from "@/lib/election/loader";
import { buildMap, isRef, sortedUnits, type Data, type State } from "@/lib/election/view";
import type { CountyGeo, Meta, NominalNotes, PartyDs, RefData, TownGeo } from "@/lib/election/types";
import type { PopData } from "@/lib/election/pop";
import "./election.css";
import ElectionControls from "./ElectionControls";
import ElectionMap from "./ElectionMap";
import ElectionPanel from "./ElectionPanel";
import ElectionRelation from "./ElectionRelation";
import ElectionTable from "./ElectionTable";

// 台灣選舉地圖（2026-11-30 從獨立的靜態 App 改寫成站內元件）。
// 資料在 public/election/*.json，各資料集切到才載入。這個元件管狀態與載入；畫面細節在同資料夾的其他檔，
// 顏色、圖例、歷屆時間軸的計算在 lib/election/（純函式，有單元測試）。

type Loaded<T> = { key: string; data: T | null; error: boolean } | null;

/** 載入一個資源：key 變了就重載；舊 key 的結果不算數（回傳 null＝載入中）。load 要是穩定的（模組層級）函式 */
function useResource<T>(key: string | null, load: (key: string) => Promise<T>): { data: T | null; error: boolean } {
  const [res, setRes] = useState<Loaded<T>>(null);
  useEffect(() => {
    if (key === null) return;
    let live = true;
    void (async () => {
      try {
        const data = await load(key);
        if (live) setRes({ key, data, error: false });
      } catch {
        if (live) setRes({ key, data: null, error: true });
      }
    })();
    return () => {
      live = false;
    };
  }, [key, load]);
  return res && res.key === key ? { data: res.data, error: res.error } : { data: null, error: false };
}

const loadDataset = (id: string): Promise<PartyDs | RefData> => (dsDef(id).kind === "referendum" ? loadRef() : loadPartyDs(id));
const loadOnce = async (name: string): Promise<unknown> => {
  if (name === "county") return loadCountyGeo();
  if (name === "town") return loadTownGeo();
  if (name === "nominal") return loadNominal();
  if (name === "pop") return loadPop();
  return loadMeta();
};

const INITIAL: State = { ds: "M", cyc: "", kase: "", metric: "party", flip: false, county: null, sel: "台北市" };

export default function ElectionApp() {
  const [raw, setRaw] = useState<State>(INITIAL);
  const [sheetOpen, setSheetOpen] = useState(false);
  const mapTop = useRef<HTMLDivElement>(null);

  const county = useResource("county", loadOnce);
  const nominal = useResource("nominal", loadOnce);
  const metaRes = useResource("meta", loadOnce);
  const meta = metaRes.data as Meta | null;
  const dataset = useResource(raw.ds, loadDataset);
  const town = useResource(raw.county ? "town" : null, loadOnce);
  // 人口結構（約 100 KB）：縣市界載好之後才抓，不跟首屏的地圖搶頻寬；明細、人口圖層、關係圖都用它
  const pop = useResource(county.data ? "pop" : null, loadOnce);

  const ds = isRef(raw) ? null : (dataset.data as PartyDs | null);
  const ref = isRef(raw) ? (dataset.data as RefData | null) : null;
  const events: RefEvent[] = ref ? refEvents(ref.cases) : [];

  // 目前選的輪次／指標／案件若不在這個資料集裡（剛切換資料集），退回最新一輪、第一個指標：用「推導」不是在 effect 裡 setState
  const def = dsDef(raw.ds);
  const cycleKeys = isRef(raw) ? events.map((e) => e.k) : (ds?.cycles ?? []);
  const cyc = cycleKeys.includes(raw.cyc) ? raw.cyc : (cycleKeys.at(-1) ?? raw.cyc);
  const ev = events.find((e) => e.k === cyc);
  const kase = ev?.cases.some((c) => c.k === raw.kase) ? raw.kase : (ev?.cases[0].k ?? "");
  const metric = def.metrics.some((m) => m.id === raw.metric) ? raw.metric : def.metrics[0].id;
  const s: State = { ...raw, cyc, kase, metric };

  const data: Data | null = county.data
    ? { ds, ref, county: county.data as CountyGeo, town: (town.data as TownGeo | null) ?? null, nominal: (nominal.data as NominalNotes | null) ?? {}, pop: (pop.data as PopData | null) ?? null }
    : null;
  const units = data ? sortedUnits(data, s.county) : [];
  const sel = s.sel && units.some((u) => u.k === s.sel) ? s.sel : null;
  // 老年人口圖層要等人口資料到了才畫（先顯示「載入中」，不要先畫一張全灰的）
  const view = data && (isRef(s) ? ref : ds) && (s.metric !== "aging" || data.pop) ? buildMap({ ...s, sel }, data) : null;
  const hasPrev = !!ds && !isRef(s) && ds.cycles.indexOf(cyc) > 0;
  const flip = s.flip && hasPrev;

  const patch = (p: Partial<State>) => setRaw((prev) => ({ ...prev, ...p }));
  const select = (k: string | null) => patch({ sel: k });
  const drill = (k: string) => patch({ county: k, sel: null });
  const back = () => patch({ county: null, sel: s.county });
  const pickCycle = (c: string) => patch({ cyc: c, kase: "" });
  const jumpToMap = () => mapTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  const failed = county.error || dataset.error || (raw.county !== null && town.error) || (s.metric === "aging" && pop.error);

  return (
    // data-loading：地圖資料還沒到（剛進頁面、剛切資料集）。election.css 用它先把整個工具的高度留好，
    // 資料到了才不會把下面的說明往下推（2026-12-01 桌機實機檢查：1920×1080 的 CLS 0.059）
    <div className="elx" data-loading={view || failed ? undefined : ""}>
      <ElectionControls
        s={{ ...s, flip }}
        events={events}
        cycles={cycleKeys}
        kase={kase}
        canFlip={hasPrev}
        units={units}
        onDs={(id) => patch({ ds: id, county: raw.county, kase: "" })}
        onMetric={(m) => patch({ metric: m })}
        onCycle={pickCycle}
        onKase={(k) => patch({ kase: k })}
        onFlip={(v) => patch({ flip: v })}
        onJump={select}
        refCase={ref?.cases.find((c) => c.k === kase) ?? null}
      />

      <div className="elx-crumb" ref={mapTop}>
        {s.county ? (
          <>
            <button type="button" onClick={back}>
              全台灣
            </button>
            <span aria-hidden="true">›</span>
            <b>{s.county}</b>
            <span className="elx-pt">（鄉鎮市區）</span>
          </>
        ) : (
          <span className="elx-pt elx-hint">全台灣縣市 · 點縣市看明細，再按「看鄉鎮」</span>
        )}
      </div>

      {failed && (
        <p role="alert" className="elx-error">
          資料載入失敗，請重新整理再試一次。
        </p>
      )}

      <div className="elx-grid">
        <div>
          {!s.county && (
            <div className="elx-quick" aria-label="小區塊快速選擇">
              <span>小區塊</span>
              {["台北市", "基隆市", "新竹市", "嘉義市", "澎湖縣", "金門縣", "連江縣"].map((k) => (
                <button key={k} type="button" aria-pressed={k === sel} onClick={() => select(k)}>
                  {k.replace(/[縣市]$/, "")}
                </button>
              ))}
            </div>
          )}
          <ElectionMap view={view} sel={sel} county={s.county} loading={!view && !failed} onSelect={select} />
          {view && <Legend view={view} />}
          {view?.note && <p className="elx-note">{view.note}</p>}
        </div>
        <ElectionPanel
          s={{ ...s, sel, flip }}
          data={data}
          open={sheetOpen}
          onToggle={() => setSheetOpen((o) => !o)}
          onDrill={drill}
        />
      </div>

      {view && data && <ElectionRelation s={{ ...s, sel, flip }} data={data} />}

      {view && data && (
        <ElectionTable
          s={{ ...s, sel, flip }}
          data={data}
          onPick={(k) => {
            select(k);
            jumpToMap();
          }}
        />
      )}

      {/* view 好了才放：這行在最下面，比地圖先出現的話，關係圖、明細表一出來就把它從畫面裡推出去（1920×1080 量到 CLS 0.011） */}
      {meta && (view || failed) && (
        <p className="elx-note elx-meta">
          資料整理於 {meta.generated}（Python 專案，資料檔 {Math.round(Object.values(meta.files).reduce((a, b) => a + b, 0) / 1024)} KB，各資料集切到才載入）。
        </p>
      )}
    </div>
  );
}

function Legend({ view }: { view: NonNullable<ReturnType<typeof buildMap>> }) {
  const lg = view.legend;
  return (
    <div className="elx-legend">
      {lg.kind === "parties" && (
        <>
          {lg.items.map((it) => (
            <span key={it.label}>
              <i style={{ background: it.color }} />
              {it.label} {it.n}
            </span>
          ))}
          {lg.gold && (
            <span>
              <i className="elx-gold" />
              金框＝與上一屆不同黨
            </span>
          )}
        </>
      )}
      {lg.kind === "yesno" && (
        <>
          <span>
            <i style={{ background: "var(--election-yes)" }} />
            同意較多 {lg.yes}
          </span>
          <span>
            <i style={{ background: "var(--election-no)" }} />
            不同意較多 {lg.no}
          </span>
          <span className="elx-grad elx-div" />
        </>
      )}
      {lg.kind === "gradient" && (
        <>
          <span className="elx-pt">{lg.title}</span>
          <span>{lg.lo}</span>
          <span className="elx-grad" />
          <span>{lg.hi}</span>
        </>
      )}
    </div>
  );
}
