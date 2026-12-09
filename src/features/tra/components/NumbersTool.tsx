"use client";

import { useEffect, useRef, useState } from "react";
import { numberLead } from "@/features/tra/lib/lead";
import { readTrainNumber, TRAIN_NUMBER_RULES, type TrainClass } from "@/features/tra/lib/train-numbers";
import type { Locale } from "@/shared/i18n/config";
import AnswerLead from "@/shared/transport/AnswerLead";
import ChartFigure from "@/shared/transport/ChartFigure";
import QueryLayout from "@/shared/transport/QueryLayout";
import SortBar from "@/shared/transport/SortBar";
import TermHint from "@/shared/transport/TermHint";
import TrainInput from "@/shared/transport/TrainInput";
import { useHashSync, writeHash } from "@/shared/transport/hash";
import TypeQuiz from "@/features/tra/components/TypeQuiz";

// 台鐵「車次與車種」分頁（2026-12-03 把車次解讀跟車種辨識併成一個分頁，分頁從 5 個變 4 個）：
// 上半：輸入車次 → 一句結論、號段圖（點一段帶入例子）、號段對照表（收合）；下半：看外觀回答問題認車種。
// 解讀在 features/tra/lib/train-numbers.ts（純函式、有測試、出處寫在檔頭）。網址 #numbers/<車次>；#numbers/type 直接捲到認車種（舊網址 #trains 轉到這）。
const EXAMPLES = ["111", "408", "511", "1006", "3132", "5208"];

/** 號段圖：依 2011 年原則的大分類。點一段＝帶入那一段的例子車次 */
const SEGMENTS: { key: TrainClass[]; range: string; zh: string; en: string; example: string }[] = [
  { key: ["special"], range: "1–90", zh: "專車", en: "Specials", example: "11" },
  { key: ["tze"], range: "101–399", zh: "自強號", en: "Tze-Chiang", example: "111" },
  { key: ["chu"], range: "501–799", zh: "莒光號", en: "Chu-Kuang", example: "511" },
  { key: ["local", "fast-local"], range: "1001–4899", zh: "區間車", en: "Locals", example: "3132" },
  { key: ["extra"], range: "5xxx", zh: "加班車", en: "Extras", example: "5208" },
];

const ruleStart = (range: string) => (range.match(/^\d+/) ? range.match(/^\d+/)![0] : "");

export default function NumbersTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [no, setNo] = useState("111");
  const [desc, setDesc] = useState(false);
  const jump = useRef(false);
  useHashSync("numbers", ([a]) => {
    if (/^\d{1,4}$/.test(a ?? "")) setNo(a);
    else if (a === "type") jump.current = true;
  });
  // 網址要求捲到「認車種」：render 之後才捲（那時分頁已經顯示）
  useEffect(() => {
    if (!jump.current) return;
    jump.current = false;
    document.getElementById("tra-type")?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  });
  const set = (v: string) => {
    setNo(v);
    if (v) writeHash("numbers", [v]);
  };

  const r = readTrainNumber(no, en);
  const lead = numberLead(en, r);
  const err = "error" in r;
  const cls = err ? null : r.cls;
  const rules = desc ? TRAIN_NUMBER_RULES.toReversed() : TRAIN_NUMBER_RULES;

  const query = (
    <TrainInput
      id="nm-no"
      label={en ? "Train number (1–4 digits)" : "車次號碼（1～4 位數）"}
      value={no}
      onChange={set}
      hint={err ? lead.text : undefined}
      hintTone="warn"
      chips={EXAMPLES.map((v) => ({ value: v }))}
      chipsLabel={en ? "Examples" : "範例"}
      describedBy="nm-out"
    />
  );

  return (
    <>
      <QueryLayout query={query} requeryLabel={en ? "Change" : "改查詢"}>
        <div id="nm-out" aria-live="polite" className="min-h-48">
          <AnswerLead tone={lead.tone} sub={en ? "Under the numbering principles of the 2011 renumbering; real trains can be exceptions." : "依 2011 年重整車次的編號原則；實際班次可能有例外。"}>
            {lead.text}
          </AnswerLead>
          <p className="-mt-3 mb-6 text-xs font-light leading-relaxed text-(--muted)">
            {en ? "Why is it " : "為什麼分"}
            <TermHint term={en ? "odd or even" : "單雙數"}>
              {en ? "Odd numbers are “up” (ni-xing) trains and even numbers are “down” (shun-xing) trains. That is the direction type, not north or south by itself; read the destination in the timetable." : "逆行是奇數、順行是偶數。奇偶只告訴你是哪一個方向，不直接等於南下或北上，終點站請看時刻表。"}
            </TermHint>
            ？
          </p>
          <ChartFigure
            title={en ? "Which block is it in?" : "這個號碼落在哪一段"}
            caption={en ? "The five blocks of the 2011 numbering plan. The highlighted block is where your number falls. Tap a block to try an example from it." : "2011 年編號原則的五大段，亮起來的是你輸入的號碼落在哪一段。點一段帶入那一段的例子車次。"}
          >
            <div role="group" aria-label={en ? "Number blocks" : "號段"} className="grid grid-cols-5 gap-1">
              {SEGMENTS.map((s) => {
                const on = cls !== null && s.key.includes(cls);
                return (
                  <button
                    key={s.range}
                    type="button"
                    aria-pressed={on}
                    onClick={() => set(s.example)}
                    className={`flex min-h-16 flex-col items-center justify-center rounded-sm border px-0.5 py-1.5 text-center transition-colors ${on ? "border-(--accent) bg-(--accent-light) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`}
                  >
                    <span className="text-sm font-light leading-tight">{en ? s.en : s.zh}</span>
                    <span className="mt-1 font-mono text-xs leading-tight">{s.range}</span>
                    <span className="sr-only">{en ? `, try ${s.example}` : `，試試 ${s.example}`}</span>
                  </button>
                );
              })}
            </div>
          </ChartFigure>
          {!err && r.notes.length > 0 && (
            <ul className="list-disc space-y-1.5 pl-4 text-xs font-light leading-relaxed text-(--muted)">
              {r.notes.map((n) => (
                <li key={n} className="text-pretty">{n}</li>
              ))}
            </ul>
          )}
          {(cls === "tze" || cls === "extra") && (
            <p className="mt-3 text-xs font-light text-(--muted)">
              {en ? "Puyuma, Taroko and EMU3000 share these numbers. " : "普悠瑪、太魯閣、EMU3000 共用這些號碼，車次分不出車型。"}
              <button type="button" onClick={() => document.getElementById("tra-type")?.scrollIntoView({ block: "start", behavior: "smooth" })} className="inline-flex min-h-11 items-center text-(--accent) underline underline-offset-4">
                {en ? "Tell the type by its looks →" : "看外觀認車種 →"}
              </button>
            </p>
          )}

          <details className="group mt-6 border-y border-(--border)">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-3 text-sm font-light text-(--text) [&::-webkit-details-marker]:hidden">
              <span>
                {en ? "Every number block" : "完整號段對照表"}
                <span className="ml-2 text-xs text-(--muted)">{en ? `${TRAIN_NUMBER_RULES.length + 1} rows` : `${TRAIN_NUMBER_RULES.length + 1} 列`}</span>
              </span>
              <span aria-hidden className="font-mono text-(--muted) transition-transform duration-300 ease-(--ease-ma) group-open:rotate-45">+</span>
            </summary>
            <div className="space-y-3 pb-4">
              <p className="text-xs font-light leading-relaxed text-(--muted) text-pretty">
                {en ? "Tap a row to look up the first number of that block." : "點一列就帶入那一段的第一個車次。"}
              </p>
              <SortBar en={en} options={[{ key: "n", label: en ? "Number" : "車次號" }]} sortKey="n" desc={desc} onChange={(_, d) => setDesc(d)} ascLabel={en ? "Low to high" : "小到大"} descLabel={en ? "High to low" : "大到小"} />
              <ul className="divide-y divide-(--border) border-y border-(--border)">
                {rules.map((row) => (
                  <li key={row.range}>
                    <button type="button" onClick={() => set(ruleStart(row.range))} className="flex min-h-11 w-full gap-4 py-2 text-left transition-colors hover:bg-(--accent-light)/50">
                      <span className="w-24 shrink-0 pt-0.5 font-mono text-sm text-(--accent)">{row.range}</span>
                      <span className="text-sm font-light leading-relaxed text-(--text) text-pretty">{en ? row.en : row.zh}</span>
                    </button>
                  </li>
                ))}
                <li className="flex min-h-11 gap-4 py-2">
                  <span className="w-24 shrink-0 pt-0.5 font-mono text-sm text-(--accent)">{en ? "Odd/even" : "單／雙數"}</span>
                  <span className="text-sm font-light leading-relaxed text-(--text) text-pretty">
                    {en ? "Odd numbers are “up” (ni-xing) trains and even numbers are “down” (shun-xing) trains; the number alone does not say north or south." : "逆行是奇數、順行是偶數。奇偶只告訴你是哪一個方向，不直接等於南下或北上。"}
                  </span>
                </li>
              </ul>
            </div>
          </details>
        </div>
      </QueryLayout>

      <section id="tra-type" aria-labelledby="tra-type-title" className="mt-14 scroll-mt-20">
        <h2 id="tra-type-title" className="font-serif text-2xl font-light text-(--text)">
          {en ? "Tell the type by its looks" : "看外觀認車種"}
        </h2>
        <p className="mb-5 mt-2 max-w-2xl text-sm font-light leading-relaxed text-(--muted)">
          {en ? "The number cannot tell Puyuma from Taroko. Answer a few questions about the train in front of you." : "車次分不出普悠瑪還是太魯閣。回答幾個關於眼前這列車的問題，就能認出來。"}
        </p>
        <TypeQuiz locale={locale} onNumbers={() => document.getElementById("nm-no")?.focus()} />
      </section>
    </>
  );
}
