"use client";

import { useState, useSyncExternalStore } from "react";
import JapanMap from "@/shared/japan-map/JapanMap";
import JapanTileMap from "@/shared/japan-map/JapanTileMap";
import { codeAt, prefecture } from "@/shared/japan-map/prefectures";
import type { JapanMapCell } from "@/shared/japan-map/types";
import { useLocalStorage } from "@/shared/client/hooks";
import { replaceQuery } from "@/shared/client/tab-params";
import ConfirmModal from "@/shared/ui/ConfirmModal";
import { cleanName, decode, empty, encode, LEVEL_HINT, LEVEL_LABEL, LEVELS, levelFill, N, pct, summarize, twView, type Level, type TwPop, type Visits } from "@/features/japan-visited/lib/model";
import VisitedSummary from "./VisitedSummary";
import VisitedRegions from "./VisitedRegions";
import VisitedList from "./VisitedList";
import VisitedShare from "./VisitedShare";

// 日本 47 都道府県踏破地圖的互動部分（2026-12-15）。
// 操作：先選一支「筆刷」（住過／玩過／路過／擦掉），再點地圖上的縣；同一種再點一次＝取消（回到沒去過）。
// 狀態存在 localStorage（KEY），同時寫進網址 ?v=（16 個字元，編碼在 lib/model.ts），複製網址就能分享。
// 打開別人分享的網址（?v= 跟自己存的不一樣）時是「看別人的地圖」：不能改，上面一條可以「存成我的」或「回到我的地圖」，不會默默蓋掉自己的紀錄。
// 手機（< 640px）用方塊地圖（每格一樣大），格子還是 < 44px，所以另外有「用清單標記」（每個按鈕 44px）。

const KEY = "japan-visited:v1";
const NAME_KEY = "japan-visited:name";
const noop = () => () => {};

const seg = "h-11 rounded-sm border px-3 text-sm font-light transition-colors";
const segOn = "border-(--accent) bg-(--accent-light) text-(--accent)";
const segOff = "border-(--field-border) bg-(--bg) text-(--text) hover:border-(--accent)";
const BRUSH_TEXT: Record<Level, string> = { 3: "住過", 2: "玩過", 1: "路過", 0: "擦掉" };

function Swatch({ lv }: { lv: Level }) {
  return <i aria-hidden className="inline-block h-3 w-3 shrink-0 rounded-xs border border-(--border)" style={{ background: levelFill(lv) }} />;
}

export default function VisitedApp({ pop, base }: { pop: TwPop; base: string }) {
  const [stored, setStored] = useLocalStorage(KEY);
  const [storedName, setStoredName] = useLocalStorage(NAME_KEY);
  const search = useSyncExternalStore(noop, () => window.location.search, () => "");
  const [dismissed, setDismissed] = useState(false);
  const [brush, setBrush] = useState<Level>(2);
  const [sel, setSel] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"adopt" | "clear" | null>(null);

  const own = decode(stored) ?? empty();
  const ownCode = encode(own);
  const ownName = cleanName(storedName);
  const params = new URLSearchParams(search);
  const urlVisits = decode(params.get("v"));
  const urlCode = urlVisits ? encode(urlVisits) : "";
  const viewing = !dismissed && urlVisits !== null && urlCode !== "" && urlCode !== ownCode;
  const visits: Visits = viewing ? urlVisits : own;
  const name = viewing ? cleanName(params.get("n")) : ownName;

  const s = summarize(visits);
  const tw = twView(visits, pop);
  const code = encode(visits);
  const shareQuery = (c: string, n: string) => {
    const q = new URLSearchParams();
    if (c) q.set("v", c);
    if (c && n) q.set("n", n);
    return q.toString();
  };
  const shareUrl = `${base}${code ? `?${shareQuery(code, name)}` : ""}`;

  const save = (next: readonly Level[], nm = ownName) => {
    const c = encode(next);
    setStored(c);
    replaceQuery(shareQuery(c, nm));
  };
  const paint = (c: string, lv: Level) => {
    const i = Number(c) - 1;
    const next = [...own];
    next[i] = lv;
    save(next);
  };
  const onMap = (c: string) => {
    setSel(c);
    if (viewing) return;
    const cur = own[Number(c) - 1];
    paint(c, brush === 0 || cur === brush ? 0 : brush);
  };
  const adopt = () => {
    setConfirm(null);
    setStored(urlCode);
    replaceQuery(shareQuery(urlCode, ownName));
  };
  const backToMine = () => {
    setDismissed(true);
    replaceQuery(shareQuery(ownCode, ownName));
  };
  const setName = (raw: string) => {
    const nm = cleanName(raw);
    setStoredName(nm);
    if (ownCode) replaceQuery(shareQuery(ownCode, nm));
  };

  const cells: Record<string, JapanMapCell> = {};
  for (let i = 0; i < N; i++) {
    const lv = visits[i];
    cells[codeAt(i)] = { fill: levelFill(lv), dark: lv === 3, tip: `${prefecture(codeAt(i)).zh}：${LEVEL_LABEL[lv]}` };
  }
  const mapLabel = viewing ? "日本 47 都道府縣踏破地圖（分享連結，只能看）" : `日本 47 都道府縣踏破地圖：點一個縣標成「${BRUSH_TEXT[brush]}」`;
  const selLv = sel ? visits[Number(sel) - 1] : null;

  return (
    <section aria-labelledby="visited-map-title">
      {viewing && (
        <div role="status" data-testid="visited-shared" className="mb-6 rounded-sm border border-(--accent) bg-(--accent-light) p-4 text-sm text-(--text)">
          <p className="leading-relaxed">
            你正在看{name ? `「${name}」` : "別人"}分享的踏破地圖（{s.visited} / 47 縣）。這張只能看；要在上面接著畫，先存成你的。
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => (ownCode ? setConfirm("adopt") : adopt())} className={`${seg} ${segOn}`}>
              存成我的地圖
            </button>
            <button type="button" onClick={backToMine} className={`${seg} ${segOff}`}>
              {ownCode ? "回到我的地圖" : "從空白開始畫我的"}
            </button>
          </div>
        </div>
      )}

      <div className="grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div>
          <h2 id="visited-map-title" className="mb-3 font-serif text-xl text-(--text)">
            {viewing ? "分享的地圖 · Map" : "點你去過的縣 · Map"}
          </h2>
          {!viewing && (
            <div role="group" aria-label="點地圖時標成" className="mb-1 flex flex-wrap items-center gap-2">
              {LEVELS.map((lv) => (
                <button key={lv} type="button" aria-pressed={brush === lv} onClick={() => setBrush(lv)} className={`${seg} inline-flex items-center gap-1.5 ${brush === lv ? segOn : segOff}`}>
                  <Swatch lv={lv} />
                  {BRUSH_TEXT[lv]}
                </button>
              ))}
            </div>
          )}
          {!viewing && <p className="mb-3 text-xs font-light text-(--muted)">選一種，再點地圖上的縣；同一種再點一次＝取消。</p>}

          <JapanMap className="hidden sm:block" cells={cells} sel={sel} onSelect={onMap} ariaLabel={mapLabel} kbdHint="方向鍵移動，Enter 標記" />
          <JapanTileMap
            className="sm:hidden"
            cells={cells}
            sel={sel}
            onSelect={onMap}
            ariaLabel={mapLabel}
            kbdHint="方向鍵移動，Enter 標記"
            corner={
              <div className="text-(--text)" aria-live="polite" data-testid="visited-corner">
                <span className="block text-xs font-light text-(--muted)">踏破率</span>
                <span className="block font-serif text-3xl leading-tight">{pct(s.rate)}</span>
                <span className="block text-xs font-light text-(--muted)">{s.visited} / 47 縣</span>
                <span className="mt-1 block text-sm text-(--accent)">{s.tier.title}</span>
                {sel && selLv !== null && (
                  <span className="mt-1 block text-xs font-light text-(--muted)">
                    {prefecture(sel).zh}：{LEVEL_LABEL[selLv]}
                  </span>
                )}
              </div>
            }
          />
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-light text-(--muted)" aria-label="圖例" data-align-ignore>
            {LEVELS.map((lv) => (
              <li key={lv} className="inline-flex items-center gap-1">
                <Swatch lv={lv} />
                {LEVEL_LABEL[lv]}：{LEVEL_HINT[lv]}
              </li>
            ))}
          </ul>
          {sel && selLv !== null && (
            <p className="mt-2 hidden text-sm font-light text-(--text) sm:block" aria-live="polite">
              {prefecture(sel).zh}：<b className="font-medium">{LEVEL_LABEL[selLv]}</b>
            </p>
          )}

          <VisitedList visits={visits} readOnly={viewing} onSet={paint} />

          {!viewing && s.visited > 0 && (
            <button type="button" onClick={() => setConfirm("clear")} className="mt-4 min-h-11 text-sm font-light text-(--muted) underline underline-offset-2 hover:text-(--warn)">
              全部清除，重新開始
            </button>
          )}
        </div>

        <div className="flex flex-col gap-10">
          <VisitedSummary s={s} tw={tw} pop={pop} visits={visits} who={viewing ? (name ? `${name}` : "對方") : "你"} />
          <VisitedRegions s={s} />
        </div>
      </div>

      <VisitedShare visits={visits} s={s} tw={tw} name={name} url={shareUrl} readOnly={viewing} onName={setName} />

      <ConfirmModal
        open={confirm !== null}
        message={confirm === "clear" ? `清除全部 ${s.visited} 個縣的紀錄？這台裝置上的紀錄會不見（分享出去的網址不受影響）。` : `用這張分享的地圖蓋掉你原本的紀錄（${summarize(own).visited} 縣）？`}
        confirmLabel={confirm === "clear" ? "全部清除" : "蓋掉，存成我的"}
        onCancel={() => setConfirm(null)}
        onConfirm={() => {
          if (confirm === "clear") {
            setConfirm(null);
            setSel(null);
            save(empty());
          } else adopt();
        }}
      />
    </section>
  );
}
