"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_DOC_CHARS, MAX_QUESTION_CHARS, MIN_DOC_CHARS, chunkDocument } from "@/features/ai/lib/doc-qa";

// 私有文件問答示範（H8，2026-11-30）：POST /api/chat/private { doc, question } → 純文字串流，用到的段落索引在 x-passages 標頭。
// 文件跟答案只放在這個頁面的記憶體裡（重新整理就沒了），伺服器也只在這次請求裡用，不存檔、不寫紀錄。
// 畫面上的「依據段落」是用同一份 chunkDocument 在瀏覽器切的，所以伺服器只需要回第幾段。

const SAMPLE = `【星野咖啡豆店 · 常見問題】

營業時間
實體店面位於高雄市鹽埕區，週一至週五早上九點到下午六點營業，週六早上十點到下午四點，週日與國定假日公休。網路訂單二十四小時都可以下單，假日下的單會在下一個上班日處理。

運送與運費
訂單滿九百元免運費，未滿九百元運費八十元。下單後約三到五個工作天送達，離島與偏遠地區會多一天。咖啡豆都是接單後才烘焙，所以出貨前會有一到兩天的烘焙時間。

退換貨
商品收到後七天內，未開封的咖啡豆可以申請退貨，請附上訂單編號與商品照片。已經開封的咖啡豆因為食品衛生的關係，除非有瑕疵，否則無法退貨。退款會在收到退貨後五個工作天內退回原付款方式。

會員與優惠
註冊會員後，每筆訂單累積百分之三的回饋金，一百點可以折抵一元。生日當月寄送一包二百公克的贈豆。團購十包以上請來信詢價，會依數量另外報價。`;

const SUGGESTIONS = ["週日有營業嗎？", "開封過的豆子可以退貨嗎？", "訂單多少錢免運費？", "你們有賣咖啡機嗎？"];

type Result = { question: string; answer: string; passages: string[]; notFound: boolean };

export default function PrivateDocChat() {
  const [doc, setDoc] = useState("");
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");
  const ctrlRef = useRef<AbortController | null>(null);

  useEffect(() => () => ctrlRef.current?.abort(), []);

  const docLen = [...doc.trim()].length;
  const tooLong = docLen > MAX_DOC_CHARS;

  async function ask(q: string) {
    const text = q.trim();
    if (!text || busy) return;
    const usedDoc = doc.trim();
    setError("");
    setBusy(true);
    setSlow(false);
    setResult({ question: text, answer: "", passages: [], notFound: false });
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    const slowTimer = setTimeout(() => setSlow(true), 6000);
    try {
      const res = await fetch("/api/chat/private", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({ doc: usedDoc, question: text }),
      });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(j?.error ?? `失敗（${res.status}）`);
      }
      let idx: number[] = [];
      try {
        idx = JSON.parse(res.headers.get("x-passages") ?? "[]") as number[];
      } catch {}
      const chunks = chunkDocument(usedDoc);
      const passages = idx.map((i) => chunks[i]).filter((c): c is string => typeof c === "string");
      setResult({ question: text, answer: "", passages, notFound: idx.length === 0 });
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        setResult((cur) => (cur ? { ...cur, answer: cur.answer + value } : cur));
      }
    } catch (e) {
      if (!ctrl.signal.aborted) {
        setResult(null);
        setError(e instanceof Error ? e.message : "AI 暫時無法使用");
      }
    } finally {
      clearTimeout(slowTimer);
      setBusy(false);
      setSlow(false);
    }
  }

  const btn =
    "pill-3/7.5 py-1.5 min-h-11 text-xs border border-(--border) rounded-full text-(--text) hover:border-(--accent) hover:text-(--accent) transition-colors disabled:opacity-50 disabled:hover:border-(--border) disabled:hover:text-(--text)";

  return (
    <div className="max-w-3xl">
      <label htmlFor="private-doc" className="block text-sm font-normal text-(--text)">
        1. 貼上一份文件 · Paste a document
      </label>
      <p className="mt-1 text-xs text-(--muted) font-light">常見問題、產品說明、規章都可以；純文字，最多 {MAX_DOC_CHARS.toLocaleString("en-US")} 字。</p>
      <textarea
        id="private-doc"
        value={doc}
        onChange={(e) => setDoc(e.target.value)}
        rows={10}
        placeholder="在這裡貼上文件內容…"
        className="mt-3 w-full px-3 py-3 text-sm font-light leading-relaxed bg-transparent border border-(--field-border) rounded-sm text-(--text) placeholder:text-(--muted) focus:border-(--accent) outline-hidden resize-y"
      />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" className={btn} onClick={() => setDoc(SAMPLE)}>
          放入範例文件（虛構的咖啡豆店）
        </button>
        {doc && (
          <button
            type="button"
            className={btn}
            onClick={() => {
              setDoc("");
              setResult(null);
            }}
          >
            清空
          </button>
        )}
        <span className={`ml-auto text-xs font-mono ${tooLong ? "text-(--warn)" : "text-(--muted)"}`}>
          {docLen.toLocaleString("en-US")} ／ {MAX_DOC_CHARS.toLocaleString("en-US")}
        </span>
      </div>

      <form
        className="mt-8"
        onSubmit={(e) => {
          e.preventDefault();
          void ask(question);
        }}
      >
        <label htmlFor="private-q" className="block text-sm font-normal text-(--text)">
          2. 問一個問題 · Ask
        </label>
        <div className="mt-3 flex gap-2">
          <input
            id="private-q"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            maxLength={MAX_QUESTION_CHARS}
            placeholder="例如：週日有營業嗎？"
            className="min-w-0 flex-1 px-3 py-2 min-h-11 text-sm font-light bg-transparent border border-(--field-border) rounded-sm text-(--text) placeholder:text-(--muted) focus:border-(--accent) outline-hidden"
          />
          <button type="submit" disabled={busy || docLen < MIN_DOC_CHARS || tooLong || !question.trim()} className={`${btn} px-5`}>
            {busy ? "思考中…" : "問"}
          </button>
        </div>
        {doc.trim() === SAMPLE.trim() && (
          <div className="mt-3 flex flex-wrap gap-2">
            {SUGGESTIONS.map((s) => (
              <button
                key={s}
                type="button"
                className={btn}
                disabled={busy}
                onClick={() => {
                  setQuestion(s);
                  void ask(s);
                }}
              >
                {s}
              </button>
            ))}
          </div>
        )}
      </form>

      {error && (
        <p role="alert" className="mt-6 text-sm text-(--warn) font-light">
          {error}
        </p>
      )}

      <div aria-live="polite" className="mt-8">
        {result && (
          <div>
            <p className="text-[11px] font-mono tracking-wide text-(--muted)">問題 · Question</p>
            <p className="mt-1 text-sm font-light text-(--muted) wrap-anywhere">{result.question}</p>
            <p className="mt-5 text-[11px] font-mono tracking-wide text-(--muted)">回答 · Answer</p>
            <p className="mt-1 whitespace-pre-wrap leading-relaxed font-light text-(--text)">
              {result.answer || (busy ? (slow ? "模型在暖機，第一次要等一分鐘左右…" : "思考中…") : "")}
            </p>
            {result.passages.length > 0 && result.answer && (
              <details className="mt-5" open>
                <summary className="cursor-pointer text-xs text-(--accent)">依據的文件段落（{result.passages.length}）</summary>
                <ol className="mt-3 space-y-3">
                  {result.passages.map((p, i) => (
                    <li key={i} className="px-3 py-2 bg-(--surface) rounded-sm text-xs font-light leading-relaxed text-(--muted) whitespace-pre-wrap">
                      <span className="font-mono text-(--accent)">[{i + 1}]</span> {p}
                    </li>
                  ))}
                </ol>
              </details>
            )}
            {result.notFound && result.answer && (
              <p className="mt-3 text-xs text-(--muted) font-light">沒有挑出任何段落，所以沒有呼叫模型：這就是「文件裡沒寫就不亂答」。</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
