"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Route } from "next";
import { biLocale, type Locale } from "@/shared/i18n/config";

// 「問我」AI 助理（TODO H1，2026-11-27）：POST /api/chat（本機 Ollama gemma3:4b）→ 純文字串流，來源連結在 x-sources 標頭。
// 對話只放在這個頁面的記憶體裡（重新整理就沒了），伺服器不存。
// 冷啟動：模型不在 GPU 上時第一次要等約一分鐘，所以頁面一開就先叫伺服器暖機（/api/chat/warm），等太久會明講在暖機。

type Source = { title: string; href: string };
type Msg = { role: "user" | "assistant"; content: string; sources?: Source[]; ungrounded?: boolean };

const SUGGESTIONS = ["做過哪些專案？", "會 YOLO 嗎？", "這個網站是怎麼架起來的？", "日語程度如何？"];
// 英文頁（2026-12-02）：介面字是英文；範例問題也是英文（知識庫是中文，語意檢索是多語的，實際回答語言見 /en/ask 頁面上的說明）。
const SUGGESTIONS_EN = ["What projects has he built?", "Does he know YOLO?", "How is this website built?", "How good is his Japanese?"];
const T = {
  "zh-Hant": {
    failed: (status: number) => `失敗（${status}）`,
    unreachable: "連不上小助理，晚點再試",
    you: "你 · You",
    assistant: "小助理 · Assistant",
    warming: "小助理在暖機，第一次要等一分鐘左右…",
    thinking: "思考中…",
    ungrounded: "這題沒有對應的文章或作品可以附來源；答案若不在基本資料裡，請當作參考就好。",
    sources: "{t.sources}",
    sep: "、",
    ask: "問一個問題 · Ask",
    placeholder: "例：他做過哪些 AI 專案？",
    answering: "回答中…",
    send: "送出",
    stop: "停止",
    down: "小助理暫時不能用，晚點再來試試看。",
    tryThese: "或者試試看：",
    privacyNote: "你的問題會被記錄 90 天（先遮掉 email、電話），用來改進回答；請不要輸入個人資料。",
    privacyLink: "隱私權聲明",
  },
  en: {
    failed: (status: number) => (status === 429 ? "You are asking too fast. Please wait a moment and try again." : `Request failed (${status})`),
    unreachable: "Can't reach the assistant. Please try again later.",
    you: "You",
    assistant: "Assistant",
    warming: "The assistant is warming up; the first answer takes about a minute…",
    thinking: "Thinking…",
    ungrounded: "No post or project matches this question, so there are no sources to attach. If the answer is not in the basic profile, treat it as a rough guide only.",
    sources: "Sources: ",
    sep: ", ",
    ask: "Ask a question",
    placeholder: "e.g. What AI projects has he built?",
    answering: "Answering…",
    send: "Send",
    stop: "Stop",
    down: "The assistant is unavailable right now. Please try again later.",
    tryThese: "Or try:",
    privacyNote: "Your questions are logged for 90 days (emails and phone numbers masked first) to improve the answers. Please don’t enter personal data.",
    privacyLink: "Privacy policy",
  },
} as const;
const SLOW_MS = 6000;
const MAX_CHARS = 800;

export default function AskChat({ locale = "zh-Hant" }: { locale?: Locale }) {
  const t = T[biLocale(locale)];
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState("");
  const [aiDown, setAiDown] = useState(false);
  const ctrlRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 暖機失敗（Ollama 沒開）回 200＋ok:false：先在頁面上講「暫時不能用」，不要等訪客打完字才發現
    void (async () => {
      try {
        const res = await fetch("/api/chat/warm", { method: "POST", signal: AbortSignal.timeout(130_000) }); // 伺服器端暖機最多等 120 秒
        const j = (await res.json()) as { ok?: boolean };
        if (j.ok === false) setAiDown(true);
      } catch {}
    })();
    return () => ctrlRef.current?.abort();
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [msgs]);

  // 從首頁「問 AI」帶過來的問題（/ask?q=…，2026-12-14 首頁桌機 02 Live）：只填進輸入框、不自動送出（GPU 同時只收 2 個，讓訪客自己按）。
  // 讀網址放 effect：server 端沒有 location，放 useState 初始值會 hydration 不一致
  useEffect(() => {
    const q = new URLSearchParams(location.search).get("q")?.slice(0, MAX_CHARS);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 只在掛上時讀一次網址
    if (q) setInput(q);
  }, []);

  const send = async (text: string) => {
    const q = text.trim();
    if (!q || busy) return;
    const history: Msg[] = [...msgs, { role: "user", content: q }];
    setMsgs([...history, { role: "assistant", content: "" }]);
    setInput("");
    setError("");
    setAiDown(false);
    setBusy(true);
    setSlow(false);
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);
    const patchLast = (fn: (m: Msg) => Msg) => setMsgs((cur) => cur.with(-1, fn(cur.at(-1)!)));
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: ctrl.signal,
        body: JSON.stringify({ messages: history.map(({ role, content }) => ({ role, content })) }),
      });
      if (!res.ok || !res.body) {
        const j = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(locale === "en" ? t.failed(res.status) : (j?.error ?? t.failed(res.status)));
      }
      let sources: Source[] = [];
      try {
        sources = JSON.parse(decodeURIComponent(res.headers.get("x-sources") ?? "[]"));
      } catch {}
      clearTimeout(slowTimer);
      setSlow(false);
      patchLast((m) => ({ ...m, sources, ungrounded: res.headers.get("x-grounded") === "0" }));
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        patchLast((m) => ({ ...m, content: m.content + value }));
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        setError((e as Error).message || t.unreachable);
        // 一個字都沒收到的空白回答拿掉；有收到一半的留著
        setMsgs((cur) => (cur.at(-1)?.content ? cur : cur.slice(0, -1)));
      }
    } finally {
      clearTimeout(slowTimer);
      setSlow(false);
      setBusy(false);
    }
  };

  const last = msgs.at(-1);
  const waiting = busy && last?.role === "assistant" && !last.content;

  const form = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void send(input);
      }}
      className="flex flex-col gap-3"
    >
      <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
        {t.ask}
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            // Enter 送出、Shift+Enter 換行；注音／日文輸入法選字時的 Enter 不算送出
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send(input);
            }
          }}
          rows={2}
          maxLength={MAX_CHARS}
          placeholder={t.placeholder}
          // 全站 :focus-visible 的粗外框沒包 layer，壓過 focus:outline-hidden（深色模式是一圈白粗框）；跟 QuickJump 一樣關掉，改用強調色邊框＋細 ring 表示聚焦
          style={{ outline: "none" }}
          className="w-full resize-y bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) font-sans font-light tracking-normal focus:border-(--accent) focus:ring-1 focus:ring-(--accent)"
        />
      </label>
      <p className="text-xs text-(--muted) font-light leading-relaxed">
        {t.privacyNote}{" "}
        <Link
          href={(locale === "en" ? "/en/privacy" : "/privacy") as Route}
          className="underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) hover:text-(--accent)"
        >
          {t.privacyLink}
        </Link>
      </p>
      <div className="flex items-center gap-4">
        {/* 2026-11-29 美編：送出改成實心強調色（細框按鈕看起來像還不能按）；沒打字時半透明 */}
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="h-11 px-6 text-sm rounded-sm bg-(--accent) text-(--bg) font-light tracking-wide hover:opacity-85 transition-opacity disabled:opacity-40"
        >
          {busy ? t.answering : t.send}
        </button>
        {busy && (
          <button type="button" onClick={() => ctrlRef.current?.abort()} className="text-sm text-(--muted) hover:text-(--accent) transition-colors">
            {t.stop}
          </button>
        )}
      </div>
    </form>
  );

  // 2026-11-29 美編（使用者「兩個都做」）：這頁唯一要做的事是打字發問——還沒開始聊時，輸入框放最上面、範例問題放下面；
  // 開始聊之後照聊天慣例，對話在上、輸入框在最下面。寬度收到 max-w-3xl（輸入框不再拉滿 1152px）。
  // 對話區用 {cond && …} 佔住同一個位置，輸入框在 React 樹裡的位置不變，送出第一題後游標不會跳掉
  const empty = msgs.length === 0;
  return (
    <div className="max-w-3xl">
      {!empty && (
        <div className="space-y-8 mb-10" aria-live="polite">
          {msgs.map((m, i) => (
            <div key={i}>
              <p className="text-[11px] font-mono tracking-wide text-(--muted)">{m.role === "user" ? t.you : t.assistant}</p>
              <p className={`mt-2 whitespace-pre-wrap leading-relaxed font-light ${m.role === "user" ? "text-(--muted)" : "text-(--text)"}`}>
                {m.content || (waiting && i === msgs.length - 1 ? (slow ? t.warming : t.thinking) : "")}
              </p>
              {m.ungrounded && m.content && (
                <p className="mt-3 text-xs text-(--muted) font-light">{t.ungrounded}</p>
              )}
              {m.sources && m.sources.length > 0 && m.content && (
                <p className="mt-3 text-xs text-(--muted) font-mono">
                  {t.sources}
                  {m.sources.map((s, j) => (
                    <span key={s.href}>
                      {j > 0 && t.sep}
                      <Link href={s.href as Route} className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
                        {s.title}
                      </Link>
                    </span>
                  ))}
                </p>
              )}
            </div>
          ))}
          <div ref={endRef} />
        </div>
      )}

      {aiDown && !error && (
        <p role="status" className="mb-6 text-sm text-(--muted) font-light">
          {t.down}
        </p>
      )}

      {error && (
        <p role="alert" className="mb-6 text-sm text-(--warn) font-light">
          {error}
        </p>
      )}

      {form}

      {empty && (
        <div className="mt-8">
          <p className="text-xs text-(--muted) font-light">{t.tryThese}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {(locale === "en" ? SUGGESTIONS_EN : SUGGESTIONS).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void send(s)}
                className="px-3 py-2 min-h-11 text-sm border border-(--border) rounded-sm text-(--text) hover:border-(--accent) hover:text-(--accent) transition-colors"
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
