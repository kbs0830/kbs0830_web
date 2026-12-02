"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import LineChip from "@/components/mrt/LineChip";
import SortBar from "@/components/mrt/SortBar";
import { formatCode, lineLength, lineOf, lookup, sortStations, neighbors, ordinalOf, SYSTEMS, type CodeHit, type KrtcStation, type SortDir, type SortKey, type Station } from "@/lib/mrt/data";
import type { Locale } from "@/lib/i18n/config";

// 輸入站號（BL12）或站名，看是哪一站、哪條線、第幾站。全部在瀏覽器算；網址 ?q=BL12 可以分享
const SAMPLES = ["BL12", "R10", "O5", "G14", "C5"];
const SAMPLES_NAME_ZH = ["美麗島", "古亭"];
const SAMPLES_NAME_EN = ["Formosa", "Guting"];
const label = "text-[13px] text-(--muted) font-mono tracking-wide";

const name = (s: Station, en: boolean) => (en ? s.en : s.zh);

export default function CodeLookup({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const params = useSearchParams();
  const [q, setQ] = useState(() => params.get("q")?.slice(0, 40) ?? "BL12");
  const set = (v: string) => {
    const t = v.slice(0, 40);
    setQ(t);
    history.replaceState(null, "", t ? `?${new URLSearchParams({ q: t })}` : location.pathname);
  };
  const [sk, setSk] = useState<SortKey>("code");
  const [sd, setSd] = useState<SortDir>("asc");
  const hits = sortHits(lookup(q), sk, sd, en);
  const samples = [...SAMPLES, ...(en ? SAMPLES_NAME_EN : SAMPLES_NAME_ZH)];
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <label htmlFor="mrt-code-in" className={label}>
          {en ? "Station code or name (for example BL12, R10, Formosa)" : "站號或站名（例如 BL12、R10、美麗島）"}
        </label>
        <input
          id="mrt-code-in"
          type="search"
          value={q}
          onChange={(e) => set(e.target.value)}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-describedby="mrt-code-out"
          className="w-full min-h-12 bg-transparent border border-(--border) rounded-sm px-3 py-2.5 text-xl text-(--text) focus:outline-hidden focus:border-(--accent)"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label={en ? "Examples" : "範例"}>
          {samples.map((s) => (
            <button key={s} type="button" onClick={() => set(s)} className="min-h-11 px-4 text-base border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors">
              {s}
            </button>
          ))}
        </div>
      </div>

      {hits.length > 1 && <SortBar keyValue={sk} dir={sd} en={en} onChange={(k, d) => { setSk(k); setSd(d); }} />}

      <div id="mrt-code-out" aria-live="polite" className="space-y-4">
        {q.trim() === "" ? null : hits.length === 0 ? (
          <p className="text-base font-light text-(--muted)">
            {en ? "No station matches. Try a code such as BL12 or part of a station name in English." : "找不到這個站號或站名。試試 BL12 這樣的站號，或站名的一部分。"}
          </p>
        ) : (
          hits.map((h) => <Card key={`${h.station.system}-${h.station.zh}-${h.code}`} station={h.station} code={h.code} en={en} />)
        )}
      </div>
    </div>
  );
}

function Card({ station: st, code, en }: { station: Station; code: string; en: boolean }) {
  const line = lineOf(st.system, code);
  const sys = SYSTEMS[st.system];
  const nb = neighbors(st, code);
  const ord = ordinalOf(st, code);
  const total = lineLength(st.system, code);
  const others = st.codes.filter((c) => c !== code);
  const krtc = st.system === "krtc" ? (st as KrtcStation) : null;
  return (
    <section className="border border-(--border) rounded-sm bg-(--surface) px-4 py-4 space-y-3">
      <p className="text-[13px] text-(--muted) font-mono">{en ? sys.en : sys.zh}</p>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <LineChip system={st.system} code={code} big />
        <h3 className="text-2xl font-light text-(--text)">{name(st, en)}</h3>
        {!en && <span className="text-sm text-(--muted) font-light">{st.en}</span>}
      </div>
      <p className="text-base font-light text-(--text)">
        {line ? (en ? line.en : line.zh) : ""}
        {ord && total ? (en ? ` · station ${ord} of ${total}` : `　第 ${ord} 站（這條線共 ${total} 站）`) : ""}
      </p>
      {others.length > 0 && (
        <p className="text-base font-light text-(--text) flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-(--muted)">{en ? "Also on" : "轉乘／另一個站號"}</span>
          {others.map((c) => (
            <LineChip key={c} system={st.system} code={c} />
          ))}
        </p>
      )}
      {(nb.prev || nb.next) && (
        <p className="text-sm font-light text-(--muted)">
          {nb.prev && (
            <span>
              {en ? "Previous: " : "前一站："}
              {formatCode(nb.prev.station.system, nb.prev.code)} {name(nb.prev.station, en)}
            </span>
          )}
          {nb.prev && nb.next && "　"}
          {nb.next && (
            <span>
              {en ? "Next: " : "下一站："}
              {formatCode(nb.next.station.system, nb.next.code)} {name(nb.next.station, en)}
            </span>
          )}
        </p>
      )}
      {krtc && (
        <p className="text-sm font-light text-(--muted)">
          {en ? `${platformEn(krtc.platform)}, ${structEn(krtc.struct)} (official site)` : `${krtc.struct}・${krtc.platform}（高捷官網）`}
        </p>
      )}
    </section>
  );
}

export function platformEn(p: string): string {
  return p
    .replace("側疊式月台", "stacked side platforms")
    .replace("島式月台", "island platform")
    .replace("側式月台", "side platforms")
    .replace(" / ", " / ");
}
export function structEn(s: string): string {
  return s.replace("地下車站", "underground station").replace("高架車站", "elevated station").replace("平面車站", "at-grade station").replace("地面車站", "at-grade station");
}

function sortHits(hits: CodeHit[], key: SortKey, dir: SortDir, en: boolean): CodeHit[] {
  // 站名搜尋會回「站」、站號搜尋回「站號」：先按站排序，再把同站的站號順序留著
  const order = sortStations(hits.map((h) => ({ ...h.station, hit: h, codes: [h.code] })), key, dir, en);
  return order.map((o) => o.hit);
}
