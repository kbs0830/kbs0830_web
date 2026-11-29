"use client";

import { useState, useSyncExternalStore } from "react";
import { dayIndex, makeQuiz, N5_KANJI, type Question } from "@/lib/tools/kanji-n5";

// N5 漢字每日卡片＋小測驗（TODO J8，2026-11-29）。進度（標了「會了」的字）只存在這個瀏覽器的 localStorage，不用帳號、不上傳。
// 今天的漢字用台灣日期算（每天換一個）；server 端不知道訪客的「今天」，所以那一塊水合後才出現（server 先放同高的空位，不跳版）。
const KEY = "n5-known";
const taipeiToday = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Taipei" }).format(new Date());

// localStorage 的「會了」清單：用 useSyncExternalStore 讀（server 端一律空），寫入後通知訂閱者
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const readRaw = () => {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return ""; // 無痕模式讀不到：當成沒有進度
  }
};
const writeKnown = (set: Set<string>) => {
  try {
    localStorage.setItem(KEY, [...set].join(""));
  } catch {}
  listeners.forEach((l) => l());
};
const noop = () => () => {};

export default function KanjiN5() {
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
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
    writeKnown(next);
  };
  const start = () => {
    setQuiz(makeQuiz(known));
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
          今日の漢字 · Today
        </h2>
        <div className="min-h-44">
          {todayKanji && (
            <div className="enter-fade flex flex-wrap items-center gap-x-10 gap-y-4">
              <button
                type="button"
                onClick={() => setFlipped((f) => !f)}
                aria-pressed={flipped}
                aria-label={flipped ? "再按一次隱藏讀音和意思" : "按一下看讀音和意思"}
                className="size-36 shrink-0 grid place-items-center border border-(--border) rounded-sm text-7xl font-serif text-(--text) hover:border-(--accent) transition-colors"
              >
                {todayKanji.ch}
              </button>
              <dl className={`space-y-2 text-sm font-light ${flipped ? "" : "invisible"}`} aria-hidden={!flipped}>
                <div>
                  <dt className="text-[11px] text-(--muted) font-mono">音読み</dt>
                  <dd className="text-lg">{todayKanji.on}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-(--muted) font-mono">訓読み</dt>
                  <dd className="text-lg">{todayKanji.kun}</dd>
                </div>
                <div>
                  <dt className="text-[11px] text-(--muted) font-mono">中文</dt>
                  <dd className="text-lg">{todayKanji.zh}</dd>
                </div>
              </dl>
            </div>
          )}
        </div>
        <p className="text-xs text-(--muted) font-light mt-3">先想想怎麼唸、什麼意思，再按字看答案。每天換一個，明天這個時候會是下一個字。</p>
      </section>

      <section aria-labelledby="n5-quiz">
        <h2 id="n5-quiz" className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase mb-4">
          小測驗 · Quiz
        </h2>
        {!quiz ? (
          <div>
            <button type="button" className={btn} onClick={start}>
              開始 10 題（優先考還沒標「會了」的字）
            </button>
          </div>
        ) : finished ? (
          <div className="enter-fade space-y-3">
            <p className="text-lg font-light">
              {score} / {quiz.length} 題答對
            </p>
            <button type="button" className={btn} onClick={start}>
              再來一輪
            </button>
          </div>
        ) : q ? (
          <div className="space-y-4">
            <p className="text-[11px] text-(--muted) font-mono">
              第 {step + 1} / {quiz.length} 題 · {q.kind === "meaning" ? "選中文意思" : "選讀音（音讀／訓讀）"}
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
                      {c}
                    </button>
                  </li>
                );
              })}
            </ul>
            <div role="status" className="min-h-6 text-sm font-light text-(--muted)">
              {picked && (picked === q.answer ? "答對了" : `答案是：${q.answer}`)}
            </div>
            {picked && (
              <button type="button" className={btn} onClick={next}>
                {step + 1 >= quiz.length ? "看成績" : "下一題"}
              </button>
            )}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="n5-all">
        <h2 id="n5-all" className="text-[11px] text-(--muted) font-mono tracking-[0.2em] uppercase mb-1">
          全部 {N5_KANJI.length} 字 · All
        </h2>
        <p className="text-xs text-(--muted) font-light mb-4">
          已標「會了」{known.size} / {N5_KANJI.length}。點字標記或取消（只存在這個瀏覽器）。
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
                  <span className="block text-[10px] text-(--muted) font-light truncate">{k.zh}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
