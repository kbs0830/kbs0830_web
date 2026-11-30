"use client";

import { useState, useSyncExternalStore } from "react";
import { ZONES, formatIn, parseTimestamp, relative } from "@/lib/tools/timestamp";

// Unix 時間戳記 ↔ 日期。全部在瀏覽器算，不上傳
const noop = () => () => {};
// 進頁面那一刻的時間，整個分頁只算一次（getSnapshot 每次回傳要一樣）
let loadedAt = 0;
const nowMs = () => (loadedAt ||= Math.floor(Date.now() / 1000) * 1000);

export default function TimestampConverter() {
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
        ...ZONES.map((z): [string, string] => [z.label, formatIn(d, z.tz)]),
        ["ISO 8601", d.toISOString()],
        ["Unix 秒", String(Math.floor(d.getTime() / 1000))],
        ["Unix 毫秒", String(d.getTime())],
      ]
    : [];

  return (
    // min-h：伺服器不知道「現在」，結果表要等水合後才出現（+110px）；先留好高度，下面的說明才不會被推（2026-11-30 A21s CLS 0.022）
    <div className="space-y-6 min-h-[430px]">
      <div className="flex flex-col gap-2">
        <label htmlFor="ts-input" className="text-[11px] text-(--muted) font-mono tracking-wide">
          貼上時間戳記或日期
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="ts-input"
            value={input}
            onChange={(e) => setText(e.target.value.slice(0, 64))}
            spellCheck={false}
            placeholder="1700000000　或　2026-11-29 08:00"
            className="flex-1 min-w-60 bg-transparent border border-(--border) rounded-sm px-3 py-2 text-base text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
          />
          <button type="button" onClick={() => setText(String(Math.floor(Date.now() / 1000)))} className="px-3 py-2 text-xs font-mono border border-(--border) rounded-sm text-(--muted) hover:text-(--accent) hover:border-(--accent) transition-colors">
            現在
          </button>
        </div>
        <p className="text-[11px] text-(--muted) font-light">10 位數當秒、13 位數當毫秒；日期沒寫時區就當台北時間。</p>
      </div>

      {d ? (
        <>
          <dl className="divide-y divide-(--border) border-y border-(--border)">
            {rows.map(([l, v]) => (
              <div key={l} className="flex items-baseline justify-between gap-4 py-3">
                <dt className="text-[11px] text-(--muted) font-mono tracking-wide w-24 shrink-0">{l}</dt>
                <dd className="flex-1 flex items-baseline justify-between gap-4 text-sm text-(--text) font-mono">
                  <span className="break-all">{v}</span>
                  <button type="button" onClick={() => void copy(v)} className="shrink-0 text-[11px] text-(--muted) hover:text-(--accent) font-mono transition-colors" aria-label={`複製${l}`}>
                    {copied === v ? "已複製" : "複製"}
                  </button>
                </dd>
              </div>
            ))}
          </dl>
          {now > 0 && <p className="text-sm font-light text-(--text)">{relative(d, now)}。</p>}
        </>
      ) : (
        <p className="text-sm font-light text-(--muted)">看不懂這個輸入。試試 10 位數的秒、13 位數的毫秒、或 2026-11-29 08:00。</p>
      )}
    </div>
  );
}
