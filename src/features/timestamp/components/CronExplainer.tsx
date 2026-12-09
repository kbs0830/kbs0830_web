"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { replaceQuery } from "@/shared/client/tab-params";
import type { Locale } from "@/shared/i18n/config";
import { CRON_PRESETS, ZONE_OFFSETS, describeCron, nextRuns, parseCron } from "@/features/timestamp/lib/cron";

// Cron 表達式解讀：白話說明＋接下來 5 次執行時間。全部在瀏覽器算；網址 ?e=*/5+*+*+*+* 可以分享
const noop = () => () => {};
let loadedAt = 0;
const nowMs = () => (loadedAt ||= Date.now());
const WEEK = ["日", "一", "二", "三", "四", "五", "六"];
const WEEK_EN = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const FIELDS = [
  ["minutes", "分", "0–59", "Minute", "0–59"],
  ["hours", "時", "0–23", "Hour", "0–23"],
  ["dom", "日", "1–31", "Day", "1–31"],
  ["months", "月", "1–12", "Month", "1–12"],
  ["dow", "週", "0–7（0、7 是週日）", "Weekday", "0–7 (0 and 7 are Sunday)"],
] as const;

function runLabel(ms: number, offset: number, en: boolean) {
  const d = new Date(ms + offset * 60000);
  const p = (n: number) => String(n).padStart(2, "0");
  const date = `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
  const time = `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
  return en ? `${date} (${WEEK_EN[d.getUTCDay()]}) ${time}` : `${date}（週${WEEK[d.getUTCDay()]}） ${time}`;
}

export default function CronExplainer({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const params = useSearchParams();
  const [expr, setExpr] = useState(() => params.get("e")?.slice(0, 80) || "*/5 * * * *");
  const [zone, setZone] = useState<(typeof ZONE_OFFSETS)[number]["id"]>(() => ZONE_OFFSETS.find((z) => z.id === params.get("tz"))?.id ?? "Asia/Taipei");
  const now = useSyncExternalStore(noop, nowMs, () => 0);

  const sync = (e: string, tz: string) => replaceQuery(`?${new URLSearchParams({ e, tz })}`);
  const offset = ZONE_OFFSETS.find((z) => z.id === zone)!.minutes;

  let spec: ReturnType<typeof parseCron> | null = null;
  let error = "";
  try {
    spec = parseCron(expr, en ? "en" : "zh");
  } catch (e) {
    error = (e as Error).message;
  }
  const runs = spec && now ? nextRuns(spec, now, offset, 5) : [];
  const chip = (on: boolean) => `px-3 py-1.5 text-xs border rounded-sm transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

  return (
    <div className="space-y-8 min-h-[420px]">
      <div className="space-y-3">
        <label htmlFor="cron-expr" className="text-[11px] text-(--muted) font-mono tracking-wide">
          {en ? "Cron expression (minute hour day month weekday, or a macro like @daily)" : "Cron 表達式（分 時 日 月 週，或 @daily 這類巨集）"}
        </label>
        <input
          id="cron-expr"
          value={expr}
          onChange={(e) => {
            setExpr(e.target.value.slice(0, 80));
            sync(e.target.value.slice(0, 80), zone);
          }}
          spellCheck={false}
          autoComplete="off"
          aria-invalid={!!error}
          aria-describedby="cron-msg"
          className="w-full bg-transparent border border-(--field-border) rounded-sm px-3 py-2.5 text-xl text-(--text) font-mono focus:outline-hidden focus:border-(--accent)"
        />
        <div className="flex flex-wrap gap-2" role="group" aria-label={en ? "Common examples" : "常見範例"}>
          {CRON_PRESETS.map((p) => (
            <button
              key={p.expr}
              type="button"
              aria-pressed={expr === p.expr}
              onClick={() => {
                setExpr(p.expr);
                sync(p.expr, zone);
              }}
              className={chip(expr === p.expr)}
            >
              {en ? p.labelEn : p.label}
            </button>
          ))}
        </div>
      </div>

      <div id="cron-msg" aria-live="polite" className="space-y-6">
        {spec ? (
          <>
            <p className="text-2xl font-light text-(--accent)">{describeCron(spec, en ? "en" : "zh")}</p>
            {!spec.domStar && !spec.dowStar && <p className="text-sm font-light text-(--muted)">{en ? "When both day-of-month and weekday are restricted, cron runs the job if either one matches (not both)." : "「日」跟「週」兩個都有限制時，cron 的慣例是任一個符合就執行（不是兩個都要符合）。"}</p>}
            <dl className="grid grid-cols-5 gap-px bg-(--border) border border-(--border) rounded-sm overflow-hidden">
              {FIELDS.map(([k, name, range, nameEn, rangeEn]) => (
                <div key={k} className="bg-(--bg) px-2 sm:px-4 py-3 flex flex-col-reverse" title={en ? rangeEn : range}>
                  <dt className="text-[11px] text-(--muted) font-mono">{en ? nameEn : name}</dt>
                  <dd className="text-base sm:text-lg text-(--text) font-mono mb-1 break-all">{spec.raw[k]}</dd>
                </div>
              ))}
            </dl>
          </>
        ) : (
          <p className="text-sm font-light text-(--warn)">{error}</p>
        )}
      </div>

      {spec && (
        <section aria-labelledby="cron-next" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="cron-next" className="text-[11px] text-(--muted) font-mono tracking-wide">
              {en ? "Next 5 runs" : "接下來 5 次執行"}
            </h2>
            <label className="flex items-center gap-2 text-[11px] text-(--muted) font-mono">
              {en ? "Time zone" : "時區"}
              <select
                value={zone}
                onChange={(e) => {
                  setZone(e.target.value as typeof zone);
                  sync(expr, e.target.value);
                }}
                className="bg-transparent border border-(--field-border) rounded-sm px-2 py-1 text-sm text-(--text) font-sans focus:outline-hidden focus:border-(--accent)"
              >
                {ZONE_OFFSETS.map((z) => (
                  <option key={z.id} value={z.id}>
                    {en ? z.labelEn : z.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {runs.length > 0 ? (
            <ol className="divide-y divide-(--border) border-y border-(--border)">
              {runs.map((r) => (
                <li key={r} className="py-2.5 text-sm font-mono text-(--text)">
                  {runLabel(r, offset, en)}
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm font-light text-(--muted)">{now ? (en ? "No matching date in the next 8 years (for example, February 30 never happens)." : "未來 8 年內找不到符合的日子（例如 2 月 30 日永遠不會發生）。") : en ? "Calculating…" : "計算中…"}</p>
          )}
        </section>
      )}
    </div>
  );
}
