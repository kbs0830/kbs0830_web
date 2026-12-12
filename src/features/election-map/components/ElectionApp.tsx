"use client";

import { startTransition, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DS, dsDef, refEvents, type RefEvent } from "@/features/election-map/lib/model";
import { loadCountyGeo, loadMeta, loadNominal, loadPartyDs, loadPop, loadRef, loadTownGeo } from "@/features/election-map/lib/loader";
import { buildMap, INITIAL_STATE, isRef, sortedUnits, type Data, type MapView, type State } from "@/features/election-map/lib/view";
import type { CountyGeo, Meta, NominalNotes, PartyDs, RefData, TownGeo } from "@/features/election-map/lib/types";
import type { PopData } from "@/features/election-map/lib/pop";
import { partyColor } from "@/features/election-map/lib/palette";
import "./election.css";
import ElectionControls from "./ElectionControls";
import ElectionMap from "./ElectionMap";
import ElectionPanel from "./ElectionPanel";
import ElectionRelation from "./ElectionRelation";
import ElectionTable from "./ElectionTable";
import { flipSentence, headline, type Headline } from "./headline";

// 台灣選舉地圖（2026-11-30 從獨立的靜態 App 改寫成站內元件）。
// 資料在 public/election/*.json，各資料集切到才載入。這個元件管狀態與載入；畫面細節在同資料夾的其他檔，
// 顏色、圖例、歷屆時間軸的計算在 features/election-map/lib/（純函式，有單元測試）。

type Loaded<T> = { key: string; data: T | null; error: boolean } | null;

/** 載入一個資源：key 變了就重載；舊 key 的結果不算數（回傳 null＝載入中）。load 要是穩定的（模組層級）函式。
 *  資料到了用 startTransition 更新（2026-12-12，全站載入）：縣市界、選舉資料、人口各自到達時的重新 render 在 CPU×4 下各 60～180 ms，
 *  一般更新是一口氣算完（長工作）；transition 會切成小段、讓出主執行緒，中間有點擊、捲動先處理。畫面跟原本一樣（先畫伺服器那張圖，資料到了換成真的） */
function useResource<T>(key: string | null, load: (key: string) => Promise<T>): { data: T | null; error: boolean } {
  const [res, setRes] = useState<Loaded<T>>(null);
  useEffect(() => {
    if (key === null) return;
    let live = true;
    void (async () => {
      try {
        const data = await load(key);
        if (live) startTransition(() => setRes({ key, data, error: false }));
      } catch {
        if (live) startTransition(() => setRes({ key, data: null, error: true }));
      }
    })();
    return () => {
      live = false;
    };
  }, [key, load]);
  return res && res.key === key ? { data: res.data, error: res.error } : { data: null, error: false };
}

const DS_IDS: string[] = DS.map((d) => d.id);
const loadDataset = (id: string): Promise<PartyDs | RefData> => (dsDef(id).kind === "referendum" ? loadRef() : loadPartyDs(id));
const loadOnce = async (name: string): Promise<unknown> => {
  if (name === "county") return loadCountyGeo();
  if (name === "town") return loadTownGeo();
  if (name === "nominal") return loadNominal();
  if (name === "pop") return loadPop();
  return loadMeta();
};

const INITIAL = INITIAL_STATE;

// 選取狀態帶在網址上（2026-12-03 健檢包 F：「選取狀態寫進網址」，分享出去對方看到同一張圖）：
// ?ds=P&y=2024&m=turnout&c=高雄市&u=鳳山區&case=…&flip=1，預設值不寫。sort 是 ElectionTable 的 useSortState 管的，這裡不碰。
const URL_KEYS = ["ds", "y", "m", "c", "u", "case", "flip"] as const;
const noopSubscribe = () => () => {};
function readUrl(search: string): Partial<State> {
  const p = new URLSearchParams(search);
  if (!URL_KEYS.some((k) => p.has(k))) return {};
  const ds = p.get("ds");
  const out: Partial<State> = {};
  if (ds && DS_IDS.includes(ds)) out.ds = ds as State["ds"];
  if (p.get("y")) out.cyc = p.get("y")!;
  if (p.get("m")) out.metric = p.get("m")!;
  if (p.get("case")) out.kase = p.get("case")!;
  if (p.get("flip") === "1") out.flip = true;
  if (p.get("c")) out.county = p.get("c")!.replaceAll("臺", "台");
  out.sel = p.get("u") ?? (out.county ? null : INITIAL.sel);
  return out;
}
function writeUrl(s: State, raw: State) {
  const p = new URLSearchParams(location.search);
  for (const k of URL_KEYS) p.delete(k);
  if (s.ds !== INITIAL.ds) p.set("ds", s.ds);
  if (raw.cyc) p.set("y", s.cyc);
  if (s.metric !== dsDef(s.ds).metrics[0].id) p.set("m", s.metric);
  if (raw.kase) p.set("case", s.kase);
  if (s.flip) p.set("flip", "1");
  if (s.county) p.set("c", s.county);
  if (s.sel && (s.county || s.sel !== INITIAL.sel)) p.set("u", s.sel);
  const qs = p.toString();
  history.replaceState(history.state, "", `${location.pathname}${qs ? `?${qs}` : ""}${location.hash}`);
}

/** 伺服器（build 時）先算好的第一張圖：預設狀態的地圖與結論句（ElectionFirst，2026-12-04） */
export type ElectionFirstView = { view: MapView; hl: Headline | null; sel: string | null };

export default function ElectionApp({ first }: { first?: ElectionFirstView }) {
  // 網址 → 狀態（不用 useSearchParams：不用包 Suspense，伺服器照樣輸出整頁 HTML）。伺服器端與水合時是 null＝預設值；
  // 使用者改過的放在 edits，蓋在網址的值上面（之後網址也是從狀態寫回去的，兩邊一致）
  const search = useSyncExternalStore(noopSubscribe, () => location.search, () => null);
  const [edits, setEdits] = useState<Partial<State>>({});
  const raw: State = { ...INITIAL, ...(search === null ? {} : readUrl(search)), ...edits };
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
  // 網址帶進來的縣市不存在（打錯字、舊連結）就回到全台，不要卡在「載入中」
  const countyOk = !raw.county || !county.data || raw.county in (county.data as CountyGeo).county;
  const s: State = { ...raw, cyc, kase, metric, county: countyOk ? raw.county : null };

  const data: Data | null = county.data
    ? { ds, ref, county: county.data as CountyGeo, town: (town.data as TownGeo | null) ?? null, nominal: (nominal.data as NominalNotes | null) ?? {}, pop: (pop.data as PopData | null) ?? null }
    : null;
  const units = data ? sortedUnits(data, s.county) : [];
  const sel = s.sel && units.some((u) => u.k === s.sel) ? s.sel : null;
  // 老年人口圖層要等人口資料到了才畫（先顯示「載入中」，不要先畫一張全灰的）
  const view = data && (isRef(s) ? ref : ds) && (s.metric !== "aging" || data.pop) ? buildMap({ ...s, sel }, data) : null;
  const hasPrev = !!ds && !isRef(s) && ds.cycles.indexOf(cyc) > 0;
  const flip = s.flip && hasPrev;

  const patch = (p: Partial<State>) => setEdits((prev) => ({ ...prev, ...p }));
  const select = (k: string | null) => patch({ sel: k });
  const drill = (k: string) => patch({ county: k, sel: null });
  const back = () => patch({ county: null, sel: s.county });
  const pickCycle = (c: string) => patch({ cyc: c, kase: "" });
  const jumpToMap = () => mapTop.current?.scrollIntoView({ behavior: "smooth", block: "start" });

  // 狀態 → 網址（讀過網址之後才寫，不然一進來就把分享的網址蓋成預設值）
  useEffect(() => {
    if (search !== null) writeUrl(s, raw);
  });

  const failed = county.error || dataset.error || (raw.county !== null && town.error) || (s.metric === "aging" && pop.error);
  // 資料還在載入、而且還是預設狀態（網址沒帶選取、使用者還沒點）：先畫伺服器算好的那張圖與結論句，
  // 地圖不用等 JS 水合＋抓 4 個 JSON＋算完才出現（A21s 實機 LCP 2,744 ms，LCP 就是地圖上的縣市名）。資料到了換成真的（同一張圖）
  const pre = !view && !failed && first && Object.keys(edits).length === 0 && (search === null || Object.keys(readUrl(search)).length === 0) ? first : null;
  // 縣市界先到、選舉資料還沒到時 headline() 是 null：沿用伺服器那句，不要先拿掉再放回來
  // （2026-12-08：結論句消失→地圖往上 112px、資料到了再推回去，1366×768 CLS 0.017×2；元素重新出現也會變成新的 LCP 候選）
  const hl = (data ? headline({ ...s, sel }, data) : null) ?? pre?.hl ?? null;
  const shown = view ?? pre?.view ?? null;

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
        <div className="elx-col">
          {hl && (
            <p className="elx-head" aria-live="polite">
              {hl.parts.length > 0 && (
                <span className="elx-head-parts" aria-hidden="true">
                  {hl.parts.map((x) => (
                    <i key={x.party} style={{ background: partyColor(x.full, ds?.colors), flexGrow: x.n }} title={`${x.party} ${x.n}`} />
                  ))}
                </span>
              )}
              {hl.lead}
              {flipSentence(hl, s.county ? "鄉鎮市區" : "縣市") && <span className="elx-head2"> {flipSentence(hl, s.county ? "鄉鎮市區" : "縣市")}</span>}
            </p>
          )}
          {!s.county && (
            <div className="elx-quick filter-scroll" aria-label="小區塊快速選擇">
              <span>小區塊</span>
              {["台北市", "基隆市", "新竹市", "嘉義市", "澎湖縣", "金門縣", "連江縣"].map((k) => (
                <button key={k} type="button" aria-pressed={k === (pre ? pre.sel : sel)} onClick={() => select(k)}>
                  {k.replace(/[縣市]$/, "")}
                </button>
              ))}
            </div>
          )}
          <ElectionMap view={shown} sel={pre ? pre.sel : sel} county={s.county} loading={!view && !failed} onSelect={select} />
          {shown && <Legend view={shown} />}
          {shown?.note && <p className="elx-note">{shown.note}</p>}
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
