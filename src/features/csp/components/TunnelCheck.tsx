"use client";

import { useState } from "react";
import type { Locale } from "@/shared/i18n/config";
import { SAMPLE_CONFIG, checkTunnelConfig, parseTunnelConfig, type IssueLevel } from "@/features/csp/lib/tunnel-config";

// Cloudflare Tunnel config.yml 檢查。全部在瀏覽器算，設定檔不上傳
const MARK: Record<IssueLevel, { sym: string; word: string; cls: string }> = {
  error: { sym: "✕", word: "錯誤", cls: "text-(--warn)" },
  warn: { sym: "△", word: "提醒", cls: "text-(--text)" },
  info: { sym: "ℹ", word: "說明", cls: "text-(--muted)" },
};
const WORD_EN: Record<IssueLevel, string> = { error: "Error", warn: "Note", info: "Info" };

export default function TunnelCheck({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const [text, setText] = useState(SAMPLE_CONFIG);
  const cfg = parseTunnelConfig(text);
  const issues = text.trim() ? checkTunnelConfig(cfg, en ? "en" : "zh") : [];
  const errors = issues.filter((i) => i.level === "error").length;
  const warns = issues.filter((i) => i.level === "warn").length;

  return (
    <div className="space-y-8 min-h-[420px]">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="tun-in" className="text-[11px] text-(--muted) font-mono tracking-wide">
            {en ? "Paste config.yml (remove tokens and credentials first; only the ingress part matters here)" : "貼上 config.yml（先把 token、憑證檔內容拿掉，這裡只需要 ingress 那段）"}
          </label>
          <button type="button" className="shrink-0 text-[11px] text-(--muted) hover:text-(--accent) font-mono transition-colors" onClick={() => setText(SAMPLE_CONFIG)}>
            {en ? "Insert example" : "放範例"}
          </button>
        </div>
        <textarea
          id="tun-in"
          value={text}
          onChange={(e) => setText(e.target.value.slice(0, 20000))}
          rows={12}
          spellCheck={false}
          className="w-full bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-sm text-(--text) font-mono leading-relaxed focus:outline-hidden focus:border-(--accent)"
        />
      </div>

      <div aria-live="polite" className="space-y-6">
        {text.trim() === "" ? (
          <p className="text-sm font-light text-(--muted)">{en ? "Paste a config to check it." : "貼上設定檔就會檢查。"}</p>
        ) : (
          <>
            <p className={`text-lg font-light ${errors ? "text-(--warn)" : "text-(--accent)"}`}>
              {en
                ? errors
                  ? `✕ ${errors} error${errors === 1 ? "" : "s"}${warns ? `, ${warns} note${warns === 1 ? "" : "s"}` : ""}`
                  : warns
                    ? `△ No errors, ${warns} note${warns === 1 ? "" : "s"}`
                    : "✓ No problems found"
                : errors
                  ? `✕ ${errors} 個錯誤${warns ? `、${warns} 個提醒` : ""}`
                  : warns
                    ? `△ 沒有錯誤，${warns} 個提醒`
                    : "✓ 沒有發現問題"}
            </p>
            {issues.length > 0 && (
              <ul className="divide-y divide-(--border) border-y border-(--border)">
                {issues.map((i, n) => (
                  <li key={n} className="flex gap-3 py-3">
                    <span className={`${en ? "w-[4.5rem]" : "w-14"} shrink-0 text-sm font-mono ${MARK[i.level].cls}`}>
                      {MARK[i.level].sym} {en ? WORD_EN[i.level] : MARK[i.level].word}
                    </span>
                    <span className="text-sm font-light text-(--text) leading-relaxed">
                      {i.line && <span className="text-[11px] text-(--muted) font-mono mr-2">{en ? `Line ${i.line}` : `第 ${i.line} 行`}</span>}
                      {i.text}
                    </span>
                  </li>
                ))}
              </ul>
            )}
            {cfg.rules.length > 0 && (
              <section aria-labelledby="tun-rules" className="space-y-3">
                <h2 id="tun-rules" className="text-[11px] text-(--muted) font-mono tracking-wide">
                  {en ? "Route order (top to bottom)" : "路由順序（上到下）"}
                </h2>
                <ol className="divide-y divide-(--border) border-y border-(--border)">
                  {cfg.rules.map((r, i) => (
                    <li key={i} className="flex flex-wrap gap-x-4 py-2.5 text-sm font-mono">
                      <span className="text-(--muted) w-6">{i + 1}</span>
                      <span className="text-(--text) break-all">{r.hostname ?? (en ? "(everything else)" : "（所有其他）")}{r.path ? ` ${r.path}` : ""}</span>
                      <span className="text-(--muted)">→</span>
                      <span className="text-(--accent) break-all">{r.service ?? (en ? "(no service)" : "（沒有 service）")}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
