"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { toRomaji } from "@/features/kanji-jp/lib/romaji";
import CopyText from "@/shared/tool-kit/CopyText";
import type { Locale } from "@/shared/i18n/config";

// 假名轉羅馬字：護照式、標準ヘボン式、訓令式三種一次看。全部在瀏覽器算；網址 ?k=やまだ+たろう 可以分享
const SAMPLES: { k: string }[] = [
  { k: "やまだ たろう" },
  { k: "いとう ゆうこ" },
  { k: "なんば しんいち" },
  { k: "はっとり けんた" },
];
const label = "text-[13px] text-(--muted) font-mono tracking-wide";

export default function RomajiTool({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const params = useSearchParams();
  const [kana, setKana] = useState(() => params.get("k")?.slice(0, 60) ?? "やまだ たろう");
  const sync = (v: string) => history.replaceState(null, "", `${v ? `?${new URLSearchParams({ k: v })}` : location.pathname}${location.hash}`);
  const r = toRomaji(kana, en ? "en" : "zh");
  const rows = r.ok
    ? ([
        { id: "passport", name: en ? "Passport (Hepburn, MOFA)" : "護照式（外務省ヘボン式）", note: en ? "All caps. Long vowels dropped, n→m before b/m/p." : "全大寫。長音不寫、b／m／p 前的 ん 寫 M。", v: r.passport },
        { id: "hepburn", name: en ? "Standard Hepburn" : "標準ヘボン式", note: en ? "Macrons for long vowels (ō, ū); n' before a vowel or y." : "長音用 macron（ō、ū）、ん 後接母音加撇號。", v: r.hepburn },
        { id: "kunrei", name: en ? "Kunrei-shiki" : "訓令式", note: en ? "si, ti, tu, hu, zi; circumflex for long vowels." : "し→si、ち→ti、つ→tu、ふ→hu；長音用 ^。", v: r.kunrei },
      ] as const)
    : [];
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <label htmlFor="romaji-in" className={label}>
          {en ? "Name in hiragana or katakana (family name and given name separated by a space)" : "假名（平假名或片假名，姓與名用空白分開）"}
        </label>
        <input
          id="romaji-in"
          value={kana}
          onChange={(e) => {
            setKana(e.target.value.slice(0, 60));
            sync(e.target.value.slice(0, 60));
          }}
          lang="ja"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!r.ok && kana.trim() !== ""}
          aria-describedby="romaji-out"
          className="w-full min-h-12 bg-transparent border border-(--field-border) rounded-sm px-3 py-2.5 text-xl text-(--text) focus:outline-hidden focus:border-(--accent)"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label={en ? "Examples" : "範例"}>
          {SAMPLES.map((s) => (
            <button
              key={s.k}
              type="button"
              lang="ja"
              onClick={() => {
                setKana(s.k);
                sync(s.k);
              }}
              className="min-h-11 px-4 text-base border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors"
            >
              {s.k}
            </button>
          ))}
        </div>
      </div>

      <div id="romaji-out" aria-live="polite">
        {r.ok ? (
          <ul className="space-y-3">
            {rows.map((row) => (
              <li key={row.id} className="border border-(--border) rounded-sm bg-(--surface) px-4 py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
                <div className="min-w-0 flex-1 basis-56">
                  <p className="text-[13px] text-(--muted) font-mono">{row.name}</p>
                  <p className={`mt-1 text-2xl break-words font-light ${row.id === "passport" ? "text-(--accent)" : "text-(--text)"}`}>{row.v}</p>
                  <p className="mt-1 text-sm font-light text-(--muted)">{row.note}</p>
                </div>
                <CopyText text={row.v} locale={locale} />
              </li>
            ))}
          </ul>
        ) : kana.trim() ? (
          <p className="text-base font-light text-(--warn)">{r.error}</p>
        ) : (
          <p className="text-base font-light text-(--muted)">{en ? "Enter kana to convert." : "輸入假名就會轉換。"}</p>
        )}
      </div>
    </div>
  );
}
