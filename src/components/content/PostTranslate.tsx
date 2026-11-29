"use client";

import { useRef, useState, useSyncExternalStore } from "react";

// 瀏覽器內建翻譯（Chrome 的 Translator API，Q15，2026-11-29）：文章在讀者的瀏覽器裡翻成日文／英文，
// 模型由瀏覽器下載、在本機跑，文字不會送到我的伺服器，也不會送到任何翻譯服務。
// 不支援的瀏覽器（Firefox、Safari、舊版 Chrome）整個不顯示，不放一個按了沒反應的按鈕。
type TranslatorInstance = { translate(text: string): Promise<string>; destroy(): void };
type TranslatorStatic = {
  availability(o: { sourceLanguage: string; targetLanguage: string }): Promise<"unavailable" | "downloadable" | "downloading" | "available">;
  create(o: {
    sourceLanguage: string;
    targetLanguage: string;
    monitor?: (m: EventTarget) => void;
  }): Promise<TranslatorInstance>;
};

const TARGETS = [
  { code: "ja", label: "日本語" },
  { code: "en", label: "English" },
] as const;

// 有些內嵌瀏覽器有 Translator 物件，但 availability() 永遠不回來（實測 Claude 桌面版內建瀏覽器），所以查詢要設時限，不然按鈕會永遠卡在「準備中」
const withTimeout = <T,>(p: Promise<T>, ms: number): Promise<T> =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(new Error("這個瀏覽器的翻譯功能沒有回應")), ms))]);

const subscribe = () => () => {};
const hasTranslator = () => "Translator" in self;

// 文章的文字節點（程式碼、<pre> 不翻）。要保留 <strong>、<a> 等行內元素，所以逐個文字節點翻，翻完直接換掉 nodeValue
function textNodes(root: HTMLElement): Text[] {
  const out: Text[] = [];
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!el || el.closest("pre, code, script, style")) continue;
    if (/[\p{L}]/u.test(n.nodeValue ?? "")) out.push(n as Text);
  }
  return out;
}

export default function PostTranslate({ articleSelector = "article.blog-article" }: { articleSelector?: string }) {
  const supported = useSyncExternalStore(subscribe, hasTranslator, () => false);
  const [state, setState] = useState<{ phase: "idle" | "busy" | "done" | "error"; lang?: string; note?: string }>({ phase: "idle" });
  // 原文留著，按「顯示原文」要還原（放 module 外會跨頁殘留，放這裡跟著元件走）
  const originalsRef = useRef<Map<Text, string>>(null);

  if (!supported) return null;

  function restore() {
    const originals = (originalsRef.current ??= new Map());
    for (const [node, text] of originals) node.nodeValue = text;
    originals.clear();
    document.querySelector<HTMLElement>(articleSelector)?.removeAttribute("lang");
    setState({ phase: "idle" });
  }

  async function run(target: string) {
    const article = document.querySelector<HTMLElement>(articleSelector);
    const T = (self as unknown as { Translator: TranslatorStatic }).Translator;
    if (!article) return;
    const originals = (originalsRef.current ??= new Map());
    if (originals.size) restore();
    setState({ phase: "busy", lang: target, note: "準備翻譯模型…" });
    try {
      // 繁體中文來源：Chrome 的語言代碼是 zh-Hant，部分版本只認 zh，兩個都試
      let sourceLanguage = "zh-Hant";
      let avail = await withTimeout(T.availability({ sourceLanguage, targetLanguage: target }), 8000);
      if (avail === "unavailable") {
        sourceLanguage = "zh";
        avail = await withTimeout(T.availability({ sourceLanguage, targetLanguage: target }), 8000).catch(() => "unavailable" as const);
      }
      if (avail === "unavailable") throw new Error("這個瀏覽器還沒有中文→此語言的翻譯模型");
      const translator = await T.create({
        sourceLanguage,
        targetLanguage: target,
        monitor: (m) =>
          m.addEventListener("downloadprogress", (e) => {
            const loaded = (e as Event & { loaded?: number }).loaded ?? 0;
            setState({ phase: "busy", lang: target, note: `下載翻譯模型 ${Math.round(loaded * 100)}%（第一次需要，之後不用）` });
          }),
      });
      const nodes = textNodes(article);
      let done = 0;
      // 一次 6 段平行：翻譯器自己會排隊，這樣進度條才會動
      for (let i = 0; i < nodes.length; i += 6) {
        await Promise.all(
          nodes.slice(i, i + 6).map(async (node) => {
            const text = node.nodeValue ?? "";
            const lead = /^\s*/.exec(text)![0];
            const trail = /\s*$/.exec(text)![0];
            const out = await translator.translate(text.trim());
            originals.set(node, text);
            node.nodeValue = lead + out + trail;
          }),
        );
        done += Math.min(6, nodes.length - i);
        setState({ phase: "busy", lang: target, note: `翻譯中 ${done}／${nodes.length}` });
      }
      translator.destroy();
      article.lang = target;
      setState({ phase: "done", lang: target });
    } catch (e) {
      restore();
      setState({ phase: "error", note: e instanceof Error ? e.message : "翻譯失敗" });
    }
  }

  const btn =
    "text-xs font-mono px-2.5 py-1 border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors disabled:opacity-60 disabled:hover:text-(--muted) disabled:hover:border-(--border)";

  return (
    <div className="print:hidden mb-8 flex flex-wrap items-center gap-2" lang="zh-Hant">
      <span className="text-xs text-(--muted) font-mono mr-1">翻譯 · Translate</span>
      {TARGETS.map((t) => (
        <button key={t.code} type="button" className={btn} disabled={state.phase === "busy"} onClick={() => void run(t.code)}>
          {t.label}
        </button>
      ))}
      {state.phase === "done" && (
        <button type="button" className={btn} onClick={restore}>
          顯示原文
        </button>
      )}
      <span role="status" className="text-xs text-(--muted) font-light basis-full sm:basis-auto">
        {state.phase === "busy" && state.note}
        {state.phase === "done" && "由你的瀏覽器在本機翻譯，文字不會離開這台裝置；機器翻譯可能有誤。"}
        {state.phase === "error" && `沒翻成：${state.note}`}
      </span>
    </div>
  );
}
