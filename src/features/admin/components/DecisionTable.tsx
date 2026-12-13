"use client";
import { useEffect, useRef, useState } from "react";
import type { Choice, Decision } from "@/features/admin/lib/db";
import type { TodoItem } from "@/features/admin/lib/todo";
import MiniMarkdown from "@/features/admin/components/MiniMarkdown";
import { twStamp } from "@/shared/format";

// 後台的決策表（TODO G1）：每一項待辦選「先做／之後／不做」＋備註，存進 data/admin.db。
// 2026-11-26 改版（使用者：「手機版有一堆奇怪的空白」「可以用點不同顏色」「已存好醜」）：
// - 顏色：先做＝--ok（綠）、之後＝--later（藤紫）、不做＝灰；每列左邊一條目前選擇的顏色
// - 上面一條比例條＋篩選膠囊；分區可以收起來（原生 <details>）
// - 手機：三個選項按鈕撐滿一排、好按；備註平常收起來，按「備註」才出現輸入框
// - 存好／失敗用畫面下方的小提示（toast），不再佔一行空白
// 再按一次同一個選項＝取消。備註離開輸入框或按 Enter 才存。存失敗退回原本的值。
// 2026-12-11（三家 AI 討論 C9）：30 多項真資料時手機很長，大部分是已經決定過的。
// - 預設篩選「還沒決定」（沒有還沒決定的才是「全部」）
// - 已決定的項目收成一行（標題＋目前選擇的小標），點開才出現三個選項跟備註；三種決策都還在、每次決定仍是 1 次點擊
// - 在「還沒決定」裡按了選擇，那一列不會馬上消失（留到換篩選），按錯可以馬上改回來
const LABEL: Record<Choice, string> = { now: "先做", later: "之後", skip: "不做" };
const SIZE_LABEL = { L: "大", M: "中", S: "小" } as const;
const FILLED: Record<Choice, string> = {
  now: "bg-(--ok) text-(--bg) border-(--ok)",
  later: "bg-(--later) text-(--bg) border-(--later)",
  skip: "bg-(--muted) text-(--bg) border-(--muted)",
};
const BAR: Record<Choice | "none", string> = { now: "bg-(--ok)", later: "bg-(--later)", skip: "bg-(--muted)", none: "bg-(--border)" };
const CHIP: Record<Choice, string> = { now: "dt-chip-ok", later: "dt-chip-later", skip: "dt-chip-muted" };

type Filter = "all" | "none" | Choice | "done" | "dropped";
type Value = { choice: Choice | null; note: string };
type State = Record<string, Value>;
type Toast = { kind: "ok" | "error"; text: string } | null;
const without = (s: State, id: string): State => Object.fromEntries(Object.entries(s).filter(([k]) => k !== id));

async function post(itemId: string, choice: Choice | null, note: string) {
  const res = await fetch("/api/admin/decisions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ itemId, choice, note }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

// demo：訪客參觀（/demo/admin/todo，TODO G4）——按了只在瀏覽器裡變，不打 API、不存
export default function DecisionTable({ items, decisions, demo = false }: { items: TodoItem[]; decisions: Decision[]; demo?: boolean }) {
  const [state, setState] = useState<State>(() =>
    Object.fromEntries(decisions.map((d) => [d.itemId, { choice: d.choice, note: d.note }])),
  );
  // 預設「還沒決定」：開待辦頁通常是來做決定的；全部都決定過了才退回「全部」
  const [filter, setFilterState] = useState<Filter>(() => {
    const decided = new Set(decisions.filter((d) => d.choice).map((d) => d.itemId));
    return items.some((i) => i.status === "open" && !decided.has(i.id)) ? "none" : "all";
  });
  // 這次在目前篩選下按過的項目：就算不再符合篩選也先留著（換篩選才清掉）
  const [kept, setKept] = useState<ReadonlySet<string>>(() => new Set());
  const setFilter = (f: Filter) => {
    setFilterState(f);
    setKept(new Set());
  };
  const [toast, setToast] = useState<Toast>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(toastTimer.current), []);
  const showToast = (t: NonNullable<Toast>) => {
    clearTimeout(toastTimer.current);
    setToast(t);
    if (t.kind === "ok") toastTimer.current = setTimeout(() => setToast(null), 1800);
  };

  // items 含完成／不做的；決策只對還沒做的（open）
  const ids = new Set(items.map((i) => i.id));
  const orphans = Object.entries(state).filter(([id]) => !ids.has(id));
  const open = items.filter((i) => i.status === "open");
  const closed = { done: items.filter((i) => i.status === "done"), dropped: items.filter((i) => i.status === "dropped") };
  const choiceOf = (id: string) => state[id]?.choice ?? null;
  const counts = { all: open.length, none: 0, now: 0, later: 0, skip: 0, done: closed.done.length, dropped: closed.dropped.length };
  for (const i of open) counts[choiceOf(i.id) ?? "none"]++;

  async function save(id: string, title: string, next: Value) {
    const prev = state[id];
    setState((s) => ({ ...s, [id]: next }));
    setKept((k) => new Set(k).add(id));
    try {
      if (!demo) await post(id, next.choice, next.note);
      if (!next.choice && !next.note.trim()) setState((s) => without(s, id));
      const what = next.choice ? LABEL[next.choice] : next.note.trim() ? "備註" : "取消";
      showToast({ kind: "ok", text: demo ? `${title} → ${what}（示範，不會存）` : `${title} → ${what}` });
    } catch (e) {
      setState((s) => (prev ? { ...s, [id]: prev } : without(s, id)));
      showToast({ kind: "error", text: `沒存到（${e instanceof Error ? e.message : "連線失敗"}），已退回` });
    }
  }

  const isClosed = filter === "done" || filter === "dropped";
  const visible = isClosed ? closed[filter] : open.filter((i) => match(filter, choiceOf(i.id)) || kept.has(i.id));
  const groups = Map.groupBy(visible, (i) => i.group ?? i.section);

  return (
    <div>
      {/* 比例條：一眼看出決定了多少 */}
      <div className="flex h-1.5 rounded-full overflow-hidden bg-(--border) mb-3" aria-hidden>
        {(["now", "later", "skip"] as const).map((c) => (
          <span key={c} className={BAR[c]} style={{ width: `${(counts[c] / Math.max(1, open.length)) * 100}%` }} />
        ))}
      </div>

      <div role="group" aria-label="篩選" className="flex gap-1.5 overflow-x-auto -mx-6 px-6 pb-1 mb-5 [scrollbar-width:none] sm:flex-wrap sm:mx-0 sm:px-0">
        {/* 完成的不在這裡看了：2026-11-26 起歷史只有 /admin/done 一份（todo done 會自動補一筆） */}
        {(["all", "none", "now", "later", "skip", "dropped"] as const).filter((f) => counts[f] > 0 || f === "all").map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            className={`shrink-0 inline-flex items-center gap-1.5 h-8 pill-3/8 rounded-full text-xs border transition-colors ${
              filter === f ? "border-(--text) text-(--text) bg-(--surface)" : "border-(--border) text-(--muted) hover:text-(--text)"
            }`}
          >
            {f !== "all" && f !== "dropped" && <span aria-hidden className={`size-2 rounded-full ${BAR[f]}`} />}
            {f === "all" ? "全部" : f === "none" ? "還沒決定" : f === "dropped" ? "評估過不做" : LABEL[f]}
            <span className="font-mono tabular-nums">{counts[f]}</span>
          </button>
        ))}
      </div>

      {visible.length === 0 && <p className="py-8 text-center text-sm font-light text-(--muted)">這個分類沒有項目。</p>}

      <div className="space-y-3">
        {[...groups].map(([name, list]) => {
          const decided = list.filter((i) => choiceOf(i.id)).length;
          return (
            <details key={name} open className="group/sec rounded-sm border border-(--border) bg-(--bg)">
              <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden flex min-h-11 items-center gap-2 px-3 py-2.5 bg-(--surface) rounded-sm group-open/sec:rounded-b-none">
                <span aria-hidden className="text-(--muted) text-xs transition-transform group-open/sec:rotate-90">▸</span>
                <span className="text-sm text-(--text) truncate">{name}</span>
                <span className="ml-auto shrink-0 font-mono text-xs text-(--muted)">
                  {isClosed ? list.length : `${decided}/${list.length}`}
                </span>
              </summary>
              <ul className="divide-y divide-(--border)">
                {list.map((item) => (
                  <Row key={item.id} item={item} value={state[item.id]} readOnly={isClosed} onSave={(v) => void save(item.id, item.title, v)} />
                ))}
              </ul>
            </details>
          );
        })}
      </div>

      {orphans.length > 0 && (
        <section className="mt-8">
          <h2 className="text-sm text-(--text) mb-1">待辦裡已經找不到的決定</h2>
          <p className="text-xs font-light text-(--muted) mb-2">待辦被刪掉或改了編號，留下的選擇跟備註。確認不需要就清掉。</p>
          <ul className="border-y border-(--border) divide-y divide-(--border)">
            {orphans.map(([id, v]) => (
              <li key={id} className="py-2.5 flex items-center justify-between gap-4 text-sm font-light">
                <span className="min-w-0 truncate">
                  <span className="font-mono text-xs text-(--muted) mr-2">{id.replace(/^t:/, "")}</span>
                  {v.choice ? LABEL[v.choice] : "—"}
                  {v.note && <span className="text-(--muted)"> · {v.note}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => void save(id, id.replace(/^t:/, ""), { choice: null, note: "" })}
                  className="shrink-0 h-8 pill-3/8 rounded-full border border-(--border) text-xs text-(--muted) hover:text-(--warn) hover:border-(--warn)"
                >
                  清掉
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 存檔提示：畫面下方置中，存好 1.8 秒自己消失；失敗會留著 */}
      <div role="status" aria-live="polite" className="fixed inset-x-0 bottom-5 z-40 flex justify-center px-6 pointer-events-none">
        {toast && (
          <p
            className={`enter-up pointer-events-auto max-w-full truncate rounded-full pill-4/8.5 py-2 text-xs shadow-sm border ${
              toast.kind === "ok" ? "bg-(--ok-lt) text-(--ok) border-(--ok)" : "bg-(--warn-lt) text-(--warn) border-(--warn)"
            }`}
          >
            {toast.kind === "ok" ? "✓ 已存　" : "✕ "}
            {toast.text}
          </p>
        )}
      </div>
    </div>
  );
}

function match(f: Filter, c: Choice | null) {
  return f === "all" || (f === "none" ? c === null : c === f);
}

function Row({ item, value, readOnly, onSave }: { item: TodoItem; value: Value | undefined; readOnly?: boolean; onSave: (v: Value) => void }) {
  const choice = value?.choice ?? null;
  const note = value?.note ?? "";
  const [draft, setDraft] = useState(note);
  const [editing, setEditing] = useState(false);
  const [expanded, setExpanded] = useState(false);
  // 已決定的項目先收成一行（C9）；剛在這頁按過的、或還沒決定的照舊展開
  const [full, setFull] = useState(choice === null);
  const asked = (item.asked ?? /^>\s*\*\*Claude 問/m.test(item.detail)) && item.status === "open";
  // 真後台的列表不帶全文（item.detail 是空的、item.more 說有沒有更多），點開才抓；訪客參觀的範例資料直接帶全文
  const [detail, setDetail] = useState(item.detail);
  const [loading, setLoading] = useState(false);
  const hasMore = item.more ?? (item.detail.includes("\n") || item.summary.endsWith("…") || item.detail.replace(/\s/g, "").length > item.summary.replace(/\s/g, "").length + 12);
  const toggleDetail = async () => {
    const next = !expanded;
    setExpanded(next);
    if (!next || detail) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/admin/decisions?detail=${encodeURIComponent(item.id)}`, { signal: AbortSignal.timeout(10_000) });
      setDetail(r.ok ? ((await r.json()) as { detail: string }).detail : "讀不到說明，重新整理再試一次。");
    } catch {
      setDetail("讀不到說明，重新整理再試一次。");
    } finally {
      setLoading(false);
    }
  };
  const titleId = `todo-${item.id.replace(/[^\w-]/g, "_")}`;
  const commitNote = () => {
    setEditing(false);
    if (draft.trim() !== note.trim()) onSave({ choice, note: draft });
  };

  if (!readOnly && choice && !full) {
    return (
      <li className="dt-row dt-row-compact">
        <span aria-hidden className={`dt-bar ${BAR[choice]}`} />
        <button
          type="button"
          aria-expanded={false}
          onClick={() => setFull(true)}
          className="flex w-full min-h-11 items-center gap-2 py-2.5 pl-4 pr-3 text-left hover:bg-(--surface) transition-colors"
        >
          <span className="min-w-0 flex-1 truncate text-sm text-(--text)">
            {item.code && <span className="font-mono text-xs text-(--muted) mr-1.5">{item.code}</span>}
            {item.title}
          </span>
          {asked && <span className="dt-chip dt-chip-later shrink-0">Claude 有問題</span>}
          {note && <span aria-hidden className="shrink-0 text-xs">📝</span>}
          <span className={`dt-chip ${CHIP[choice]} shrink-0`}>{LABEL[choice]}</span>
          <span className="sr-only">，點開修改</span>
          <span aria-hidden className="shrink-0 text-xs text-(--muted)">▸</span>
        </button>
      </li>
    );
  }

  return (
    // content-visibility：捲不到的列先不排版、不繪製（手機上 98 列不用一次畫完；Ctrl+F 照樣找得到；TODO S2）
    <li className="dt-row">
      <span aria-hidden className={`dt-bar ${BAR[choice ?? "none"]}`} />
      <div className="min-w-0">
        <p id={titleId} className="text-sm leading-snug text-(--text)">
          {item.code && <span className="font-mono text-xs text-(--muted) mr-1.5">{item.code}</span>}
          {item.title}
          {item.size && <span className="ml-1.5 font-mono text-xs text-(--muted)">{SIZE_LABEL[item.size]}</span>}
          {item.needsYou && <span className="dt-chip dt-chip-warn">要你</span>}
          {item.recommended && <span className="dt-chip dt-chip-accent">推薦</span>}
          {asked && <span className="dt-chip dt-chip-later">Claude 有問題</span>}
        </p>
        {item.summary && !expanded && (
          <p className="mt-1 text-xs font-light text-(--muted) line-clamp-2">{item.summary}</p>
        )}
        {hasMore && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => void toggleDetail()}
            className="mt-1 inline-flex min-h-6 min-w-6 items-center gap-1 text-xs text-(--accent) hover:underline underline-offset-2"
          >
            <span aria-hidden className={`inline-block transition-transform ${expanded ? "rotate-90" : ""}`}>▸</span>
            {expanded ? "收起說明" : "完整說明"}
          </button>
        )}
        {expanded && (
          <div className="mt-2 rounded-sm bg-(--surface) px-3 py-2.5">
            {loading ? <p className="text-[12px] font-light text-(--muted)">讀取中…</p> : <MiniMarkdown text={detail} />}
          </div>
        )}
        {readOnly && item.doneAt && (
          <p className="mt-1 font-mono text-xs text-(--muted)">完成於 {twStamp(item.doneAt).slice(0, 10)}</p>
        )}
        {note && !editing && (
          <button type="button" onClick={() => setEditing(true)} className="mt-1.5 min-h-6 text-left text-xs text-(--text) bg-(--surface) rounded-sm px-2 py-1">
            📝 {note}
          </button>
        )}
        {editing && (
          <input
            type="text"
            autoFocus
            value={draft}
            maxLength={1000}
            placeholder="寫點備註，按 Enter 存"
            aria-label={`${item.title} 的備註`}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commitNote}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.currentTarget.blur();
              if (e.key === "Escape") { setDraft(note); setEditing(false); }
            }}
            className="mt-2 w-full rounded-sm bg-(--surface) border border-(--field-border) focus:border-(--accent) outline-hidden px-2 py-1.5 text-sm font-light text-(--text) placeholder:text-(--muted)"
          />
        )}
      </div>
      {!readOnly && <div role="group" aria-labelledby={titleId} className="dt-acts">
        {(["now", "later", "skip"] as const).map((c) => (
          <button
            key={c}
            type="button"
            aria-pressed={choice === c}
            onClick={() => onSave({ choice: choice === c ? null : c, note: draft })}
            className={`dt-act dt-act-choice ${choice === c ? FILLED[c] : ""}`}
          >
            {LABEL[c]}
          </button>
        ))}
        <button
          type="button"
          aria-label={`${item.title}：${note ? "改" : "加"}備註`}
          aria-expanded={editing}
          onClick={() => setEditing((v) => !v)}
          className={`dt-act dt-act-note ${editing || note ? "border-(--accent) text-(--accent)" : ""}`}
        >
          備註
        </button>
      </div>}
    </li>
  );
}
