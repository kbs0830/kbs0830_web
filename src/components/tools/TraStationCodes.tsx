"use client";

import { useState } from "react";
import { lineLabel, lookupStations, stationsByLine, isBopomofoQuery, normalizeQuery, TRA_STATIONS, type TraStation } from "@/lib/tra/station-codes";
import TraSortBar from "@/components/tools/TraSortBar";
import type { Locale } from "@/lib/i18n/config";

// 台鐵注音電報略號查詢（2026-12-02）。資料與出處在 lib/tra/station-codes-data.ts。
// 手機注音字型：注音符號用 lang="zh-Hant" 加字型後備清單（Noto Sans TC／PingFang TC／微軟正黑體），不用 Geist（它沒有注音字形，會掉到不一致的後備字型）。
// 英文頁：站名是中文內容，標 lang="zh-Hant"（e2e/i18n 不把它當漏翻）；注音略號不是漢字。

const ZHUYIN_FONT = { fontFamily: '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif' } as const;
const EXAMPLES = ["臺北", "ㄊㄓ", "高雄", "ㄍㄠ", "花蓮"];
const GROUPS = stationsByLine();
type SortKey = "line" | "code" | "name";
const SORTS = [
  { key: "line" as const, zh: "路線順序", en: "Line order" },
  { key: "code" as const, zh: "注音略號", en: "Code (Bopomofo order)" },
  { key: "name" as const, zh: "站名", en: "Name" },
];
// 注音符號的 Unicode 順序就是注音字母順序（ㄅㄆㄇ…ㄩ）；沒有略號的站不管遞增遞減都排最後
function sortFlat(list: TraStation[], key: Exclude<SortKey, "line">, desc: boolean): TraStation[] {
  const dir = desc ? -1 : 1;
  const coll = new Intl.Collator("zh-Hant-u-co-zhuyin");
  return list.toSorted((a, b) => {
    if (key === "code") {
      if (a.code === null || b.code === null) return a.code === b.code ? 0 : a.code === null ? 1 : -1;
      return a.code < b.code ? -dir : a.code > b.code ? dir : 0;
    }
    return coll.compare(a.name, b.name) * dir;
  });
}

function Code({ code, className = "" }: { code: string | null; className?: string }) {
  return code ? (
    <span lang="zh-Hant" style={ZHUYIN_FONT} className={`tracking-wider ${className}`}>{code}</span>
  ) : (
    <span className={`text-(--muted) ${className}`}>—</span>
  );
}

export default function TraStationCodes({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [q, setQ] = useState("臺北");
  const [sort, setSort] = useState<SortKey>("line");
  const [desc, setDesc] = useState(false);
  const hits = lookupStations(q);
  const empty = normalizeQuery(q) === "";
  const byCode = isBopomofoQuery(q);

  return (
    <div>
      <label htmlFor="tra-st" className="block text-xs text-(--muted) tracking-wide">
        {en ? "Station name or code" : "站名或注音略號"}
      </label>
      <input
        id="tra-st"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        lang="zh-Hant"
        style={ZHUYIN_FONT}
        placeholder={en ? "Type a Chinese station name or Bopomofo" : "例：臺北、ㄊㄞ"}
        className="mt-1 w-full min-h-12 rounded-sm border border-(--border) bg-(--bg) px-4 text-2xl font-light text-(--text) focus:border-(--accent) outline-hidden"
      />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={en ? "Examples" : "範例"}>
        {EXAMPLES.map((x) => (
          <button key={x} type="button" lang="zh-Hant" style={ZHUYIN_FONT} onClick={() => setQ(x)} className="min-h-11 min-w-14 rounded-sm border border-(--border) px-3 text-sm text-(--muted) hover:border-(--accent) hover:text-(--accent) transition-colors">
            {x}
          </button>
        ))}
      </div>

      <div className="mt-6" aria-live="polite">
        {empty ? (
          <p className="text-sm text-(--muted)">{en ? "Type a station name (Chinese) or a Bopomofo code." : "輸入站名或注音略號。"}</p>
        ) : hits.length === 0 ? (
          <p className="text-sm text-(--warn)">
            {en ? "No match. Try a shorter name, or a Bopomofo code." : byCode ? "沒有這個略號。注音請用標準符號，「ㄧ」可以打「丨」。" : "沒有這個站名。試試少打幾個字。"}
          </p>
        ) : (
          <ul className="space-y-2">
            {hits.slice(0, 12).map((s) => (
              <li key={`${s.line}/${s.name}`} className="rounded-sm border border-(--border) bg-(--surface) px-4 py-3">
                <div className="flex items-baseline justify-between gap-4">
                  <span lang="zh-Hant" className="text-2xl font-light text-(--text)">{s.name}</span>
                  <Code code={s.code} className="text-3xl text-(--accent)" />
                </div>
                <p className="mt-1 text-xs text-(--muted) font-light">
                  {lineLabel(s.line, en)}
                  {s.code === null && (en ? " · no code in the source table" : " · 來源表上沒有略號")}
                </p>
              </li>
            ))}
            {hits.length > 12 && <li className="text-xs text-(--muted)">{en ? `+${hits.length - 12} more; type more characters.` : `還有 ${hits.length - 12} 筆，多打幾個字縮小範圍。`}</li>}
          </ul>
        )}
      </div>

      <h2 className="mt-12 text-sm font-normal text-(--text) tracking-wide">{en ? "All stations" : "全部車站 · All stations"}</h2>
      <TraSortBar en={en} options={SORTS} value={sort} desc={desc} onChange={(k, d) => { setSort(k); setDesc(d); }} />
      {sort === "line" ? (
        <div className="mt-3 space-y-2">
          {(desc ? GROUPS.toReversed() : GROUPS).map((g) => (
            <details key={g.id} className="group rounded-sm border border-(--border)">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-[15px] font-light text-(--text) [&::-webkit-details-marker]:hidden">
                <span>{en ? g.en : g.zh}</span>
                <span className="text-xs text-(--muted) font-mono">{g.stations.length}</span>
              </summary>
              <ul className="grid grid-cols-2 gap-x-4 border-t border-(--border) px-4 py-2 sm:grid-cols-3">
                {(desc ? g.stations.toReversed() : g.stations).map((s) => (
                  <li key={s.name} className="flex min-h-11 items-center justify-between gap-2 text-sm">
                    <span lang="zh-Hant" className="font-light text-(--text)">{s.name}</span>
                    <Code code={s.code} className="text-sm text-(--accent)" />
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      ) : (
        <ul className="mt-3 grid grid-cols-1 divide-y divide-(--border) border-y border-(--border) sm:grid-cols-2 sm:gap-x-6">
          {sortFlat(TRA_STATIONS, sort, desc).map((s) => (
            <li key={`${s.line}/${s.name}`} className="flex min-h-11 items-center justify-between gap-3 py-1 text-sm">
              <span><span lang="zh-Hant" className="font-light text-(--text)">{s.name}</span> <span className="text-[11px] text-(--muted)">{lineLabel(s.line, en)}</span></span>
              <Code code={s.code} className="text-base text-(--accent)" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
