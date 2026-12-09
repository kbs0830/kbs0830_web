"use client";

import { useState } from "react";
import MiniMarkdown from "@/features/admin/components/MiniMarkdown";
import type { Draft, ReviewStatus } from "@/features/admin/lib/blog-drafts";
import { twDateTime } from "@/shared/format";

// 部落格草稿審批清單（/admin/blog）：標題＋摘要，點「看全文」展開；核准／退回／改回待審＋備註，存在 data/admin.db。
const LABEL: Record<ReviewStatus, string> = { pending: "待審", approved: "已核准", rejected: "已退回" };
const TONE: Record<ReviewStatus, string> = { pending: "text-(--muted)", approved: "text-(--accent)", rejected: "text-(--warn)" };

type Check = { rules: { level: "error" | "warn"; text: string }[]; ai: string[] | null };

// 檢查：規則（本名、tags、金鑰、座標…）馬上有；AI 要等本機模型十幾秒到半分鐘
async function check(slug: string): Promise<Check> {
  const res = await fetch("/api/admin/blog/check", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug }), signal: AbortSignal.timeout(130_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as Check;
}

async function save(slug: string, status: ReviewStatus, note: string) {
  const res = await fetch("/api/admin/blog", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ slug, status, note }), signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export default function BlogReview({ drafts }: { drafts: Draft[] }) {
  if (drafts.length === 0) return <p className="text-sm text-(--muted) font-light">目前沒有草稿。Claude 解決完有意思的事會寫在這裡等你審。</p>;
  return (
    <ul className="divide-y divide-(--border) border-y border-(--border)">
      {drafts.map((d) => (
        <Item key={d.slug} d={d} />
      ))}
    </ul>
  );
}

function Item({ d }: { d: Draft }) {
  const [status, setStatus] = useState(d.status);
  const [note, setNote] = useState(d.note);
  const [saved, setSaved] = useState(d.note);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<Check | "error" | null>(null);

  async function apply(next: ReviewStatus) {
    setBusy(true);
    setMsg(null);
    try {
      await save(d.slug, next, note);
      setStatus(next);
      setSaved(note);
      setMsg("已存");
    } catch {
      setMsg("沒存到，再按一次");
    } finally {
      setBusy(false);
    }
  }

  async function runCheck() {
    setChecking(true);
    setResult(null);
    try {
      setResult(await check(d.slug));
    } catch {
      setResult("error");
    } finally {
      setChecking(false);
    }
  }

  const btn = "pill-3/7.5 py-1.5 text-xs border rounded-full transition-colors disabled:opacity-50";
  return (
    <li className="py-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className={`text-xs font-mono ${TONE[status]}`}>{LABEL[status]}</span>
        {/* 手機：標題獨佔一行（order-last＋basis-full），不然 flex-1 會被左右兩個小標籤擠成一個字寬、變直排 */}
        <h2 className="order-last basis-full sm:order-none sm:basis-0 text-base font-light text-(--text) font-serif wrap-anywhere min-w-0 sm:flex-1">{d.title}</h2>
        <span className="text-[11px] font-mono text-(--muted) break-all">
          {d.slug} · {twDateTime(d.modifiedAt)} · {[...d.body].length} 字
        </span>
      </div>
      {d.description && <p className="mt-2 text-sm font-light text-(--muted) leading-relaxed">{d.description}</p>}
      {d.tags.length > 0 && <p className="mt-1 text-[11px] font-mono text-(--muted)">{d.tags.join(" · ")}</p>}

      <details className="mt-3">
        <summary className="cursor-pointer text-xs text-(--accent)">看全文</summary>
        <div className="mt-3 p-4 bg-(--surface) rounded-sm text-sm font-light leading-relaxed">
          {/* MiniMarkdown 沒有 # 標題，把「## 小標」整行轉成它支援的整行粗體 */}
          <MiniMarkdown text={d.body.replace(/^#{1,4}\s+(.+)$/gm, "**$1**")} />
        </div>
      </details>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button type="button" disabled={busy || status === "approved"} onClick={() => void apply("approved")} className={`${btn} border-(--accent) text-(--accent) hover:bg-(--accent-light)`}>
          核准發布
        </button>
        <button type="button" disabled={busy || status === "rejected"} onClick={() => void apply("rejected")} className={`${btn} border-(--border) text-(--text) hover:border-(--warn)`}>
          退回
        </button>
        <button type="button" disabled={checking} onClick={() => void runCheck()} className={`${btn} border-(--border) text-(--text) hover:border-(--accent)`}>
          {checking ? "檢查中（AI 要等十幾秒）…" : "發布前檢查"}
        </button>
        {status !== "pending" && (
          <button type="button" disabled={busy} onClick={() => void apply("pending")} className={`${btn} border-(--border) text-(--muted)`}>
            改回待審
          </button>
        )}
        {msg && (
          <span className="text-xs text-(--muted)" role="status">
            {msg}
          </span>
        )}
      </div>
      {result && <CheckResult result={result} />}
      <label className="mt-3 block">
        <span className="sr-only">給 Claude 的備註</span>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          onBlur={() => {
                if (note !== saved) void apply(status);
              }}
          maxLength={1000}
          placeholder="備註（要改哪裡、哪段不要放…），離開欄位自動存"
          className="w-full px-3 py-2 text-sm font-light bg-transparent border border-(--field-border) rounded-sm text-(--text) placeholder:text-(--muted) focus:border-(--accent) outline-hidden"
        />
      </label>
    </li>
  );
}

function CheckResult({ result }: { result: Check | "error" }) {
  if (result === "error") return <p role="alert" className="mt-3 text-xs text-(--warn)">檢查沒跑成，再按一次。</p>;
  const errors = result.rules.filter((i) => i.level === "error");
  return (
    <div className="mt-3 text-xs font-light leading-relaxed space-y-2" role="status">
      <p className={errors.length ? "text-(--warn)" : "text-(--muted)"}>
        規則檢查：{result.rules.length === 0 ? "沒有問題" : `${errors.length} 個一定要改、${result.rules.length - errors.length} 個提醒`}
      </p>
      {result.rules.length > 0 && (
        <ul className="space-y-1">
          {result.rules.map((i) => (
            <li key={i.text} className={i.level === "error" ? "text-(--warn)" : "text-(--muted)"}>
              {i.level === "error" ? "必改" : "提醒"}：{i.text}
            </li>
          ))}
        </ul>
      )}
      <p className="text-(--muted) pt-1">AI 推測（本機模型讀過一遍，會誤報也會漏，只當提醒）：</p>
      {result.ai === null ? (
        <p className="text-(--muted)">AI 這次沒回應（Ollama 沒開或逾時），只有上面的規則檢查。</p>
      ) : (
        <ul className="space-y-1 text-(--muted)">
          {result.ai.map((l) => (
            <li key={l}>・{l}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
