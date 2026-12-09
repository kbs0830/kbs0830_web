"use client";

import { useState, useSyncExternalStore } from "react";
import { useLocalStorage } from "@/shared/client/hooks";
import { twDate } from "@scripts/lib/tw-time.js";
import { dayIndex, makeQuiz, N5_KANJI, type Question } from "@/features/kanji-jp/lib/kanji-n5";
import type { Locale } from "@/shared/i18n/config";

// N5 漢字每日卡片＋小測驗（TODO J8，2026-11-29）。進度（標了「會了」的字）只存在這個瀏覽器的 localStorage，不用帳號、不上傳。
// 今天的漢字用台灣日期算（每天換一個）；server 端不知道訪客的「今天」，所以那一塊水合後才出現（server 先放同高的空位，不跳版）。
const taipeiToday = () => twDate();

const noop = () => () => {};

export default function KanjiN5({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  // 「會了」的字（localStorage n5-known，字直接接在一起）
  const [raw, setRaw] = useLocalStorage("n5-known");
  const known = new Set([...raw]);
  const today = useSyncExternalStore(noop, taipeiToday, () => "");
  const todayKanji = today ? N5_KANJI[dayIndex(today)] : null;

  const [flipped, setFlipped] = useState(false);
  const [quiz, setQuiz] = useState<Question[] | null>(null);
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [score, setScore] = useState(0);

  const toggle = (ch: string) => {
    const next = new Set(known);
    if (next.has(ch)) next.delete(ch);
    else next.add(ch);
    setRaw([...next].join(""));
  };
  const start = () => {
    setQuiz(makeQuiz(known, 10, Math.random, locale));
    setStep(0);
    setPicked(null);
    setScore(0);
  };
  const q = quiz?.[step];
  const finished = quiz !== null && step >= quiz.length;
  const answer = (c: string) => {
    if (picked || !q) return;
    setPicked(c);
    if (c === q.answer) setScore((s) => s + 1);
  };
  const next = () => {
    setPicked(null);
    setStep((s) => s + 1);
  };

  const btn = "inline-flex items-center min-h-11 px-4 text-sm font-light text-(--accent) border border-(--border) rounded-sm hover:border-(--accent) transition-colors";

  return (
    <div className="space-y-14">
      <section aria-labelledby="n5-today">
        <h2 id="n5-today" className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase mb-4">
          {en ? "Kanji of the day" : "今日の漢字 · Today"}
        </h2>
        <div className="min-h-44">
          {todayKanji && (
            <div className="enter-fade flex flex-wrap items-center gap-x-10 gap-y-4">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                aria-pressed={flipped}
                aria-label={en ? (flipped ? "Press again to hide the readings and meaning" : "Press to show the readings and meaning") : flipped ? "再按一次隱藏讀音和意思" : "按一下看讀音和意思"}
                lang="ja"
                className="size-36 shrink-0 grid place-items-center border border-(--border) rounded-sm text-7xl font-serif text-(--text) hover:border-(--accent) transition-colors"
              >
                {todayKanji.ch}
              </button>
              <dl className={`space-y-2 text-sm font-light ${flipped ? "" : "invisible"}`} aria-hidden={!flipped}>
                <div>
                  <dt className="text-[11px] text-(--muted) font-mono">{en ? "On'yomi (Chinese-derived reading)" : "音読み"}</dt>
                  <dd className="text-lg" lang="ja">{todayKanji.on}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-(--muted) font-mono">{en ? "Kun'yomi (native reading)" : "訓読み"}</dt>
                  <dd className="text-lg" lang="ja">{todayKanji.kun}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-(--muted) font-mono">{en ? "Meaning" : "中文"}</dt>
                  <dd className="text-lg">{en ? todayKanji.en : todayKanji.zh}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>
        <p className="text-xs text-(--muted) font-light mt-3">
          {en ? "Try to recall the reading and the meaning first, then press the character to check. It changes every day; tomorrow at this time it will be the next one." : "先想想怎麼唸、什麼意思，再按字看答案。每天換一個，明天這個時候會是下一個字。"}
        </p>
      </section>

      <section aria-labelledby="n5-quiz">
        <h2 id="n5-quiz" className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase mb-4">
          {en ? "Quiz" : "小測驗 · Quiz"}
        </h2>
        {!quiz ? (
          <div>
            <button type="button" className={btn} onClick={start}>
              {en ? "Start 10 questions (characters not yet marked \"known\" come first)" : "開始 10 題（優先考還沒標「會了」的字）"}
            </button>
          </div>
        ) : finished ? (
          <div className="enter-fade space-y-3">
            <p className="text-lg font-light">
              {en ? `${score} / ${quiz.length} correct` : `${score} / ${quiz.length} 題答對`}
            </p>
            <button type="button" className={btn} onClick={start}>
              {en ? "Another round" : "再來一輪"}
            </button>
          </div>
        ) : q ? (
          <div className="space-y-4">
            <p className="text-[11px] text-(--muted) font-mono">
              {en ? `Question ${step + 1} / ${quiz.length} · ${q.kind === "meaning" ? "Pick the meaning" : "Pick the reading (on'yomi / kun'yomi)"}` : `第 ${step + 1} / ${quiz.length} 題 · ${q.kind === "meaning" ? "選中文意思" : "選讀音（音讀／訓讀）"}`}
            </p>
            <p className="text-6xl font-serif" lang="ja">
              {q.kanji.ch}
            </p>
            <ul className="grid sm:grid-cols-2 gap-2">
              {q.choices.map((c) => {
                const right = picked && c === q.answer;
                const wrong = picked === c && c !== q.answer;
                return (
                  <li key={c}>
                    <button
                      type="button"
                      disabled={picked !== null}
                      onClick={() => answer(c)}
                      className={`w-full min-h-11 px-3 py-2 text-left text-sm font-light border rounded-sm transition-colors ${
                        right ? "border-(--ok) text-(--ok)" : wrong ? "border-(--warn) text-(--warn)" : "border-(--border) hover:border-(--accent)"
                      }`}
                    >
                      <span lang={q.kind === "reading" ? "ja" : undefined}>{c}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <div role="status" className="min-h-6 text-sm font-light text-(--muted)">
              {picked && (en ? (picked === q.answer ? "Correct" : <>The answer is: <span lang={q.kind === "reading" ? "ja" : undefined}>{q.answer}</span></>) : picked === q.answer ? "答對了" : `答案是：${q.answer}`)}
            </div>
            {picked && (
              <button type="button" className={btn} onClick={next}>
                {en ? (step + 1 >= quiz.length ? "See the score" : "Next question") : step + 1 >= quiz.length ? "看成績" : "下一題"}
              </button>
            )}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="n5-all">
        <h2 id="n5-all" className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase mb-1">
          {en ? `All ${N5_KANJI.length} characters` : `全部 ${N5_KANJI.length} 字 · All`}
        </h2>
        <p className="text-xs text-(--muted) font-light mb-4">
          {en ? `Marked as known: ${known.size} / ${N5_KANJI.length}. Click a character to mark or unmark it (saved only in this browser).` : `已標「會了」${known.size} / ${N5_KANJI.length}。點字標記或取消（只存在這個瀏覽器）。`}
        </p>
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
          {N5_KANJI.map((k) => {
            const done = known.has(k.ch);
            return (
              <li key={k.ch}>
                <button
                  type="button"
                  onClick={() => toggle(k.ch)}
                  aria-pressed={done}
                  className={`w-full min-h-11 px-2 py-2 text-center border rounded-sm transition-colors ${
                    done ? "border-(--accent) bg-(--accent-lt) text-(--accent)" : "border-(--border) hover:border-(--accent)"
                  }`}
                >
                  <span className="block text-2xl font-serif" lang="ja">
                    {k.ch}
                  </span>
                  <span className="block text-[10px] text-(--muted) font-light truncate">{en ? k.en : k.zh}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
