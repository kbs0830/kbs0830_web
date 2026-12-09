"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import LineChip from "@/features/mrt/components/LineChip";
import LinkButton from "@/features/mrt/components/LinkButton";
import { ENTRIES, codePickList, entryKey, entryOfKey, stName, sysShort } from "@/features/mrt/components/stations";
import AnswerLead from "@/shared/transport/AnswerLead";
import ChartFigure from "@/shared/transport/ChartFigure";
import { fieldLabel } from "@/shared/transport/ChoiceGroup";
import QueryLayout from "@/shared/transport/QueryLayout";
import ResultList from "@/shared/transport/ResultList";
import RouteStrip, { type RouteMark } from "@/shared/transport/RouteStrip";
import SortBar from "@/shared/transport/SortBar";
import StationPicker from "@/shared/transport/StationPicker";
import TermHint from "@/shared/transport/TermHint";
import { goToHash, useHashSync, writeHash } from "@/shared/transport/hash";
import { codeAnswer, KIND_LABEL, krtcKinds, structEn } from "@/features/mrt/lib/answers";
import { formatCode, lineOf, lineStations, LINES, lookup, onMainLine, type KrtcStation } from "@/features/mrt/lib/data";
import { TRTC_TRANSFERS } from "@/features/mrt/lib/platforms";
import type { Locale } from "@/shared/i18n/config";

// 站號查詢（2026-12-02；12-03 改交通共用版型 parts/18.md §10）：選站（站號、站名都能打）→ 一句結論、整條線的站點條（標出這站與轉乘站、點任一站切換）、
// 這條線全部車站的清單（可排序）。網址 #codes/<系統>-<站號>（例 #codes/krtc-R10）；舊的 ?q=BL12 連結也還原。
const DEFAULT = entryOfKey("trtc-BL12");
const SAMPLES = ["trtc-BL12", "trtc-R10", "krtc-R10", "krtc-O5", "klrt-C5"];
// 站點條每站最小寬度：手機 44px（觸控目標 ≥44，整條線橫捲、選到的站自動捲到中間），桌機 30px（滑鼠，WCAG 2.5.8 的 24px 以上）

export default function CodeLookup({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [sel, setSel] = useState(DEFAULT);
  const [sort, setSort] = useState<{ key: "code" | "name"; desc: boolean }>({ key: "code", desc: false });
  const pick = en ? "Station code or name" : "站號或站名";
  const stations = codePickList(en);

  useHashSync("codes", ([key]) => {
    const i = key ? entryOfKey(key) : -1;
    if (i >= 0) setSel(i);
  });
  // 舊連結 ?q=BL12：沒有 hash 參數時用第一筆
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q")?.slice(0, 40);
    if (!q || location.hash.includes("/")) return;
    const h = lookup(q)[0];
    const i = h ? ENTRIES.findIndex((e) => e.st === h.station && e.code === h.code) : -1;
    if (i >= 0) setTimeout(() => setSel(i), 0);
  }, []);

  const choose = (i: number) => {
    setSel(i);
    writeHash("codes", [entryKey(ENTRIES[i])]);
  };
  const chooseCode = (stIdx: number, code: string) => {
    const i = ENTRIES.findIndex((e) => e.st === ENTRIES[stIdx].st && e.code === code);
    if (i >= 0) choose(i);
  };
  /** 點路線：這站在那條線上就留在這站，不在就跳到那條線第一站 */
  const chooseLine = (system: string, prefix: string) => {
    const cur = ENTRIES[sel];
    const same = ENTRIES.findIndex((e) => e.st === cur.st && e.st.system === system && lineOf(e.st.system, e.code)?.prefix === prefix);
    if (same >= 0) return choose(same);
    const first = lineStations(system as "trtc", prefix)[0];
    if (first) choose(ENTRIES.findIndex((e) => e.st === first.station && e.code === first.code));
  };

  const { st, code } = ENTRIES[sel];
  const line = lineOf(st.system, code);
  const answer = codeAnswer(en, st, code);
  const others = st.codes.filter((c) => c !== code);
  const ls = line ? lineStations(st.system, line.prefix) : [];
  const here = ls.findIndex((x) => x.station === st && x.code === code);
  const krtc = st.system === "krtc" || st.system === "klrt" ? (st as KrtcStation) : null;
  const shownLines = LINES.filter((l) => l.prefix.length <= 2 && !["RK", "OT"].includes(l.prefix));

  const marks: RouteMark[] = [];
  ls.forEach((x, i) => {
    if (i === here) marks.push({ at: i, kind: "here", label: en ? "this station" : "這一站" });
    else if (x.station.codes.length > 1) {
      const oc = x.station.codes.filter((c) => c !== x.code).map((c) => formatCode(x.station.system, c));
      marks.push({ at: i, kind: "wait", label: en ? `change to ${oc.join(", ")}` : `可轉乘 ${oc.join("、")}` });
    }
  });

  // 站點條很長：選到的站捲到中間
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = strip.current;
    const box = el?.parentElement;
    if (!el || !box || here < 0) return;
    const x = ((here + 0.5) / ls.length) * el.scrollWidth - box.clientWidth / 2;
    box.scrollTo({ left: Math.max(0, x), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [sel, here, ls.length]);

  const rows = ls.map((x, i) => ({ ...x, i }));
  const sorted = rows.toSorted((a, b) => (sort.key === "code" ? a.i - b.i : (en ? a.station.en.localeCompare(b.station.en, "en") : a.station.zh.localeCompare(b.station.zh, "zh-Hant")) || a.i - b.i));
  const list = sort.desc ? sorted.toReversed() : sorted;
  const idxOf = (x: (typeof ls)[number]) => ENTRIES.findIndex((e) => e.st === x.station && e.code === x.code);

  const query = (
    <>
      <StationPicker id="mrt-code-in" label={`${pick}${en ? " (for example BL12, R10, Formosa)" : "（例如 BL12、R10、美麗島）"}`} stations={stations} value={sel} onChange={choose} en={en} />
      <div>
        <p className={fieldLabel}>{en ? "Examples" : "範例"}</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={en ? "Examples" : "範例"}>
          {SAMPLES.map((k) => {
            const i = entryOfKey(k);
            const e = ENTRIES[i];
            return (
              <button key={k} type="button" aria-pressed={sel === i} onClick={() => choose(i)} className={`min-h-11 rounded-sm border px-3 text-sm font-light transition-colors ${sel === i ? "border-(--accent) bg-(--accent-lt) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}>
                {formatCode(e.st.system, e.code)} {stName(e.st, en)}
              </button>
            );
          })}
        </div>
      </div>
      <div>
        <p className={fieldLabel}>{en ? "Or tap a line to see all of it" : "或點一條路線看整條線"}</p>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label={en ? "Lines" : "路線"}>
          {shownLines.map((l) => (
            <button key={`${l.system}-${l.prefix}`} type="button" aria-pressed={line?.prefix === l.prefix && line.system === l.system} onClick={() => chooseLine(l.system, l.prefix)} className={`inline-flex min-h-11 items-center gap-2 rounded-sm border px-3 text-sm font-light transition-colors ${line?.prefix === l.prefix && line.system === l.system ? "border-(--accent) bg-(--accent-lt) text-(--text)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}>
              <span aria-hidden className="inline-block size-3 shrink-0 rounded-[2px] border border-black/10" style={{ background: `#${l.color}` }} />
              {en ? `${sysShort(l.system, true)} ${l.en}` : `${sysShort(l.system, false)}${l.zh}`}
            </button>
          ))}
        </div>
      </div>
      <p className="flex flex-wrap items-center gap-x-4 text-xs font-light text-(--muted)">
        <span>{en ? "Terms:" : "名詞："}</span>
        <TermHint term={en ? "Station code" : "站號"}>{en ? "Line letters plus a number, such as BL12. Taipei pads to two digits (BL01), Kaohsiung does not (R3). The same code can exist in both cities." : "路線字母加數字，例如 BL12。台北補成兩位（BL01），高雄不補零（R3）；兩個城市可能有同一個站號。"}</TermHint>
        <TermHint term={en ? "Interchange" : "轉乘站"}>{en ? "A station served by two lines. It has one code per line, so one station can be both BL12 and R10." : "兩條線交會的站，一條線一個站號，所以同一站可以同時是 BL12 和 R10。"}</TermHint>
      </p>
    </>
  );

  return (
    <QueryLayout query={query} requery={`${formatCode(st.system, code)} ${stName(st, en)}`} requeryLabel={en ? "Change" : "改查詢"}>
      <div id="mrt-code-out" aria-live="polite">
        <AnswerLead sub={answer.sub}>{answer.text}</AnswerLead>

        {others.length > 0 && (
          <div className="mb-2">
            <p className={fieldLabel}>{en ? "Lines at this station (tap to see that line)" : "這站的路線（點了看那條線）"}</p>
            <div role="group" aria-label={en ? "Lines at this station" : "這站的路線"} className="flex flex-wrap gap-1.5">
              {st.codes.map((c) => (
                <button key={c} type="button" aria-pressed={c === code} onClick={() => chooseCode(sel, c)} className={`inline-flex min-h-11 items-center gap-2 rounded-sm border px-3 text-sm font-light transition-colors ${c === code ? "border-(--accent) bg-(--accent-lt)" : "border-(--border) hover:text-(--accent)"}`}>
                  <LineChip system={st.system} code={c} />
                  <span className={c === code ? "text-(--text)" : "text-(--muted)"}>{en ? lineOf(st.system, c)?.en : lineOf(st.system, c)?.zh}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {ls.length > 0 ? (
          <ChartFigure
            title={en ? `${line?.en}: all ${ls.length} stations` : `${line?.zh}：全線 ${ls.length} 站`}
            scroll
            scrollHint={en ? "← swipe to see the whole line →" : "← 左右滑動看整條線 →"}
            caption={en ? "Each mark is one station on the line, in code order. The ▼ is this station, ◆ marks stations where you can change lines. Tap any station to look it up." : "每個點是這條線的一站，依站號排列。▼ 是你查的這一站，◆ 是可以轉乘的站；點任何一站就改查那一站。"}
          >
            <div ref={strip} style={{ "--n": ls.length } as CSSProperties} className="min-w-[calc(var(--n)*44px)] lg:min-w-[calc(var(--n)*30px)]">
              <RouteStrip
                en={en}
                vertical={!en}
                stations={ls.map((x) => ({ name: `${formatCode(x.station.system, x.code)} ${stName(x.station, en)}`, short: en ? formatCode(x.station.system, x.code) : x.station.zh }))}
                marks={marks}
                onStationClick={(i) => choose(idxOf(ls[i]))}
                actionLabel={() => (en ? "Look up " : "改查 ")}
                label={en ? `${line?.en}, ${ls.length} stations` : `${line?.zh}，共 ${ls.length} 站`}
              />
            </div>
          </ChartFigure>
        ) : (
          !onMainLine(st.system, code) && (
            <p className="my-6 text-sm font-light leading-relaxed text-(--muted)">{en ? "This station is on a short branch, so there is no station strip. Neighbouring stations on a branch are not listed here." : "這一站在支線上，這裡不畫站點條，也不列前後站。"}</p>
          )
        )}

        {krtc && (
          <p className="mb-6 flex flex-wrap items-center gap-x-3 text-sm font-light text-(--muted)">
            <span>
              {en
                ? `${KIND_LABEL[krtcKinds(krtc.platform)[st.codes.indexOf(code)] ?? krtcKinds(krtc.platform)[0]].en}, ${structEn(krtc.struct)} (official site)`
                : `${krtc.struct}・${krtc.platform}（高捷官網）`}
            </span>
            <LinkButton onClick={() => goToHash("platforms", [st.system, st.codes[0]])}>{en ? "Platform diagram" : "看月台示意圖"}</LinkButton>
          </p>
        )}
        {!krtc && TRTC_TRANSFERS.some((t) => t.zh === st.zh) && (
          <p className="mb-6 text-sm font-light text-(--muted)">
            <LinkButton onClick={() => goToHash("platforms", ["trtc", TRTC_TRANSFERS.find((t) => t.zh === st.zh)!.codes[0]])}>{en ? "Platform diagram for this interchange" : "看這個轉乘站的月台示意圖"}</LinkButton>
          </p>
        )}

        {ls.length > 0 && (
          <details className="group border-y border-(--border)">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm text-(--text) [&::-webkit-details-marker]:hidden">
              <span>
                {en ? `Full station list of the ${line?.en}` : `${line?.zh}全部車站清單`}
                <span className="ml-2 text-xs font-light text-(--muted)">{en ? `${ls.length} stations, sortable` : `${ls.length} 站，可排序`}</span>
              </span>
              <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
            </summary>
            <div className="pb-6">
              <SortBar
                en={en}
                options={[{ key: "code", label: en ? "Code" : "站號" }, { key: "name", label: en ? "Name" : "站名" }]}
                sortKey={sort.key}
                desc={sort.desc}
                onChange={(key, desc) => setSort({ key, desc })}
                descLabel={en ? "Z to A / high to low" : "大到小"}
                ascLabel={en ? "A to Z / low to high" : "小到大"}
              />
              <ResultList
                label={en ? "Stations on this line" : "這條線的車站"}
                rows={list}
                rowKey={(r) => r.code}
                initial={8}
                moreLabel={(n) => (en ? `Show ${n} more` : `再顯示 ${n} 站`)}
                columns={[
                  { key: "code", header: en ? "Code" : "站號", primary: true, width: "6rem", cell: (r) => <LineChip system={r.station.system} code={r.code} /> },
                  {
                    key: "name",
                    header: en ? "Station" : "站名",
                    bare: true,
                    cell: (r) => (
                      <LinkButton onClick={() => choose(idxOf(r))} className={r.station === st && r.code === code ? "text-(--accent)" : ""}>
                        {stName(r.station, en)}
                        <span className="sr-only">{en ? ": look up" : "：改查這站"}</span>
                      </LinkButton>
                    ),
                  },
                  {
                    key: "x",
                    header: en ? "Change to" : "可轉乘",
                    cell: (r) => <span className="text-sm font-light text-(--text)">{r.station.codes.filter((c) => c !== r.code).map((c) => formatCode(r.station.system, c)).join(en ? ", " : "、") || "—"}</span>,
                  },
                ]}
              />
            </div>
          </details>
        )}
      </div>
    </QueryLayout>
  );
}
