"use client";

import { useEffect, useState } from "react";
import { COMMON_KANJI, findCommon, findPair } from "@/features/kanji-jp/lib/kanji-common";
import type { KanjiEntry, KanjiStatus } from "@/features/kanji-jp/lib/kanji-status";
import type { Locale } from "@/shared/i18n/config";

// 台灣跟日本寫法不同的常見漢字：輸入一個字或點下面的清單，看日文寫法、讀音、例詞（2026-12-02，流量研究 #11）。
// 字表在 features/kanji-jp/lib/kanji-common.ts（100 字，依文化庁「常用漢字表」）；輸入框接受繁體字或日文新字體。
export default function KanjiLookup({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [q, setQ] = useState("發");
  const ch = [...q.trim()].find((c) => findPair(c) || findCommon(c)) ?? [...q.trim()][0] ?? "";
  const pair = ch ? findPair(ch) : null;
  const common = ch ? findCommon(ch) : null;
  // 常用／人名用漢字清單＋讀音（約 100KB）只在這裡才載入，不進首屏
  const [lookup, setLookup] = useState<((c: string) => KanjiStatus) | null>(null);
  const [readingText, setReadingText] = useState<((e: KanjiEntry) => string) | null>(null);
  useEffect(() => {
    let alive = true;
    void import("@/features/kanji-jp/lib/kanji-status").then((m) => {
      if (!alive) return;
      setLookup(() => m.lookupKanji);
      setReadingText(() => m.readingText);
    });
    return () => {
      alive = false;
    };
  }, []);
  const st = ch && lookup ? lookup(ch) : null;
  const isHan = /\p{Script=Han}/u.test(ch);

  return (
    <section aria-labelledby="kl-title" className="space-y-4">
      <h2 id="kl-title" className="text-base font-normal text-(--text) tracking-wide">
        {en ? "Characters written differently in Taiwan and Japan" : "台灣跟日本寫法不同的常見漢字"}
      </h2>
      <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
        {en ? "Type one character (Traditional Chinese or Japanese form)" : "輸入一個字（繁體字或日文寫法都可以）"}
        <input
          value={q}
          onChange={(e) => setQ(e.target.value.slice(0, 8))}
          onFocus={(e) => e.currentTarget.select()}
          lang="zh-Hant"
          autoComplete="off"
          aria-label={en ? "Character to look up" : "要查的字"}
          className="min-h-12 w-full bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-2xl text-(--text) font-serif focus:outline-hidden focus:border-(--accent)"
        />
      </label>

      <div className="border-y border-(--border) py-4 space-y-2" aria-live="polite">
        {pair ? (
          <>
            <p className="font-serif text-4xl leading-tight">
              <span lang="zh-Hant">{pair.tw}</span> <span className="text-(--muted) text-2xl">→</span> <span lang="ja" className="text-(--accent)">{pair.jp}</span>
            </p>
            {common ? (
              <>
                <p className="text-base font-light text-(--text)">
                  <span className="font-mono text-[11px] text-(--muted) tracking-wide">{en ? "Readings　" : "讀音　"}</span>
                  <span lang="ja">{common.reading}</span>
                </p>
                <p className="text-base font-light text-(--text)">
                  <span className="font-mono text-[11px] text-(--muted) tracking-wide">{en ? "Example　" : "例詞　"}</span>
                  <span lang="ja" className="font-serif text-xl">{common.word}</span>
                  <span lang="ja" className="text-(--muted)">（{common.wordKana}）</span>
                  {en ? ` ${common.en}` : ` ${common.zh}`}
                </p>
              </>
            ) : st?.status === "pair" && st.entry && readingText ? (
              <p className="text-base font-light text-(--text)">
                <span className="font-mono text-[11px] text-(--muted) tracking-wide">{en ? "Readings　" : "讀音　"}</span>
                <span lang="ja">{readingText(st.entry)}</span>
              </p>
            ) : (
              <p className="text-base font-light text-(--muted)">{en ? "In the full table (200+ pairs), but not in the 100 common ones below, so no example word is listed." : "有在完整對照表（200 多組），不在下面的常見 100 字，所以沒有列例詞。"}</p>
            )}
          </>
        ) : st?.status === "same" || st?.status === "variant" ? (
          <>
            <p className="font-serif text-4xl leading-tight">
              <span lang="ja">{st.ch}</span>
            </p>
            <p className="text-base font-light text-(--text) text-pretty">
              {st.status === "same"
                ? en
                  ? "Same form in Taiwan and Japan: it is on Japan's Jōyō or Jinmeiyō kanji list and has no different Taiwanese form in this table."
                  : "台日同形：這個字在日本的常用漢字／人名用漢字清單裡，而且對照表裡沒有另一種寫法，兩邊寫法一樣。"
                : en
                  ? "Only an old or variant form used in Japanese personal names. Normal Japanese text uses another form, which this table does not list."
                  : "這是日本只用在人名的舊字體／異體；一般日文會用另一種寫法，這張表沒有收那組對照。"}
            </p>
            {readingText ? (
              <p className="text-base font-light text-(--text)">
                <span className="font-mono text-[11px] text-(--muted) tracking-wide">{en ? "Readings　" : "讀音　"}</span>
                <span lang="ja">{readingText(st.entry)}</span>
              </p>
            ) : null}
          </>
        ) : st?.status === "missing" ? (
          <p className="text-base font-light text-(--text) text-pretty">
            <span lang="zh-Hant" className="font-serif text-xl">{ch}</span>{" "}
            {isHan
              ? en
                ? "is not covered: it is not on Japan's Jōyō or Jinmeiyō kanji list and not in this table, so I cannot say whether it is the same form. It may be a rare kanji or a Simplified Chinese form."
                : "沒收錄：不在日本常用漢字／人名用漢字清單，也不在這張對照表，沒辦法判斷寫法是否相同。可能是表外的冷僻字，或簡體字。"
              : en
                ? "is not a kanji, so there is nothing to look up."
                : "不是漢字，沒有可以查的對照。"}
          </p>
        ) : null}
      </div>

      <div role="group" aria-label={en ? "Common characters" : "常見 100 字"} className="grid grid-cols-5 gap-2 sm:grid-cols-10">
        {COMMON_KANJI.map((k) => (
          <button
            key={k.tw}
            type="button"
            aria-pressed={pair?.tw === k.tw}
            onClick={() => setQ(k.tw)}
            className={`min-h-11 rounded-sm border text-lg font-serif transition-colors ${pair?.tw === k.tw ? "border-(--accent) bg-(--accent-lt) text-(--accent)" : "border-(--border) text-(--text) hover:border-(--accent)"}`}
          >
            <span lang="zh-Hant">{k.tw}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-(--muted) font-light leading-relaxed">
        {en ? "Source: forms follow the Agency for Cultural Affairs' Jōyō Kanji List (2010) against Taiwan's standard Traditional forms; readings and examples are chosen for everyday signs and places." : "依據：日文寫法依文化庁「常用漢字表」（2010），對照台灣教育部標準字體的繁體字形；讀音跟例詞挑日常看板、地名會看到的。"}
        {" "}
        {en ? "Same-form check and readings: " : "同形判斷與讀音："}
        <a href="https://www.edrdg.org/wiki/index.php/KANJIDIC_Project" target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">KANJIDIC2</a>
        {en ? " (EDRDG, CC BY-SA 4.0)." : "（EDRDG，CC BY-SA 4.0）。"}
      </p>
    </section>
  );
}
