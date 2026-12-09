"use client";

import { useState, type ReactNode } from "react";
import { codeLead, type Seg } from "@/features/tra/lib/lead";
import { isBopomofoQuery, lineLabel, lookupStations, normalizeQuery, stationsByLine, TRA_STATIONS, type TraStation } from "@/features/tra/lib/station-codes";
import type { Locale } from "@/shared/i18n/config";
import AnswerLead from "@/shared/transport/AnswerLead";
import QueryLayout from "@/shared/transport/QueryLayout";
import SortBar from "@/shared/transport/SortBar";
import TermHint from "@/shared/transport/TermHint";
import { fieldLabel } from "@/shared/transport/ChoiceGroup";

// 台鐵注音電報略號查詢（2026-12-02；12-03 改交通共用版型，原本是 TraStationCodes.tsx）。資料與出處在 features/tra/lib/station-codes-data.ts。
// 手機注音字型：注音符號用 lang="zh-Hant" 加字型後備清單（Noto Sans TC／PingFang TC／微軟正黑體），不用 Geist（它沒有注音字形，會掉到不一致的後備字型）。
// 英文頁：站名是中文內容，標 lang="zh-Hant"（e2e/i18n 不把它當漏翻）；注音略號不是漢字。
const ZHUYIN_FONT = { fontFamily: '"Noto Sans TC","PingFang TC","Microsoft JhengHei","Heiti TC",sans-serif' } as const;
const EXAMPLES = ["臺北", "ㄊㄓ", "高雄", "ㄍㄠ", "花蓮"];
const GROUPS = stationsByLine();
type SortKey = "line" | "code" | "name";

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
    <span className={`text-(--muted) ${className}`}>—<span className="sr-only"> (no code)</span></span>
  );
}

const segs = (list: Seg[]): ReactNode[] => list.map((s, i) => (typeof s === "string" ? s : <span key={i} lang="zh-Hant" style={ZHUYIN_FONT}>{s.zh}</span>));

export default function CodesTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [q, setQ] = useState("臺北");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "line", desc: false });
  const hits = lookupStations(q);
  const byCode = isBopomofoQuery(q);
  const lead = codeLead(en, normalizeQuery(q), hits, byCode);
  const { key, desc } = sort;
  // 從下面的清單點一站：結果在上面，要捲上去看
  const pick = (name: string) => {
    setQ(name);
    document.getElementById("cd-out")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  };

  const query = (
    <div>
      <label htmlFor="cd-q" className={fieldLabel}>
        {en ? "Station name (Chinese) or Bopomofo code" : "站名或注音略號"}
      </label>
      <input
        id="cd-q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        lang="zh-Hant"
        style={ZHUYIN_FONT}
        placeholder={en ? "Type a Chinese station name or Bopomofo" : "例：臺北、ㄊㄞ"}
        aria-describedby="cd-out"
        className="min-h-12 w-full rounded-sm border border-(--field-border) bg-transparent px-4 py-2 text-xl font-light text-(--text) focus:border-(--accent) focus:outline-hidden"
      />
      <div role="group" aria-label={en ? "Examples" : "範例"} className="mt-2 flex flex-wrap gap-1.5">
        {EXAMPLES.map((x) => (
          <button
            key={x}
            type="button"
            lang="zh-Hant"
            style={ZHUYIN_FONT}
            aria-pressed={q === x}
            onClick={() => setQ(x)}
            className={`min-h-11 min-w-14 rounded-sm border px-3 text-sm transition-colors ${q === x ? "border-(--accent) bg-(--accent-light) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}
          >
            {x}
          </button>
        ))}
      </div>
      <p className="mt-3 text-xs font-light leading-relaxed text-(--muted)">
        {en ? "What is a " : "什麼是"}
        <TermHint term={en ? "Bopomofo telegraph code" : "注音電報略號"}>
          {en ? "A telegraph code the TRA used, written in Bopomofo (Zhuyin) symbols instead of the Japanese-era kana code. It is no longer official but still turns up in internal notes and on freight wagons." : "台鐵以前發電報用的代號，用注音符號代替日治時期的日語假名電碼。現在已廢止，但內部傳真和貨車側面還看得到。"}
        </TermHint>
        {en ? "?" : "？"}
      </p>
    </div>
  );

  return (
    <QueryLayout query={query} requeryLabel={en ? "Change" : "改查詢"}>
      <div id="cd-out" aria-live="polite" className="min-h-48">
        <AnswerLead tone={lead.tone}>{segs(lead.segs)}</AnswerLead>
        {hits.length > 0 && (
          <ul className="space-y-2">
            {hits.slice(0, 8).map((s) => (
              <li key={`${s.line}/${s.name}`} className="rounded-sm border border-(--border) bg-(--surface)/40 px-4 py-3">
                <div className="flex items-baseline justify-between gap-4">
                  <button type="button" lang="zh-Hant" onClick={() => setQ(s.name)} className="-my-2 min-h-11 text-left text-2xl font-light text-(--text) hover:text-(--accent)">
                    {s.name}
                  </button>
                  <Code code={s.code} className="text-3xl text-(--accent)" />
                </div>
                <p className="mt-1 text-xs font-light text-(--muted)">
                  {lineLabel(s.line, en)}
                  {s.code === null && (en ? " · no code in the source table" : " · 來源表上沒有略號")}
                </p>
              </li>
            ))}
            {hits.length > 8 && <li className="text-xs text-(--muted)">{en ? `+${hits.length - 8} more; type more characters.` : `還有 ${hits.length - 8} 筆，多打幾個字縮小範圍。`}</li>}
          </ul>
        )}

        <details className="group mt-8 border-y border-(--border)">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
            <span>
              {en ? "All stations" : "全部車站"}
              <span className="ml-2 text-xs text-(--muted)">{en ? `${TRA_STATIONS.length} stations on ${GROUPS.length} lines` : `${GROUPS.length} 條線、${TRA_STATIONS.length} 站`}</span>
            </span>
            <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
          </summary>
          <div className="space-y-3 pb-4">
            <SortBar
              en={en}
              options={[
                { key: "line" as const, label: en ? "Line order" : "路線順序" },
                { key: "code" as const, label: en ? "Code" : "注音略號" },
                { key: "name" as const, label: en ? "Name" : "站名" },
              ]}
              sortKey={key}
              desc={desc}
              onChange={(k, d) => setSort({ key: k, desc: d })}
              ascLabel={en ? "Ascending" : "遞增"}
              descLabel={en ? "Descending" : "遞減"}
            />
            {key === "line" ? (
              <div className="space-y-2">
                {(desc ? GROUPS.toReversed() : GROUPS).map((g) => (
                  <details key={g.id} className="group rounded-sm border border-(--border)">
                    <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
                      <span>{en ? g.en : g.zh}</span>
                      <span className="font-mono text-xs text-(--muted)">{g.stations.length}</span>
                    </summary>
                    <ul className="grid grid-cols-2 gap-x-4 border-t border-(--border) px-4 py-2 sm:grid-cols-3">
                      {(desc ? g.stations.toReversed() : g.stations).map((s) => (
                        <li key={s.name}>
                          <button type="button" onClick={() => pick(s.name)} className="flex min-h-11 w-full items-center justify-between gap-2 text-sm hover:text-(--accent)">
                            <span lang="zh-Hant" className="font-light text-(--text)">{s.name}</span>
                            <Code code={s.code} className="text-sm text-(--accent)" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            ) : (
              <ul className="grid grid-cols-1 divide-y divide-(--border) border-y border-(--border) sm:grid-cols-2 sm:gap-x-6">
                {sortFlat(TRA_STATIONS, key, desc).map((s) => (
                  <li key={`${s.line}/${s.name}`}>
                    <button type="button" onClick={() => pick(s.name)} className="flex min-h-11 w-full items-center justify-between gap-3 py-1 text-left text-sm hover:text-(--accent)">
                      <span>
                        <span lang="zh-Hant" className="font-light text-(--text)">{s.name}</span> <span className="text-xs text-(--muted)">{lineLabel(s.line, en)}</span>
                      </span>
                      <Code code={s.code} className="text-base text-(--accent)" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
      </div>
    </QueryLayout>
  );
}
