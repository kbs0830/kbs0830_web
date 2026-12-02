"use client";

import { useState } from "react";
import TraSortBar from "@/components/tools/TraSortBar";
import { readTrainNumber, TRAIN_NUMBER_RULES } from "@/lib/tra/train-numbers";
import type { Locale } from "@/lib/i18n/config";

// 台鐵車次秘密（2026-12-02）。解讀在 lib/tra/train-numbers.ts（純函式、有測試、出處寫在檔頭）；這支只有畫面。
// 手機優先：輸入框在第一屏、結果大字、範例鈕與規則表的點擊範圍 ≥44px。

const EXAMPLES = ["111", "408", "511", "1006", "3132", "5208"];

const CLS_TONE: Record<string, string> = {
  tze: "border-(--accent) text-(--accent)",
  chu: "border-(--accent) text-(--accent)",
  extra: "border-(--accent) text-(--accent)",
  local: "border-(--border) text-(--text)",
  "fast-local": "border-(--border) text-(--text)",
  special: "border-(--border) text-(--text)",
  unknown: "border-(--warn)/60 text-(--warn)",
};

export default function TraTrainNumbers({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [q, setQ] = useState("111");
  const [desc, setDesc] = useState(false);
  const r = readTrainNumber(q, en);
  const err = "error" in r ? r.error : null;

  return (
    <div>
      <label htmlFor="tra-no" className="block text-xs text-(--muted) tracking-wide">
        {en ? "Train number" : "輸入車次"}
      </label>
      <input
        id="tra-no"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        inputMode="numeric"
        autoComplete="off"
        maxLength={8}
        placeholder={en ? "e.g. 111" : "例：111"}
        className="mt-1 w-full min-h-12 rounded-sm border border-(--border) bg-(--bg) px-4 text-3xl font-light tracking-wider text-(--text) font-mono focus:border-(--accent) outline-hidden"
      />
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={en ? "Examples" : "範例"}>
        {EXAMPLES.map((x) => (
          <button key={x} type="button" onClick={() => setQ(x)} className="min-h-11 min-w-14 rounded-sm border border-(--border) px-3 font-mono text-sm text-(--muted) hover:border-(--accent) hover:text-(--accent) transition-colors">
            {x}
          </button>
        ))}
      </div>

      <div className="mt-6" aria-live="polite">
        {err === "empty" && <p className="text-sm text-(--muted)">{en ? "Type a number of 1 to 4 digits." : "輸入 1～4 位數的車次。"}</p>}
        {err === "format" && <p className="text-sm text-(--warn)">{en ? "Only digits, 1 to 4 of them." : "只能輸入 1～4 位的數字。"}</p>}
        {err === "range" && <p className="text-sm text-(--warn)">{en ? "Train numbers start at 1." : "車次從 1 開始。"}</p>}
        {!err && !("error" in r) && (
          <section className={`rounded-sm border bg-(--surface) px-4 py-4 ${CLS_TONE[r.cls]}`}>
            <p className="text-xs text-(--muted) font-mono">{en ? `No. ${r.number}` : `${r.number} 次`}</p>
            <p className="mt-1 text-2xl sm:text-3xl font-light leading-snug text-(--text)">{r.title}</p>
            {r.scope && <p className="mt-2 text-base font-light text-(--text) leading-relaxed text-pretty">{r.scope}</p>}
            <p className="mt-3 inline-block rounded-sm border border-(--border) px-3 py-1 text-sm text-(--text)">{en ? r.direction.en : r.direction.zh}</p>
            <ul className="mt-3 space-y-2 text-xs text-(--muted) font-light leading-relaxed list-disc pl-4">
              {r.notes.map((n) => (
                <li key={n} className="text-pretty">{n}</li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <h2 className="mt-12 text-sm font-normal text-(--text) tracking-wide">{en ? "The rules at a glance" : "規則總覽 · Rules"}</h2>
      <p className="mt-2 text-xs text-(--muted) font-light leading-relaxed text-pretty">
        {en
          ? "These are the numbering principles for the 28 September 2011 renumbering, as compiled publicly (see the note below). Real trains can break the pattern, and numbers are reassigned at timetable changes, so check the TRA timetable for the train you are actually taking."
          : "這是 2011 年 9 月 28 日台鐵全面重整車次時的編號原則（公開整理，出處在下方說明）。實際班次可能有例外，改點時也會調整，要搭哪一班請以台鐵時刻表為準。"}
      </p>
      <TraSortBar en={en} options={[{ key: "n", zh: "車次號", en: "Number" }]} value="n" desc={desc} onChange={(_, d) => setDesc(d)} ascLabel={["小到大 ↑", "Low to high ↑"]} descLabel={["大到小 ↓", "High to low ↓"]} />
      <div className="mt-3 divide-y divide-(--border) border-y border-(--border)">
        {(desc ? TRAIN_NUMBER_RULES.toReversed() : TRAIN_NUMBER_RULES).map((row) => (
          <div key={row.range} className="flex gap-4 py-3">
            <span className="w-24 shrink-0 font-mono text-sm text-(--accent)">{row.range}</span>
            <span className="text-[15px] sm:text-sm font-light text-(--text) leading-relaxed text-pretty">{en ? row.en : row.zh}</span>
          </div>
        ))}
        <div className="flex gap-4 py-3">
          <span className="w-24 shrink-0 font-mono text-sm text-(--accent)">{en ? "Odd/even" : "單／雙數"}</span>
          <span className="text-[15px] sm:text-sm font-light text-(--text) leading-relaxed text-pretty">
            {en ? "Odd numbers are “up” (ni-xing) trains and even numbers are “down” (shun-xing) trains; the number alone does not say north or south, so read the destination in the timetable." : "逆行是奇數、順行是偶數。奇偶只告訴你是哪一個方向，不直接等於南下或北上，終點站請看時刻表。"}
          </span>
        </div>
      </div>
    </div>
  );
}
