"use client";

import { useEffect, useState } from "react";
import { AdminSection, AdminTiles, type Tone } from "@/components/admin/AdminParts";
import Collapse from "@/components/ui/Collapse";
import { twDateTime } from "@/lib/format";
import type { AiUsage, GitProgress, QueueKind, UsageSide, WorkerCard, WorkerState, WorkersSnapshot } from "@/lib/admin/workers";

// 工人看板的畫面（2026-12-02，使用者在外面用手機看總機派出去的工人做到哪）。
// 每 15 秒向 /api/admin/workers 抓一次；分頁在背景（切去別的 app、螢幕關了）不抓，切回來馬上抓一次。
// 抓失敗時留著上一份資料、標出「N 秒前的資料」（警示色只在這種出事的時候用）。
// 顏色：強調色＝工作中／要看一下；--warn 只給「卡住」跟「失敗」；其餘用灰。

const POLL_MS = 15_000;

const STATE_STYLE: Record<WorkerState, string> = {
  working: "text-(--accent) border-(--accent) bg-(--accent-lt)",
  queued: "text-(--muted) border-(--border) bg-(--surface)",
  review: "text-(--accent) border-(--accent) bg-(--bg)",
  blocked: "text-(--warn) border-(--warn) bg-(--warn-lt)",
  merged: "text-(--muted) border-(--border) bg-(--bg)",
};

/** 「N 秒／分鐘／小時／天前」；沒有時間回 "—" */
export function ago(ms: number | null, now: number): string {
  if (!ms) return "—";
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return `${s} 秒前`;
  if (s < 3600) return `${Math.floor(s / 60)} 分鐘前`;
  if (s < 86400) return `${Math.floor(s / 3600)} 小時前`;
  return `${Math.floor(s / 86400)} 天前`;
}

/** 額度快照超過 30 分鐘沒更新（跟 scripts/lib/ai-usage.js 的 STALE_MS 一樣；那支用 node:fs，不能 import 進瀏覽器） */
const isStale = (updatedAt: string | null, now: number) => !updatedAt || now - Date.parse(updatedAt) > 30 * 60_000;

const span = (ms: number) => (ms < 90_000 ? `${Math.round(ms / 1000)} 秒` : `${Math.round(ms / 60_000)} 分鐘`);

export default function WorkersBoard() {
  const [data, setData] = useState<WorkersSnapshot | null>(null);
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(0);
  const [showOthers, setShowOthers] = useState(false);
  const [showMerged, setShowMerged] = useState(false);

  useEffect(() => {
    let ctrl: AbortController | null = null;
    const load = async () => {
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        const res = await fetch("/api/admin/workers", { signal: ctrl.signal, cache: "no-store" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setData((await res.json()) as WorkersSnapshot);
        setFailed(false);
      } catch (e) {
        if ((e as Error).name !== "AbortError") setFailed(true);
      }
    };
    let timer: ReturnType<typeof setInterval> | undefined;
    const start = () => {
      void load();
      timer ??= setInterval(() => void load(), POLL_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
      ctrl?.abort();
    };
    const onVisibility = () => (document.hidden ? stop() : start());
    if (!document.hidden) start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      stop();
    };
  }, []);

  // 「N 秒前更新」每秒走一格（背景分頁不走）
  useEffect(() => {
    const id = setInterval(() => !document.hidden && setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!data) {
    return (
      <p aria-busy="true" className="text-sm text-(--muted) font-light animate-pulse motion-reduce:animate-none min-h-60">
        {failed ? "讀不到資料，15 秒後重試…" : "讀取中…"}
      </p>
    );
  }

  const t = Math.max(now, data.generatedAt);
  const count = (s: WorkerState) => data.workers.filter((w) => w.state === s).length;
  const needYou = count("blocked") + count("review");
  // 2026-12-07 使用者：「已合併收起來」「（測試排隊、部署）應該在上面，比較重要」——進行中的工人一張張列，已合併收進折疊列（預設關、展開才渲染）
  const active = data.workers.filter((w) => w.state !== "merged");
  const merged = data.workers.filter((w) => w.state === "merged").toSorted((a, b) => b.updatedAt - a.updatedAt);
  const q = Object.fromEntries(data.queue.map((k) => [k.kind, k])) as Record<QueueKind["kind"], QueueKind>;
  const queueLine = (k: QueueKind) => `${k.running.length} 跑／${k.waiting.length} 排`;
  const d = data.deploy;
  const deployTone: Tone = !d ? "muted" : d.result === "ok" ? "ok" : d.result === "running" ? "info" : "warn";

  return (
    <>
      <p className={`mb-4 flex items-center gap-2 text-xs ${failed ? "text-(--warn)" : "text-(--muted)"}`} aria-live="polite">
        <span aria-hidden className={`size-1.5 rounded-full ${failed ? "bg-(--warn)" : "bg-(--ok)"}`} />
        {failed ? `連不上，顯示的是 ${Math.round((t - data.generatedAt) / 1000)} 秒前的資料` : `${Math.round((t - data.generatedAt) / 1000)} 秒前更新`}
        <span className="ml-auto font-mono">{twDateTime(data.generatedAt)}</span>
      </p>

      <UsageCard u={data.aiUsage} now={t} />

      <AdminTiles
        items={[
          { label: "工人", value: String(active.length), sub: `${count("working")} 工作中・${merged.length} 已合併` },
          { label: "要你處理", value: String(needYou), tone: count("blocked") > 0 ? "warn" : needYou > 0 ? "info" : "muted", sub: `${count("blocked")} 卡住／${count("review")} 等合併` },
          { label: "測試排隊", value: `${q.build.waiting.length + q.e2e.waiting.length} 個在等`, sub: `build ${queueLine(q.build)}・E2E ${queueLine(q.e2e)}` },
          { label: "最近部署", value: !d ? "—" : d.result === "ok" ? "成功" : d.result === "running" ? "部署中" : d.result === "rollback" ? "已退回" : "失敗", tone: deployTone, sub: d ? ago(new Date(d.start).getTime(), t) : undefined },
        ]}
      />

      <AdminSection title="測試排隊" en="Test queue">
        <div className="grid gap-2 sm:grid-cols-2">
          {data.queue.map((k) => (
            <QueueBox key={k.kind} k={k} deploying={data.deploying} />
          ))}
        </div>
      </AdminSection>

      <AdminSection title="部署" en="Deploy">
        {d ? (
          <div className="bg-(--surface) rounded-sm px-4 py-3 text-sm">
            <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <span className={`font-mono ${deployTone === "warn" ? "text-(--warn)" : deployTone === "ok" ? "text-(--ok)" : "text-(--accent)"}`}>
                {d.result === "ok" ? "成功" : d.result === "running" ? "部署中" : d.result === "rollback" ? "失敗，已退回" : "失敗"}
              </span>
              <span className="text-(--muted) text-xs">
                {twDateTime(new Date(d.start).getTime())}（{ago(new Date(d.start).getTime(), t)}）{d.seconds !== null && `・花 ${span(d.seconds * 1000)}`}
              </span>
            </p>
            {d.commit && (
              <p className="mt-1 text-xs text-(--muted) break-words">
                <span className="font-mono">{d.commit}</span> {d.subject}
              </p>
            )}
            {data.deploying && <p className="mt-1 text-xs text-(--accent)">正式站正在部署：新的 build／E2E 先等</p>}
          </div>
        ) : (
          <p className="text-sm text-(--muted) font-light">讀不到部署紀錄。</p>
        )}
      </AdminSection>

      <AdminSection title="工人" en="Workers" count={active.length}>
        {active.length === 0 ? (
          <p className="text-sm text-(--muted) font-light">
            {data.workers.length === 0 ? (
              <>還沒有登記的工人。總機用 <code className="font-mono text-xs">node scripts/dispatch-status.js set …</code> 登記。</>
            ) : (
              "現在沒有進行中的工人。"
            )}
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2" data-testid="worker-list">
            {active.map((w) => (
              <WorkerItem key={w.name} w={w} now={t} />
            ))}
          </ul>
        )}
      </AdminSection>

      {merged.length > 0 && (
        <section className="mb-8">
          <button
            type="button"
            aria-expanded={showMerged}
            aria-controls="merged-workers"
            onClick={() => setShowMerged((v) => !v)}
            className="flex w-full items-baseline gap-2 min-h-11 text-left text-sm text-(--text)"
          >
            已合併
            <span className="font-mono text-[10px] tracking-[0.15em] uppercase text-(--muted)">Merged</span>
            <span className="ml-auto font-mono text-[11px] text-(--muted)">{merged.length} {showMerged ? "▲" : "▼"}</span>
          </button>
          <Collapse open={showMerged}>
            <ul id="merged-workers" className="grid gap-2 pt-1 sm:grid-cols-2" data-testid="merged-list">
              {showMerged && merged.map((w) => <WorkerItem key={w.name} w={w} now={t} />)}
            </ul>
          </Collapse>
        </section>
      )}

      <section className="mb-8">
        <button
          type="button"
          aria-expanded={showOthers}
          aria-controls="others-worktrees"
          onClick={() => setShowOthers((v) => !v)}
          className="flex w-full items-baseline gap-2 min-h-11 text-left text-sm text-(--text)"
        >
          其他 worktree
          <span className="font-mono text-[10px] tracking-[0.15em] uppercase text-(--muted)">Unregistered</span>
          <span className="ml-auto font-mono text-[11px] text-(--muted)">{data.others.length} {showOthers ? "▲" : "▼"}</span>
        </button>
        <Collapse open={showOthers}>
          <ul id="others-worktrees" className="grid gap-1.5 pt-1">
            {data.others.length === 0 ? (
              <li className="text-sm text-(--muted) font-light">沒有。</li>
            ) : (
              data.others.map((o) => (
                <li key={o.worktree} className="bg-(--surface) rounded-sm px-3 py-2">
                  <p className="font-mono text-xs break-all">{o.worktree}</p>
                  <GitLine g={o} now={t} />
                </li>
              ))
            )}
          </ul>
        </Collapse>
      </section>
    </>
  );
}

function WorkerItem({ w, now }: { w: WorkerCard; now: number }) {
  return (
    <li className="bg-(--surface) rounded-sm px-4 py-3" data-state={w.state}>
      <div className="flex items-start gap-2">
        <h3 className="font-mono text-sm break-all min-w-0 flex-1">{w.name}</h3>
        <span className={`shrink-0 text-[11px] px-2 py-0.5 border rounded-sm tracking-wide ${STATE_STYLE[w.state]}`}>{w.stateLabel}</span>
      </div>
      {w.task && <p className="mt-1.5 text-sm leading-relaxed">{w.task}</p>}
      <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 font-mono text-[11px] text-(--muted)">
        {w.model && <span>{w.model}</span>}
        <span>{ago(w.updatedAt, now)}更新</span>
      </p>
      {w.note && <p className="mt-2 border-l-2 border-(--accent) pl-2.5 text-xs leading-relaxed text-(--text) break-words">{w.note}</p>}
      {w.git && <GitLine g={w.git} now={now} />}
    </li>
  );
}

function GitLine({ g, now }: { g: GitProgress; now: number }) {
  return (
    <p className="mt-2 text-xs text-(--muted) leading-relaxed break-words">
      {g.ahead !== null && <span className="font-mono text-(--text)">+{g.ahead} commit</span>}
      {g.dirty !== null && <span className="font-mono">{g.ahead !== null && "・"}{g.dirty === 0 ? "乾淨" : `${g.dirty} 個檔案未 commit`}</span>}
      {g.lastCommitAt && (
        <span className="block mt-0.5">
          最新 {ago(g.lastCommitAt, now)}：{g.lastSubject}
        </span>
      )}
      {g.ahead === null && g.dirty === null && !g.lastCommitAt && <span>讀不到 git 資料</span>}
    </p>
  );
}

function QueueBox({ k, deploying }: { k: QueueKind; deploying: boolean }) {
  const name = k.kind === "build" ? "build" : "E2E";
  return (
    <div className="bg-(--surface) rounded-sm px-4 py-3" data-testid={`queue-${k.kind}`}>
      <p className="flex items-baseline gap-2 text-sm">
        <span className="font-mono">{name}</span>
        <span className="text-[11px] text-(--muted)">同時 {k.slots} 台・平常約 {span(k.typicalMs)}</span>
      </p>
      {k.running.length === 0 && k.waiting.length === 0 ? (
        <p className="mt-1.5 text-xs text-(--muted)">{deploying ? "部署中，新的先等" : "空閒"}</p>
      ) : (
        <ul className="mt-1.5 space-y-1 text-xs">
          {k.running.map((r) => (
            <li key={`r${r.port}${r.who}`} className="flex gap-2">
              <span className="text-(--accent) shrink-0">跑</span>
              <span className="font-mono break-all min-w-0 flex-1">{r.who}{r.port && ` :${r.port}`}</span>
              <span className="text-(--muted) shrink-0">{span(r.ms)}</span>
            </li>
          ))}
          {k.waiting.map((r, i) => (
            <li key={`w${r.port}${r.who}${i}`} className="flex gap-2">
              <span className="text-(--muted) shrink-0">排 {i + 1}</span>
              <span className="font-mono break-all min-w-0 flex-1">{r.who}{r.port && ` :${r.port}`}</span>
              <span className="text-(--muted) shrink-0">等 {span(r.ms)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** 一張卡看兩邊 AI 額度（資料來自 data/ai-usage.json；網站只讀檔）。已用 ≥ 上限的 95%（Claude）／上限（Gemini）條變 --warn */
function UsageCard({ u, now }: { u: AiUsage; now: number }) {
  const rows: { key: string; name: string; side: UsageSide; win: "fiveHour" | "weekly" | "fable"; cap: number; note?: string }[] = [
    { key: "c5", name: "Claude 5 小時", side: u.claude, win: "fiveHour", cap: u.caps.claude },
    { key: "cw", name: "Claude 每週", side: u.claude, win: "weekly", cap: u.caps.claude },
    { key: "cf", name: "Claude Fable 每週", side: u.claude, win: "fable", cap: u.caps.claude },
    { key: "g5", name: "Gemini 5 小時", side: u.gemini, win: "fiveHour", cap: u.caps.gemini },
    {
      key: "gw",
      name: "Gemini 每週",
      side: u.gemini,
      win: "weekly",
      cap: u.caps.gemini,
      note: u.geminiDailyBudget !== null ? `到重置前平均每天可用約 ${u.geminiDailyBudget}%` : undefined,
    },
  ];
  const shown = rows.filter((r) => r.win !== "fable" || r.side?.fable);
  const none = !u.claude && !u.gemini;
  return (
    <AdminSection title="AI 額度" en="AI usage">
      {none ? (
        <p className="text-sm text-(--muted) font-light" data-testid="ai-usage-empty">還沒有資料。總機用 <code className="font-mono text-xs">node scripts/ai-usage.js claude|gemini</code> 寫入。</p>
      ) : (
        <ul className="bg-(--surface) rounded-sm px-4 py-3 space-y-2.5" data-testid="ai-usage">
          {shown.map((r) => {
            const w = r.side?.[r.win];
            const stale = isStale(r.side?.updatedAt ?? null, now);
            const warnAt = r.name.startsWith("Claude") ? 95 : r.cap;
            const hot = !!w && w.used >= warnAt;
            const resetMs = w?.resetAt ? Date.parse(w.resetAt) : NaN;
            return (
              <li key={r.key} data-testid={`usage-${r.key}`}>
                <div className="flex items-baseline gap-2 text-sm">
                  <span className="min-w-0 flex-1">{r.name}</span>
                  {stale && w && <span className="text-[11px] text-(--warn)">舊資料</span>}
                  <span className={`font-mono text-xs ${hot ? "text-(--warn)" : ""}`}>{w ? `${w.used}%` : "—"}</span>
                </div>
                <div
                  role="progressbar"
                  aria-label={`${r.name}已用`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={w?.used ?? 0}
                  className="mt-1 h-1 rounded-full bg-(--border) overflow-hidden"
                >
                  <div className={`h-full ${hot ? "bg-(--warn)" : "bg-(--accent)"}`} style={{ width: `${w?.used ?? 0}%` }} />
                </div>
                <p className="mt-1 text-[11px] text-(--muted) leading-snug">
                  {!w ? "沒有資料" : Number.isFinite(resetMs) ? (resetMs < now ? "已過重置時間，等下次更新" : `${twDateTime(resetMs)} 重置`) : "重置時間不明"}
                  {r.side?.updatedAt && `・${ago(Date.parse(r.side.updatedAt), now)}更新`}
                  {hot && r.name.startsWith("Claude") && <span className="text-(--warn)">・{r.cap}% 收尾</span>}
                  {r.note && <span className="block">{r.note}</span>}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </AdminSection>
  );
}
