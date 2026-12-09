"use client";

import { useState } from "react";
import { AdminSection, AdminTiles } from "@/features/admin/components/AdminParts";
import { BROWSER_LABEL, DWELL_LABELS, SCROLL_STEPS } from "@/features/stats/lib/usage-shared";
import type { UsageSummary } from "@/features/stats/lib/usage-events";
import { nf, twDateTime } from "@/shared/format";

// /admin/usage 的畫面（2026-12-04）：近 7／30 天切換＋每個清單「高到低／低到高」切換。
// 兩個區間的彙總都由伺服器算好傳進來（幾 KB），切換不用再打 API。排名只取前 20 筆（清單由多到少，升冪就是把這 20 筆翻過來）。
type Range = 7 | 30;
type Row = { key: string; label: string; n: number; sub?: string };

const chip = "min-h-11 px-3 border rounded-sm text-xs font-light transition-colors";
const on = "border-(--accent) text-(--accent) bg-(--accent-light)";
const off = "border-(--border) text-(--muted) hover:text-(--accent)";

/** 清單的排序切換：預設高到低，按一下變低到高。下面的 rows 一律是「多到少」 */
function Ranked({ rows, empty, unit = "次" }: { rows: Row[]; empty: string; unit?: string }) {
  const [asc, setAsc] = useState(false);
  if (rows.length === 0) return <p className="text-sm font-light text-(--muted)">{empty}</p>;
  const shown = rows.slice(0, 20);
  if (asc) shown.reverse();
  const max = Math.max(...rows.map((r) => r.n));
  return (
    <>
      <p className="mb-2">
        <button type="button" onClick={() => setAsc(!asc)} className={`${chip} ${off}`}>
          {asc ? "↑ 低到高" : "↓ 高到低"}
        </button>
      </p>
      <ol className="border-y border-(--border) divide-y divide-(--border)">
        {shown.map((r) => (
          <li key={r.key} className="grid grid-cols-[minmax(0,1fr)_4.5rem] items-center gap-x-3 gap-y-1 py-2 text-sm font-light">
            <span className="min-w-0 break-words text-(--text)">
              {r.label}
              {r.sub && <span className="ml-2 font-mono text-[11px] text-(--muted)">{r.sub}</span>}
            </span>
            <span className="text-right font-mono text-xs text-(--muted)">
              {nf.format(r.n)} {unit}
            </span>
            <span className="col-span-2 h-1 overflow-hidden rounded-full bg-(--surface)">
              <span className="block h-full rounded-full bg-(--accent)" style={{ width: `${(r.n / max) * 100}%` }} />
            </span>
          </li>
        ))}
      </ol>
    </>
  );
}

const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "–");

function Funnel({ rows }: { rows: UsageSummary["funnel"] }) {
  const [sort, setSort] = useState<"views" | "p100">("views");
  const [asc, setAsc] = useState(false);
  if (rows.length === 0) return <p className="text-sm font-light text-(--muted)">這段時間還沒有捲動資料（一屏就看完的頁面不算）。</p>;
  const keyOf = (r: UsageSummary["funnel"][number]) => (sort === "views" ? r.views : r.steps[3] / r.views);
  const shown = rows.toSorted((a, b) => (asc ? 1 : -1) * (keyOf(a) - keyOf(b))).slice(0, 20);
  return (
    <>
      <div role="group" aria-label="排序" className="mb-2 flex flex-wrap items-center gap-1.5">
        <button type="button" aria-pressed={sort === "views"} onClick={() => setSort("views")} className={`${chip} ${sort === "views" ? on : off}`}>
          依瀏覽數
        </button>
        <button type="button" aria-pressed={sort === "p100"} onClick={() => setSort("p100")} className={`${chip} ${sort === "p100" ? on : off}`}>
          依看完比例
        </button>
        <button type="button" onClick={() => setAsc(!asc)} className={`${chip} ${off}`}>
          {asc ? "↑ 低到高" : "↓ 高到低"}
        </button>
      </div>
      <ul className="border-y border-(--border) divide-y divide-(--border)">
        {shown.map((r) => (
          <li key={r.path} className="py-2.5 text-sm font-light">
            <p className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-all text-(--text)">{r.path}</span>
              <span className="shrink-0 font-mono text-xs text-(--muted)">{nf.format(r.views)} 次瀏覽</span>
            </p>
            <div className="mt-1.5 grid grid-cols-4 gap-1.5">
              {SCROLL_STEPS.map((s, i) => (
                <div key={s}>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-(--surface)">
                    <span className="block h-full rounded-full bg-(--accent)" style={{ width: `${(r.steps[i] / r.views) * 100}%` }} />
                  </span>
                  <span className="mt-1 block font-mono text-[11px] text-(--muted)">
                    {s}% · {pct(r.steps[i], r.views)}
                  </span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Dwell({ rows }: { rows: UsageSummary["dwell"] }) {
  const [sort, setSort] = useState<"total" | "long">("total");
  const [asc, setAsc] = useState(false);
  if (rows.length === 0) return <p className="text-sm font-light text-(--muted)">這段時間還沒有停留時間資料。</p>;
  const keyOf = (r: UsageSummary["dwell"][number]) => (sort === "total" ? r.total : (r.buckets[3] + r.buckets[4]) / r.total);
  const shown = rows.toSorted((a, b) => (asc ? 1 : -1) * (keyOf(a) - keyOf(b))).slice(0, 20);
  return (
    <>
      <div role="group" aria-label="排序" className="mb-2 flex flex-wrap items-center gap-1.5">
        <button type="button" aria-pressed={sort === "total"} onClick={() => setSort("total")} className={`${chip} ${sort === "total" ? on : off}`}>
          依瀏覽數
        </button>
        <button type="button" aria-pressed={sort === "long"} onClick={() => setSort("long")} className={`${chip} ${sort === "long" ? on : off}`}>
          依停留超過 2 分鐘的比例
        </button>
        <button type="button" onClick={() => setAsc(!asc)} className={`${chip} ${off}`}>
          {asc ? "↑ 低到高" : "↓ 高到低"}
        </button>
      </div>
      <ul className="border-y border-(--border) divide-y divide-(--border)">
        {shown.map((r) => (
          <li key={r.path} className="py-2.5 text-sm font-light">
            <p className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 break-all text-(--text)">{r.path}</span>
              <span className="shrink-0 font-mono text-xs text-(--muted)">{nf.format(r.total)} 次瀏覽</span>
            </p>
            <div className="mt-1.5 grid grid-cols-5 gap-1.5">
              {DWELL_LABELS.map((label, i) => (
                <div key={label}>
                  <span className="block h-1.5 overflow-hidden rounded-full bg-(--surface)">
                    <span className="block h-full rounded-full bg-(--accent)" style={{ width: `${(r.buckets[i] / r.total) * 100}%` }} />
                  </span>
                  <span className="mt-1 block font-mono text-[10px] leading-tight text-(--muted)">
                    {label}
                    <br />
                    {pct(r.buckets[i], r.total)}
                  </span>
                </div>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Errors({ rows }: { rows: UsageSummary["errors"] }) {
  const [by, setBy] = useState<"n" | "last">("n");
  const [asc, setAsc] = useState(false);
  if (rows.length === 0) return <p className="text-sm font-light text-(--muted)">這段時間沒有收到瀏覽器端的程式錯誤。</p>;
  const shown = rows.toSorted((a, b) => (asc ? 1 : -1) * (a[by] - b[by])).slice(0, 30);
  return (
    <>
      <div role="group" aria-label="排序" className="mb-2 flex flex-wrap items-center gap-1.5">
        <button type="button" aria-pressed={by === "n"} onClick={() => setBy("n")} className={`${chip} ${by === "n" ? on : off}`}>
          依次數
        </button>
        <button type="button" aria-pressed={by === "last"} onClick={() => setBy("last")} className={`${chip} ${by === "last" ? on : off}`}>
          依最近一次
        </button>
        <button type="button" onClick={() => setAsc(!asc)} className={`${chip} ${off}`}>
          {asc ? "↑ 低到高" : "↓ 高到低"}
        </button>
      </div>
      <ul className="border-y border-(--border) divide-y divide-(--border)">
        {shown.map((e) => (
          <li key={`${e.where}|${e.msg}`} className="py-3 text-sm font-light">
            <p className="break-words text-(--warn)">{e.msg}</p>
            <p className="mt-1 break-all font-mono text-[11px] text-(--muted)">
              {e.where || "（沒有檔名）"} · {nf.format(e.n)} 次 · 最近 {twDateTime(e.last)}
            </p>
            <p className="mt-1 break-all font-mono text-[11px] text-(--muted)">
              頁面：{e.pages.map(([p, n]) => `${p} ×${n}`).join("、")} · 瀏覽器：{e.browsers.map(([b, n]) => `${BROWSER_LABEL[b] ?? b} ×${n}`).join("、")}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function UsageView({ data }: { data: Record<Range, UsageSummary> }) {
  const [range, setRange] = useState<Range>(7);
  const d = data[range];
  const views = d.dwell.reduce((a, r) => a + r.total, 0);
  return (
    <>
      <div role="group" aria-label="區間" className="mb-6 flex flex-wrap items-center gap-1.5">
        {([7, 30] as const).map((r) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => setRange(r)} className={`${chip} ${range === r ? on : off}`}>
            近 {r} 天
          </button>
        ))}
      </div>
      <AdminTiles
        items={[
          { label: "有資料的天數", value: `${d.withData} / ${d.days}`, tone: d.withData ? "info" : "muted" },
          { label: "頁面瀏覽（有停留資料）", value: nf.format(views), tone: "info" },
          { label: "互動次數", value: nf.format(d.clicks.reduce((a, r) => a + r.n, 0)), tone: "info" },
          { label: "程式錯誤", value: nf.format(d.errors.reduce((a, r) => a + r.n, 0)), tone: d.errors.length ? "warn" : "ok" },
        ]}
      />
      <AdminSection title="各頁捲動漏斗" en="Scroll depth">
        <Funnel key={`f${range}`} rows={d.funnel} />
        <p className="mt-2 text-[13px] font-light leading-relaxed text-(--muted)">
          每次瀏覽每個門檻只算一次；分母是這頁的瀏覽次數（以離開時送出的停留資料為準）。一屏就能看完的頁面不記捲動。
        </p>
      </AdminSection>
      <AdminSection title="最常被按的互動" en="Interactions" count={Math.min(20, d.clicks.length)}>
        <Ranked
          key={`c${range}`}
          empty="這段時間還沒有互動資料。"
          rows={d.clicks.map((c) => ({ key: `${c.path}|${c.name}`, label: c.name, sub: c.path, n: c.n }))}
        />
      </AdminSection>
      <AdminSection title="程式錯誤" en="Client errors" count={d.errors.length}>
        <Errors key={`e${range}`} rows={d.errors} />
        <p className="mt-2 text-[13px] font-light leading-relaxed text-(--muted)">依訊息合併（前 120 字、網址參數已去掉）。同一個分頁最多回報 5 筆；瀏覽器外掛造成的錯誤不收。</p>
      </AdminSection>
      <AdminSection title="各頁停留時間" en="Time on page">
        <Dwell key={`d${range}`} rows={d.dwell} />
        <p className="mt-2 text-[13px] font-light leading-relaxed text-(--muted)">只算畫面看得見的時間，伺服器只收到落在哪一區間；每次瀏覽只算第一次離開前的那一段。</p>
      </AdminSection>
      <AdminSection title="交通熱門起訖" en="Popular routes" count={Math.min(20, d.routes.length)}>
        <Ranked
          key={`r${range}`}
          empty="這段時間還沒有人在交通頁選過起訖站。"
          rows={d.routes.map((r) => ({ key: `${r.page}|${r.from}|${r.to}`, label: `${r.from} → ${r.to}`, sub: r.page, n: r.n }))}
        />
      </AdminSection>
    </>
  );
}
