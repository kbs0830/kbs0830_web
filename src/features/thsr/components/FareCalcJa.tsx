"use client";

import { useState } from "react";
import { useJson } from "@/shared/client/hooks";
import { isJpyRate } from "@/features/jpy/lib/jpy-rate-guard";
import type { JpyRate } from "@/features/jpy/lib/jpy-rate";
import { EARLY_BIRD_RATES, FARE_STATIONS_JA, earlyBird, fare, type FareClass } from "@/features/thsr/lib/fares";

// 台湾新幹線（高鉄）の運賃計算（日文版 /ja/tools/thsr，2026-12-09）：乗る駅・降りる駅を選ぶと、指定席・自由席・ビジネスの大人片道運賃と早割の目安、円換算。
// 運賃は features/thsr/data/fares.json（TDX から一度だけ取得した静的データ）。円換算は /api/jpy-rate（サーバー側 10 分キャッシュ、税関チェックと同じ）を
// 市場レートとして使う。取れなければ円の列を出さないだけ（台湾ドルの運賃は常に出る）。
const field = "w-full min-w-0 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) focus:outline-hidden focus:border-(--accent)";
const lbl = "flex min-w-0 flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide";
const nt = (n: number) => n.toLocaleString("en-US");
/** 円は 10 円単位に丸めた目安 */
const yen = (twd: number, rate: number) => (Math.round(twd / rate / 10) * 10).toLocaleString("en-US");

const CLASSES: { id: FareClass; name: string; note: string }[] = [
  { id: "standard", name: "標準車両（指定席）", note: "いちばん一般的な席。座席指定あり" },
  { id: "nonReserved", name: "自由席", note: "当日のみ・座席の保証なし" },
  { id: "business", name: "ビジネス車両", note: "日本のグリーン車に相当" },
];

export default function FareCalcJa() {
  const [from, setFrom] = useState(1); // 台北
  const [to, setTo] = useState(6); // 台中
  const data = useJson<JpyRate>("/api/jpy-rate", undefined, isJpyRate);
  const rate = data && data !== "error" ? (data.trend.at(-1)?.rate ?? null) : null;
  const std = fare("standard", from, to);

  const picker = (label: string, value: number, set: (n: number) => void) => (
    <label className={lbl}>
      {label}
      <select value={value} onChange={(e) => set(Number(e.target.value))} className={field}>
        {FARE_STATIONS_JA.map((s, i) => (
          <option key={s} value={i}>
            {s}
            {i === 11 ? "（高雄）" : ""}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <section aria-labelledby="fare-calc-title" className="mt-8">
      <h2 id="fare-calc-title" className="font-serif text-xl font-light text-(--text)">
        運賃を調べる
      </h2>
      <div className="mt-4 grid grid-cols-[1fr_auto_1fr] items-end gap-2">
        {picker("乗る駅", from, setFrom)}
        <button
          type="button"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
          aria-label="乗る駅と降りる駅を入れ替える"
          className="mb-0.5 flex size-11 items-center justify-center rounded-sm border border-(--border) text-(--muted) hover:border-(--accent) hover:text-(--accent)"
        >
          <span aria-hidden>⇄</span>
        </button>
        {picker("降りる駅", to, setTo)}
      </div>

      <div aria-live="polite" className="mt-6">
        {std === null ? (
          <p className="text-sm font-light text-(--muted)">乗る駅と降りる駅は別の駅を選んでください。</p>
        ) : (
          <>
            <p className="text-sm font-light text-(--text)">
              {FARE_STATIONS_JA[from]} → {FARE_STATIONS_JA[to]}（大人・片道）
            </p>
            <ul className="mt-3 divide-y divide-(--border) border-y border-(--border)">
              {CLASSES.map((c) => {
                const v = fare(c.id, from, to)!;
                return (
                  <li key={c.id} className="flex items-baseline justify-between gap-4 py-3">
                    <span className="min-w-0">
                      <span className="block text-sm text-(--text)">{c.name}</span>
                      <span className="block text-xs font-light text-(--muted)">{c.note}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-mono text-lg text-(--text)">{nt(v)}元</span>
                      {rate && <span className="block text-xs font-light text-(--muted)">約{yen(v, rate)}円</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-xs font-light leading-relaxed text-(--muted)">
              早割（指定席・5日前まで、席数限定）：
              {EARLY_BIRD_RATES.map((r, i) => (
                <span key={r}>
                  {i > 0 && "／"}
                  {Math.round((1 - r) * 100)}%引き <span className="font-mono text-(--text)">{nt(earlyBird(std, r))}元</span>
                </span>
              ))}
              。子供（6〜11歳）は半額です。
            </p>
            <p className="mt-2 text-xs font-light leading-relaxed text-(--muted)">
              {rate
                ? `円は市場レート（1円＝${rate}台湾ドル）で換算した目安です。カードの請求額や両替のレートとは異なります。`
                : data === "error"
                  ? "為替レートを取得できなかったため、台湾ドルのみ表示しています。"
                  : "為替レートを読み込み中…"}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
