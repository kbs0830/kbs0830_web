"use client";

import { useState, useSyncExternalStore } from "react";
import type { Locale } from "@/shared/i18n/config";
import { ZONES, formatIn, parseTimestamp, relative } from "@/features/timestamp/lib/timestamp";

// Unix 時間戳記 ↔ 日期。全部在瀏覽器算，不上傳
const noop = () => () => {};
// 進頁面那一刻的時間，整個分頁只算一次（getSnapshot 每次回傳要一樣）
let loadedAt = 0;
const nowMs = () => (loadedAt ||= Math.floor(Date.now() / 1000) * 1000);

export default function TimestampConverter({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  // server 端不知道「現在」：先給空字串，hydration 後才填
  const now = useSyncExternalStore(noop, nowMs, () => 0);
  const [text, setText] = useState<string | null>(null); // null＝使用者還沒打過字，顯示「現在」
  const input = text ?? (now ? String(now / 1000) : "");
  const d = parseTimestamp(input);
  const [copied, setCopied] = useState("");

  const copy = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v);
      setCopied(v);
      setTimeout(() => setCopied(""), 1200);
    } catch {}
  };

  const rows: [string, string][] = d
    ? [
        ...ZONES.map((z): [string, string] => [en ? z.labelEn : z.label, formatIn(d, z.tz)]),
        ["ISO 8601", d.toISOString()],
        [en ? "Unix seconds" : "Unix 秒", String(Math.floor(d.getTime() / 1000))],
        [en ? "Unix ms" : "Unix 毫秒", String(d.getTime())],
      ]
    : [];

  return (
    // min-h：伺服器不知道「現在」，結果表要等水合後才出現（+110px）；先留好高度，下面的說明才不會被推（2026-11-30 A21s CLS 0.022）
    <div className="space-y-6 min-h-[430px]">
      <div className="flex flex-col gap-2">
        <label htmlFor="ts-input" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "Paste a timestamp or date" : "貼上時間戳記或日期"}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="ts-input"
            value={input}
            onChange={(e) => setText(e.target.value.slice(0, 64))}
            spellCheck={false}
            placeholder={en ? "1700000000  or  2026-11-29 08:00" : "1700000000　或　2026-11-29 08:00"}
            className="flex-1 min-w-60 min-h-11 bg-transparent border border-(--field-border) rounded-sm px-3 py-2 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
          />
          <button type="button" onClick={() => setText(String(Math.floor(Date.now() / 1000)))} className="min-h-11 px-4 text-xs font-mono border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors">
            {en ? "Now" : "現在"}
          </button>
        </div>
        <p className="text-[11px] text-(--muted) font-light">{en ? "10 digits are read as seconds, 13 digits as milliseconds; a date without a time zone is read as Taipei time." : "10 位數當秒、13 位數當毫秒；日期沒寫時區就當台北時間。"}</p>
      </div>

      {d ? (
        <>
          <dl className="divide-y divide-(--border) border-y border-(--border)">
            {rows.map(([l, v]) => (
              <div key={l} className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[11px] text-(--muted) font-mono tracking-wide w-24 shrink-0">{l}</dt>
                <dd className="flex-1 flex items-center justify-between gap-4 text-sm text-(--text) font-mono">
                  <span className="break-all">{v}</span>
                  <button type="button" onClick={() => void copy(v)} className="shrink-0 inline-flex min-h-11 min-w-14 items-center justify-center -my-3 px-3 text-xs text-(--muted) hover:text-(--accent) font-mono border border-(--border) rounded-sm transition-colors" aria-label={en ? `Copy ${l}` : `複製${l}`}>
                    {copied === v ? (en ? "Copied" : "已複製") : en ? "Copy" : "複製"}
                  </button>
                </dd>
              </div>
            ))}
          </dl>
          {now > 0 && <p className="text-sm font-light text-(--text)">{relative(d, now, en ? "en" : "zh")}{en ? "." : "。"}</p>}
        </>
      ) : (
        <p className="text-sm font-light text-(--muted)">{en ? "Can't read that input. Try 10-digit seconds, 13-digit milliseconds, or 2026-11-29 08:00." : "看不懂這個輸入。試試 10 位數的秒、13 位數的毫秒、或 2026-11-29 08:00。"}</p>
      )}
    </div>
  );
}
