"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Locale } from "@/shared/i18n/config";

// AI 爬蟲檢查（TODO J12，2026-11-24）：輸入網域 → /api/tools/robots 抓對方的 robots.txt 判斷。
// 網址帶 ?domain= 會自動查（方便分享結果）。

type Access = "allowed" | "partial" | "blocked";
type Via = "specific" | "wildcard" | "none";
type Result = {
  host: string;
  robots: { status: number; found: boolean };
  llmsTxt: boolean;
  crawlers: { token: string; owner: string; use: string; ai: boolean; access: Access; via: Via }[];
};

const isResult = (x: unknown): x is Result => {
  if (typeof x !== "object" || x === null) return false;
  const r = x as { host?: unknown; robots?: { found?: unknown; status?: unknown } | null; crawlers?: unknown };
  return typeof r.host === "string" && typeof r.robots === "object" && r.robots !== null && typeof r.robots.found === "boolean" && Array.isArray(r.crawlers);
};

const ACCESS: Record<Access, { zh: string; cls: string }> = {
  allowed: { zh: "允許", cls: "text-(--text)" },
  partial: { zh: "部分擋", cls: "text-(--accent)" },
  blocked: { zh: "擋掉", cls: "text-(--warn)" },
};
const VIA: Record<Via, string> = { specific: "有寫它的名字", wildcard: "套用 *（全部爬蟲）的規則", none: "沒有相關規則" };

// 英文版（2026-12-02）：爬蟲說明的英文（中文在 features/ai-crawlers/lib/robots.ts 的 CRAWLERS，API 回的是中文，這裡依 token 換）
const ACCESS_EN: Record<Access, string> = { allowed: "Allowed", partial: "Partly blocked", blocked: "Blocked" };
const VIA_EN: Record<Via, string> = { specific: "Named explicitly", wildcard: "Follows the * (all crawlers) rules", none: "No matching rule" };
const USE_EN: Record<string, string> = {
  GPTBot: "Model training",
  "OAI-SearchBot": "ChatGPT search",
  "ChatGPT-User": "ChatGPT reading pages for a user",
  ClaudeBot: "Model training",
  "Claude-SearchBot": "Claude search",
  "Claude-User": "Claude reading pages for a user",
  "Google-Extended": "Gemini training / grounding",
  PerplexityBot: "AI search",
  "Applebot-Extended": "Apple Intelligence training",
  CCBot: "Public crawl dataset (used to train many models)",
  "meta-externalagent": "Model training",
  Bytespider: "Model training",
  Amazonbot: "Alexa / AI",
  Googlebot: "Google Search",
  Bingbot: "Bing Search (also used by Copilot and ChatGPT search)",
};
const ERROR_EN: Record<number, string> = {
  400: "That doesn't look like a domain (e.g. example.com). IP addresses and internal names aren't accepted.",
  429: "Too many checks. Try again in 10 minutes.",
  502: "Couldn't fetch that site's robots.txt.",
};

export default function AiCrawlers({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const params = useSearchParams();
  const [domain, setDomain] = useState(() => params.get("domain") ?? "");
  const [state, setState] = useState<{ loading: boolean; result?: Result; error?: string }>({ loading: false });
  const ctrlRef = useRef<AbortController | null>(null);

  const run = async (d: string) => {
    const q = d.trim();
    if (!q) return;
    ctrlRef.current?.abort();
    const ctrl = new AbortController();
    ctrlRef.current = ctrl;
    setState({ loading: true });
    history.replaceState(null, "", `?domain=${encodeURIComponent(q)}`);
    try {
      const res = await fetch(`/api/tools/robots?domain=${encodeURIComponent(q)}`, { signal: ctrl.signal });
      const json = await res.json();
      // 200 但形狀不對（沒有 robots／crawlers）：當成查詢失敗，不要讓畫面讀 undefined 掉進錯誤邊界
      if (res.ok && !isResult(json)) throw new Error("unexpected shape");
      setState(res.ok ? { loading: false, result: json as Result } : { loading: false, error: en ? (ERROR_EN[res.status] ?? `Check failed (${res.status}).`) : (json.error ?? `查詢失敗（${res.status}）`) });
    } catch (e) {
      if ((e as Error).name !== "AbortError") setState({ loading: false, error: en ? "Couldn't reach the server. Try again later." : "連不上伺服器，晚點再試" });
    }
  };

  // 網址帶 ?domain= 進來就直接查一次（只在第一次載入）
  const initial = useRef(params.get("domain"));
  const runInitial = useEffectEvent((d: string) => void run(d)); // effect 裡要呼叫最新的 run、又不該讓它變依賴（oxlint exhaustive-deps）
  useEffect(() => {
    if (initial.current) runInitial(initial.current);
    return () => ctrlRef.current?.abort();
  }, []);

  const r = state.result;
  const ai = r?.crawlers.filter((c) => c.ai) ?? [];
  const blockedAi = ai.filter((c) => c.access === "blocked").length;

  return (
    // 2026-12-01：拿掉外層的 min-h 保底（A21s 全站掃描）：結果是按了才出現，保底只會在輸入框下面留一大段空白，說明被擠到第一屏外。
    // 結果出現時下面往下推是使用者自己按的，不算版面位移（CLS 只算 500ms 內沒有操作的位移）
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(domain);
        }}
        className="flex flex-wrap items-end gap-3"
      >
        <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "Domain" : "網域 · Domain"}
          <input
            value={domain}
            onChange={(e) => setDomain(e.target.value)}
            placeholder="example.com"
            autoCapitalize="none"
            spellCheck={false}
            className="w-64 min-h-11 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
          />
        </label>
        <button
          type="submit"
          disabled={state.loading}
          className="mb-px min-h-11 px-4 text-sm border border-(--accent) text-(--accent) rounded-sm hover:bg-(--accent-lt) transition-colors disabled:opacity-50"
        >
          {state.loading ? (en ? "Checking…" : "檢查中…") : en ? "Check" : "檢查"}
        </button>
      </form>

      <div className="mt-10" aria-live="polite">
        {state.error && <p className="text-sm text-(--warn) font-light">{state.error}</p>}
        {r && (
          <>
            <p className="text-lg font-light text-(--text) leading-relaxed">
              <span className="font-mono">{r.host}</span>{en ? ": " : "："}
              {en
                ? !r.robots.found
                  ? `No robots.txt (HTTP ${r.robots.status}), so every crawler may fetch it.`
                  : blockedAi === 0
                    ? "No AI crawlers are blocked."
                    : `Blocks ${blockedAi} of the ${ai.length} AI crawlers checked.`
                : !r.robots.found
                  ? `沒有 robots.txt（HTTP ${r.robots.status}），所有爬蟲都可以抓。`
                  : blockedAi === 0
                    ? "沒有擋任何 AI 爬蟲。"
                    : `擋了 ${blockedAi} 個 AI 爬蟲（共檢查 ${ai.length} 個）。`}
            </p>
            <p className="mt-2 text-xs text-(--muted) font-mono">llms.txt: {r.llmsTxt ? (en ? "yes" : "有") : en ? "no" : "沒有"}</p>

            <div className="overflow-x-auto mt-8">
              <table className="w-full text-sm font-light">
                <thead>
                  <tr className="text-[11px] text-(--muted) font-mono tracking-wide text-left border-b border-(--border)">
                    <th className="py-2 pr-3 font-normal">{en ? "Crawler" : "爬蟲"}</th>
                    <th className="py-2 pr-3 font-normal">{en ? "Owner · purpose" : "誰的、做什麼"}</th>
                    <th className="py-2 pr-3 font-normal">{en ? "Home page" : "首頁"}</th>
                    <th className="py-2 font-normal hidden sm:table-cell">{en ? "Why" : "依據"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-(--border)">
                  {r.crawlers.map((c) => (
                    <tr key={c.token}>
                      <td className="py-2.5 pr-3 font-mono text-(--text) whitespace-nowrap">{c.token}</td>
                      <td className="py-2.5 pr-3 text-(--muted)">
                        {c.owner} · {en ? (USE_EN[c.token] ?? c.use) : c.use}
                      </td>
                      <td className={`py-2.5 pr-3 whitespace-nowrap ${ACCESS[c.access].cls}`}>{en ? ACCESS_EN[c.access] : ACCESS[c.access].zh}</td>
                      <td className="py-2.5 text-xs text-(--muted) hidden sm:table-cell">{en ? VIA_EN[c.via] : VIA[c.via]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
