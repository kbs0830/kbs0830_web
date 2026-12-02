"use client";

import { useState } from "react";
import TraSortBar from "@/components/tools/TraSortBar";
import { QUIZ, TRAIN_TYPES, type TrainType } from "@/lib/tra/train-types";
import type { Locale } from "@/lib/i18n/config";

// 台鐵列車辨識（2026-12-02）：回答幾個問題 → 判斷車種，加車種總表。資料與出處在 lib/tra/train-types.ts。
// 沒有放照片（沒有自己有權使用的），用文字描述外觀。

type TypeSort = "default" | "reserved" | "name";
const TYPE_SORTS = [
  { key: "default" as const, zh: "常見度", en: "Most common first" },
  { key: "reserved" as const, zh: "對號與否", en: "Reserved or not" },
  { key: "name" as const, zh: "名稱", en: "Name" },
];
const RES_RANK = { yes: 0, tour: 1, no: 2 } as const;
function sortTypes(sort: TypeSort, desc: boolean, en: boolean): TrainType[] {
  const dir = desc ? -1 : 1;
  const coll = new Intl.Collator(en ? "en" : "zh-Hant-u-co-zhuyin");
  const base = TRAIN_TYPES.map((t, i) => ({ t, i }));
  return base.toSorted((a, b) => {
    const c = sort === "reserved" ? RES_RANK[a.t.reserved] - RES_RANK[b.t.reserved] : sort === "name" ? coll.compare(en ? a.t.en : a.t.zh, en ? b.t.en : b.t.zh) : a.i - b.i;
    return (c || a.i - b.i) * dir;
  }).map((x) => x.t);
}

const RESERVED = {
  yes: { zh: "對號", en: "Reserved" },
  no: { zh: "不對號", en: "Unreserved" },
  tour: { zh: "專案行程", en: "Tour booking" },
} as const;

function TypeCard({ t, en, open = false }: { t: TrainType; en: boolean; open?: boolean }) {
  const rows: [string, string][] = [
    [en ? "Look" : "外觀", en ? t.lookEn : t.lookZh],
    [en ? "Seats" : "座位", en ? t.seatEn : t.seatZh],
    [en ? "Stops" : "停靠", en ? t.stopsEn : t.stopsZh],
    [en ? "Number" : "車次", en ? t.numberEn : t.numberZh],
  ];
  return (
    <details open={open} className="group rounded-sm border border-(--border) bg-(--surface)">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-base font-light text-(--text)">{en ? t.en : t.zh}</span>
          <span className="block text-xs text-(--muted) font-light text-pretty">{en ? t.oneEn : t.oneZh}</span>
        </span>
        <span className="shrink-0 rounded-sm border border-(--border) px-2 py-0.5 text-[11px] text-(--muted)">{en ? RESERVED[t.reserved].en : RESERVED[t.reserved].zh}</span>
      </summary>
      <dl className="border-t border-(--border) px-4 py-3 space-y-2 text-sm font-light leading-relaxed">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[3.5rem_1fr] gap-3">
            <dt className="text-xs text-(--muted) pt-0.5">{k}</dt>
            <dd className="text-(--text) text-pretty">{v}</dd>
          </div>
        ))}
        {(en ? t.noteEn : t.noteZh) && <p className="text-xs text-(--muted) text-pretty">{en ? t.noteEn : t.noteZh}</p>}
      </dl>
    </details>
  );
}

export default function TraTrains({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [path, setPath] = useState<string[]>(["start"]);
  const [result, setResult] = useState<TrainType | null>(null);
  const [sort, setSort] = useState<TypeSort>("default");
  const [desc, setDesc] = useState(false);
  const node = QUIZ[path[path.length - 1]];
  const numbersHref = en ? "/en/tools/tra#numbers" : "/tools/tra#numbers"; // 同頁換分頁：用原生 <a>，hashchange 才會觸發 Tabs

  const pick = (o: (typeof node.options)[number]) => {
    if (o.result) setResult(TRAIN_TYPES.find((t) => t.id === o.result) ?? null);
    else if (o.next) setPath([...path, o.next]);
  };
  const back = () => {
    if (result) setResult(null);
    else if (path.length > 1) setPath(path.slice(0, -1));
  };
  const restart = () => {
    setPath(["start"]);
    setResult(null);
  };

  return (
    <div>
      <section aria-live="polite" className="rounded-sm border border-(--border) bg-(--surface) px-4 py-4">
        {result ? (
          <>
            <p className="text-xs text-(--muted)">{en ? "It looks like" : "最可能是"}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-light text-(--accent) leading-snug">{en ? result.en : result.zh}</p>
            <p className="mt-2 text-sm font-light text-(--text) text-pretty">{en ? result.oneEn : result.oneZh}</p>
            <div className="mt-4">
              <TypeCard t={result} en={en} open />
            </div>
            <p className="mt-3 text-xs text-(--muted) font-light text-pretty">
              {en ? "Paint schemes change with special liveries and refits, so treat this as a guide. " : "塗裝會因改色、彩繪活動而不同，這只是參考。"}
              <a href={numbersHref} className="text-(--accent) underline underline-offset-4 decoration-(--border)">
                {en ? "Check the train number →" : "再用車次確認 →"}
              </a>
            </p>
          </>
        ) : (
          <>
            <p className="text-xs text-(--muted) font-mono">{en ? `Question ${path.length}` : `第 ${path.length} 題`}</p>
            <p className="mt-1 text-xl sm:text-2xl font-light leading-snug text-(--text) text-pretty">{en ? node.qEn : node.qZh}</p>
            <div className="mt-4 grid gap-2">
              {node.options.map((o) => (
                <button key={o.zh} type="button" onClick={() => pick(o)} className="min-h-12 rounded-sm border border-(--border) bg-(--bg) px-4 py-2 text-left text-[15px] font-light text-(--text) hover:border-(--accent) hover:text-(--accent) transition-colors text-pretty">
                  {en ? o.en : o.zh}
                </button>
              ))}
            </div>
          </>
        )}
        {(result || path.length > 1) && (
          <div className="mt-4 flex gap-4 text-sm">
            <button type="button" onClick={back} className="min-h-11 text-(--muted) hover:text-(--accent) transition-colors">{en ? "← Back" : "← 上一步"}</button>
            <button type="button" onClick={restart} className="min-h-11 text-(--muted) hover:text-(--accent) transition-colors">{en ? "Start over" : "重新開始"}</button>
          </div>
        )}
      </section>

      <h2 className="mt-12 text-sm font-normal text-(--text) tracking-wide">{en ? "All train types" : "車種總表 · All types"}</h2>
      <TraSortBar en={en} options={TYPE_SORTS} value={sort} desc={desc} onChange={(k, d) => { setSort(k); setDesc(d); }} />
      <div className="mt-3 space-y-2">
        {sortTypes(sort, desc, en).map((t) => (
          <TypeCard key={t.id} t={t} en={en} />
        ))}
      </div>
    </div>
  );
}
