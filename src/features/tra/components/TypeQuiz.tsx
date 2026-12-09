"use client";

import { useState } from "react";
import { QUIZ, TRAIN_TYPES, type TrainType } from "@/features/tra/lib/train-types";
import type { Locale } from "@/shared/i18n/config";
import SortBar from "@/shared/transport/SortBar";
import StatusPill from "@/shared/transport/StatusPill";

// 台鐵車種辨識（2026-12-02；12-03 改交通共用版型，原本是 TraTrains.tsx）：回答幾個問題 → 判斷車種，加車種總表（收在「全部車種」裡）。
// 資料與出處在 features/tra/lib/train-types.ts。沒有放照片（沒有自己有權使用的），用文字描述外觀。
type TypeSort = "default" | "reserved" | "name";
const RES_RANK = { yes: 0, tour: 1, no: 2 } as const;
const RESERVED = {
  yes: { zh: "對號座", en: "Reserved" },
  no: { zh: "不對號", en: "Unreserved" },
  tour: { zh: "專案行程", en: "Tour booking" },
} as const;

function sortTypes(sort: TypeSort, desc: boolean, en: boolean): TrainType[] {
  const dir = desc ? -1 : 1;
  const coll = new Intl.Collator(en ? "en" : "zh-Hant-u-co-zhuyin");
  return TRAIN_TYPES.map((t, i) => ({ t, i }))
    .toSorted((a, b) => {
      const c = sort === "reserved" ? RES_RANK[a.t.reserved] - RES_RANK[b.t.reserved] : sort === "name" ? coll.compare(en ? a.t.en : a.t.zh, en ? b.t.en : b.t.zh) : a.i - b.i;
      return (c || a.i - b.i) * dir;
    })
    .map((x) => x.t);
}

function TypeCard({ t, en, open = false }: { t: TrainType; en: boolean; open?: boolean }) {
  const rows: [string, string][] = [
    [en ? "Look" : "外觀", en ? t.lookEn : t.lookZh],
    [en ? "Seats" : "座位", en ? t.seatEn : t.seatZh],
    [en ? "Stops" : "停靠", en ? t.stopsEn : t.stopsZh],
    [en ? "Number" : "車次", en ? t.numberEn : t.numberZh],
  ];
  return (
    <details open={open} className="group rounded-sm border border-(--border) bg-(--surface)/40">
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 py-2 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block text-base font-light text-(--text)">{en ? t.en : t.zh}</span>
          <span className="block text-xs font-light text-(--muted) text-pretty">{en ? t.oneEn : t.oneZh}</span>
        </span>
        <StatusPill tone={t.reserved === "yes" ? "ok" : t.reserved === "tour" ? "limited" : "none"} className="shrink-0">
          {en ? RESERVED[t.reserved].en : RESERVED[t.reserved].zh}
        </StatusPill>
      </summary>
      <dl className="space-y-2 border-t border-(--border) px-4 py-3 text-sm font-light leading-relaxed">
        {rows.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[3.5rem_1fr] gap-3">
            <dt className="pt-0.5 text-xs text-(--muted)">{k}</dt>
            <dd className="text-pretty text-(--text)">{v}</dd>
          </div>
        ))}
        {(en ? t.noteEn : t.noteZh) && <p className="text-xs text-(--muted) text-pretty">{en ? t.noteEn : t.noteZh}</p>}
      </dl>
    </details>
  );
}

const optionCls = "min-h-12 rounded-sm border border-(--border) px-4 py-2 text-left text-sm font-light text-(--text) text-pretty transition-colors hover:border-(--accent) hover:text-(--accent)";
const linkBtn = "min-h-11 text-sm text-(--muted) underline-offset-4 transition-colors hover:text-(--accent) hover:underline";

export default function TypeQuiz({ locale = "zh-Hant", onNumbers }: { locale?: Locale; onNumbers: () => void }) {
  const en = locale === "en";
  const [path, setPath] = useState<string[]>(["start"]);
  const [result, setResult] = useState<TrainType | null>(null);
  const [sort, setSort] = useState<{ key: TypeSort; desc: boolean }>({ key: "default", desc: false });
  const node = QUIZ[path[path.length - 1]];

  const pick = (o: (typeof node.options)[number]) => {
    if (o.result) setResult(TRAIN_TYPES.find((t) => t.id === o.result) ?? null);
    else if (o.next) setPath([...path, o.next]);
  };
  const back = () => (result ? setResult(null) : path.length > 1 && setPath(path.slice(0, -1)));
  const restart = () => {
    setPath(["start"]);
    setResult(null);
  };

  return (
    <div className="max-w-2xl">
      <section aria-live="polite" className="rounded-sm border border-(--border) bg-(--surface)/40 px-4 py-4">
        {result ? (
          <>
            <p className="text-xs text-(--muted)">{en ? "It looks like" : "最可能是"}</p>
            <p className="mt-1 text-2xl font-light leading-snug text-(--text) sm:text-3xl">{en ? result.en : result.zh}</p>
            <p className="mt-2 text-sm font-light text-(--text) text-pretty">{en ? result.oneEn : result.oneZh}</p>
            <div className="mt-4">
              <TypeCard t={result} en={en} open />
            </div>
            <p className="mt-3 text-xs font-light text-(--muted) text-pretty">
              {en ? "Paint schemes change with special liveries and refits, so treat this as a guide. " : "塗裝會因改色、彩繪活動而不同，這只是參考。"}
              <button type="button" onClick={onNumbers} className="inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4">
                {en ? "Check the train number →" : "再用車次確認 →"}
              </button>
            </p>
          </>
        ) : (
          <>
            <p className="font-mono text-xs text-(--muted)">{en ? `Question ${path.length}` : `第 ${path.length} 題`}</p>
            <p className="mt-1 text-xl font-light leading-snug text-(--text) text-pretty sm:text-2xl">{en ? node.qEn : node.qZh}</p>
            <div className="mt-4 grid gap-2">
              {node.options.map((o) => (
                <button key={o.zh} type="button" onClick={() => pick(o)} className={optionCls}>
                  {en ? o.en : o.zh}
                </button>
              ))}
            </div>
          </>
        )}
        {(result || path.length > 1) && (
          <div className="mt-4 flex gap-4">
            <button type="button" onClick={back} className={linkBtn}>{en ? "← Back" : "← 上一步"}</button>
            <button type="button" onClick={restart} className={linkBtn}>{en ? "Start over" : "重新開始"}</button>
          </div>
        )}
      </section>

      <details className="group mt-6 border-y border-(--border)">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
          <span>
            {en ? `All ${TRAIN_TYPES.length} train types` : `全部車種（${TRAIN_TYPES.length} 種）`}
            <span className="ml-2 text-xs text-(--muted)">{en ? "look, seats, stops, number" : "外觀、座位、停靠、車次"}</span>
          </span>
          <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
        </summary>
        <div className="space-y-3 pb-4">
          <SortBar
            en={en}
            options={[
              { key: "default" as const, label: en ? "Most common" : "常見度" },
              { key: "reserved" as const, label: en ? "Reserved or not" : "對號與否" },
              { key: "name" as const, label: en ? "Name" : "名稱" },
            ]}
            sortKey={sort.key}
            desc={sort.desc}
            onChange={(key, desc) => setSort({ key, desc })}
            descLabel={sort.key === "default" ? (en ? "Rarest first" : "少見在前") : undefined}
            ascLabel={sort.key === "default" ? (en ? "Common first" : "常見在前") : undefined}
          />
          <div className="space-y-2">
            {sortTypes(sort.key, sort.desc, en).map((t) => (
              <TypeCard key={t.id} t={t} en={en} />
            ))}
          </div>
        </div>
      </details>
    </div>
  );
}
