"use client";

import { Suspense, lazy, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { useMediaQuery } from "@/shared/client/hooks";
import { twClockSec } from "@/shared/format";
import SceneErrorBoundary from "@/features/radar-3d/components/SceneErrorBoundary";
import Radar2DFallback from "@/features/radar-3d/components/Radar2DFallback";
import type { LiveData } from "@/features/radar-3d/components/Radar3DScene";
import { useThemeColors } from "@/features/radar-3d/lib/use-theme-colors";
import {
  BUFFER_MS, PHASE_LABEL, flightNo, fmtFt, fmtKmh, fmtKt, fmtM, fmtVr, indexFrame, isFrame, shownAt,
  type Frame, type Pt, type Shown,
} from "@/features/radar-3d/lib/radar-3d";

// /radar/3d 的互動島（2026-12-15，期末專題展示用）。頁面外殼是靜態的（○），這裡在瀏覽器抓 /api/radar/live。
// - 抓資料：每 5 秒一次（直播畫面是 2 秒；這頁不用更密），背景分頁不抓；連 3 次失敗才顯示「讀不到」
// - 有 WebGL、沒開「減少動態」→ lazy 載入 three.js 場景；否則 2D 俯視＋側視的靜態後備（減少動態的人可以自己按「仍要看 3D」）
// - 播放時間＝伺服器現在 − 延遲 − 4 秒緩衝，取樣之間內插（radar-3d.ts 的 poseAt）
const Radar3DScene = lazy(() => import("@/features/radar-3d/components/Radar3DScene"));

const POLL_MS = 5_000;
const EXAGGERATE = [1, 4, 8] as const;

// WebGL 支援度只量一次（建一個 canvas 試 getContext）
let glCache: "yes" | "no" | null = null;
function glSnapshot(): "yes" | "no" {
  if (glCache) return glCache;
  try {
    const c = document.createElement("canvas");
    glCache = c.getContext("webgl2") || c.getContext("webgl") ? "yes" : "no";
  } catch {
    glCache = "no";
  }
  return glCache;
}
const noop = () => () => {};

type Live = { frame: Frame; index: Map<string, Pt[]>; offset: number };

export default function Radar3D() {
  const colors = useThemeColors();
  const gl = useSyncExternalStore(noop, glSnapshot, () => "checking" as const);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const narrow = useMediaQuery("(width < 640px)") ?? false;
  const [force3d, setForce3d] = useState(false);
  const [live, setLive] = useState<Live | null>(null);
  const [fails, setFails] = useState(0);
  const [clock, setClock] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [exag, setExag] = useState<(typeof EXAGGERATE)[number]>(4);
  const [autoRotate, setAutoRotate] = useState(true);
  const [resetKey, setResetKey] = useState(0);
  const [onScreen, setOnScreen] = useState(true);
  const [full, setFull] = useState(false);
  const dataRef = useRef<LiveData>({ index: new Map(), delayMs: 0, offset: 0 });
  const wrapRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);

  // 抓資料
  useEffect(() => {
    let ctrl: AbortController | null = null;
    const load = async () => {
      if (document.hidden) return;
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        const res = await fetch("/api/radar/live", { signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(8_000)]), cache: "no-store" });
        if (!res.ok) throw new Error(String(res.status));
        const f: unknown = await res.json();
        if (!isFrame(f)) throw new Error("unexpected shape");
        const index = indexFrame(f);
        const offset = f.now - Date.now();
        dataRef.current = { index, delayMs: f.delayMs, offset };
        setLive({ frame: f, index, offset });
        setClock(Date.now());
        setFails(0);
      } catch {
        if (!ctrl?.signal.aborted) setFails((n) => n + 1);
      }
    };
    void load();
    const timer = setInterval(() => void load(), POLL_MS);
    const onVis = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVis);
      ctrl?.abort();
    };
  }, []);

  const show3d = gl === "yes" && reduced !== null && (!reduced || force3d);
  const fallback = gl === "no" || (reduced === true && !force3d);

  // 列表、資訊卡、狀態列每秒更新一次（3D 場景自己每格內插）；2D 後備每 5 秒跟著資料更新就好
  useEffect(() => {
    if (!show3d) return;
    const t = setInterval(() => {
      if (!document.hidden) setClock(Date.now());
    }, 1000);
    return () => clearInterval(t);
  }, [show3d]);

  // 捲出畫面就停畫（frameloop never）
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const on = () => setFull(document.fullscreenElement === wrapRef.current);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);

  const P = live ? clock + live.offset - live.frame.delayMs - BUFFER_MS : 0;
  const shown: Shown[] = live && clock ? shownAt(live.index, live.frame.info, P) : [];
  const sel = selected ? shown.find((s) => s.id === selected) ?? null : null;
  const delayMin = live ? Math.round(live.frame.delayMs / 60_000) : 0;
  const state = fails >= 3 && !live ? "error" : live && !live.frame.online ? "offline" : live && shown.length === 0 ? "quiet" : live ? "ok" : "loading";

  const btn = "inline-flex min-h-11 sm:min-h-9 items-center justify-center rounded-sm border px-3 text-xs font-mono tracking-wider transition-colors";
  const off = "border-(--border) text-(--muted) hover:border-(--accent) hover:text-(--accent)";
  const on = "border-(--accent) text-(--accent)";

  return (
    <div ref={wrapRef} className="bg-(--bg) [&:fullscreen]:overflow-auto [&:fullscreen]:p-6">
      {/* 狀態列 */}
      <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs text-(--muted)" aria-live="polite">
        <span className="inline-flex items-center gap-2">
          <span aria-hidden className={`inline-block size-1.5 rounded-full ${state === "ok" || state === "quiet" ? "bg-(--accent)" : "bg-(--muted)"}`} />
          資料時間 {live && clock ? twClockSec(P) : "--:--:--"}
        </span>
        {live && <span>{delayMin > 0 ? `畫面延遲約 ${delayMin} 分鐘 · Delayed` : "即時 · Live"}</span>}
        <span>
          畫面中 <span className="text-(--text)">{shown.length}</span> 架
        </span>
      </p>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <div>
          {/* 操作列 */}
          <div className="mb-2 flex flex-wrap items-center gap-2" role="toolbar" aria-label="3D 雷達操作">
            <span className="mr-1 text-xs text-(--muted)">高度誇張</span>
            {EXAGGERATE.map((v) => (
              <button key={v} type="button" aria-pressed={exag === v} onClick={() => setExag(v)} className={`${btn} ${exag === v ? on : off}`}>
                ×{v}
              </button>
            ))}
            {show3d && (
              <>
                <button type="button" aria-pressed={autoRotate} onClick={() => setAutoRotate((x) => !x)} className={`${btn} ${autoRotate ? on : off}`}>
                  自動旋轉
                </button>
                <button type="button" onClick={() => setResetKey((k) => k + 1)} className={`${btn} ${off}`}>
                  重設視角
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => void (full ? document.exitFullscreen() : wrapRef.current?.requestFullscreen())?.catch(() => {})}
              className={`${btn} ${off} ml-auto`}
            >
              {full ? "離開全螢幕" : "全螢幕"}
            </button>
          </div>

          <div
            ref={boxRef}
            data-testid="radar3d-stage"
            className={`relative overflow-hidden rounded-sm border border-(--border) bg-(--bg) ${full ? "h-[calc(100svh-9rem)]" : "h-[min(62svh,30rem)] sm:h-[34rem] xl:h-[38rem]"}`}
            role="region"
            aria-label="3D 立體雷達：小港機場周圍的飛機，可以拖曳旋轉、滾輪或兩指縮放"
          >
            {show3d && (
              <SceneErrorBoundary fallback={<Radar2DFallback shown={shown} index={live?.index ?? new Map()} P={P} selected={selected} onSelect={setSelected} />}>
                <Suspense fallback={<StageNote text="載入 3D 場景…" />}>
                  <Radar3DScene
                    dataRef={dataRef}
                    shown={shown}
                    selected={selected}
                    onSelect={setSelected}
                    exaggerate={exag}
                    colors={colors}
                    autoRotate={autoRotate}
                    onInteract={() => setAutoRotate(false)}
                    resetKey={resetKey}
                    active={onScreen}
                    narrow={narrow}
                  />
                </Suspense>
              </SceneErrorBoundary>
            )}
            {fallback && <Radar2DFallback shown={shown} index={live?.index ?? new Map()} P={P} selected={selected} onSelect={setSelected} />}
            {!show3d && !fallback && <StageNote text="載入中…" />}
            {state !== "ok" && state !== "loading" && (
              <div className="pointer-events-none absolute inset-x-0 top-1/3 text-center">
                <p className="font-serif text-lg text-(--text)">
                  {state === "quiet" ? "空域安靜中" : state === "offline" ? "接收器暫時離線" : "暫時讀不到雷達資料"}
                </p>
                <p className="mt-1 text-xs text-(--muted)">
                  {state === "quiet" ? "畫面範圍裡目前沒有飛機，有飛機進來會自動出現" : state === "offline" ? "恢復連線後會自動更新" : "每 5 秒會再試一次"}
                </p>
              </div>
            )}
            {fallback && reduced && gl === "yes" && (
              <button type="button" onClick={() => setForce3d(true)} className={`${btn} ${off} absolute right-3 top-3 bg-(--bg)`}>
                仍要看 3D（有動畫）
              </button>
            )}
          </div>

          {/* 圖例 */}
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-(--muted)">
            <li className="inline-flex items-center gap-2"><span aria-hidden className="inline-block size-2 rounded-full bg-(--accent)" />飛機（點一下看詳細）</li>
            <li className="inline-flex items-center gap-2"><span aria-hidden className="inline-block h-px w-5 bg-(--accent)" />過去 5 分鐘航跡</li>
            <li className="inline-flex items-center gap-2"><span aria-hidden className="inline-block h-3 w-px bg-(--muted)" />落地線（正下方位置）</li>
            <li className="inline-flex items-center gap-2"><span aria-hidden className="inline-block w-5 border-t border-dashed border-(--accent)" />3° 下滑道（跑道 09／27）</li>
            <li>高度 ×{exag}（實際比例會太扁）</li>
          </ul>
        </div>

        {/* 右欄：選到的飛機＋列表（手機在畫面下面） */}
        <aside className={`flex flex-col gap-4 lg:max-h-[calc(38rem+3.25rem)] ${full ? "lg:max-h-[calc(100svh-6rem)]" : ""}`} aria-label="飛機資料">
          <Detail s={sel} />
          <div className="min-h-0 flex-1">
            <h2 className="mb-2 flex items-baseline justify-between text-xs tracking-[0.2em] text-(--muted)">
              <span>畫面中的飛機 · Aircraft</span>
              <span className="font-mono">{shown.length}</span>
            </h2>
            {shown.length > 0 ? (
              <ul className="max-h-72 divide-y divide-(--border) overflow-y-auto border-y border-(--border) lg:max-h-none lg:h-full" data-testid="radar3d-list">
                {shown.map((s) => (
                  <li key={s.id}>
                    <button
                      type="button"
                      aria-pressed={selected === s.id}
                      onClick={() => setSelected(selected === s.id ? null : s.id)}
                      className={`flex min-h-11 w-full items-baseline gap-3 px-1 py-2 text-left text-sm transition-colors hover:text-(--accent) ${selected === s.id ? "text-(--accent)" : "text-(--text)"}`}
                    >
                      <span className="w-20 shrink-0 font-mono">{flightNo(s)}</span>
                      <span className="flex-1 truncate text-xs text-(--muted)">{PHASE_LABEL[s.phase].split(" · ")[0]}</span>
                      <span className="shrink-0 font-mono text-xs">{fmtFt(s.alt)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-y border-(--border) py-3 text-xs text-(--muted)">{state === "loading" ? "讀取中…" : "目前沒有飛機"}</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

function StageNote({ text }: { text: string }) {
  return <p className="absolute inset-0 flex items-center justify-center text-xs tracking-[0.2em] text-(--muted)">{text}</p>;
}

function Detail({ s }: { s: Shown | null }) {
  if (!s) {
    return (
      <div className="rounded-sm border border-(--border) px-4 py-3 text-xs leading-relaxed text-(--muted)" data-testid="radar3d-detail">
        點畫面上的亮點，或下面列表的一班，看呼號、機型、高度、速度與飛行階段。
      </div>
    );
  }
  const i = s.info;
  const rt = i?.rt;
  const rows: [string, string, string?][] = [
    ["高度 · Alt", fmtFt(s.alt), fmtM(s.alt)],
    ["地速 · Speed", fmtKt(s.sp), fmtKmh(s.sp)],
    ["垂直速率 · V/S", fmtVr(s.vr)],
    ["階段 · Phase", PHASE_LABEL[s.phase].split(" · ")[0], PHASE_LABEL[s.phase].split(" · ")[1]],
  ];
  return (
    <div className="rounded-sm border border-(--accent) px-4 py-3" data-testid="radar3d-detail">
      <p className="font-mono text-xl text-(--accent)">{flightNo(s)}</p>
      <p className="mt-0.5 text-xs text-(--muted)">
        {[i?.an, i?.tn ?? i?.ty, i?.f && i.f !== flightNo(s) ? `呼號 ${i.f}` : null].filter(Boolean).join(" · ") || "沒有班號的飛機（不顯示機體資料）"}
      </p>
      {rt && (
        <p className="mt-2 text-sm text-(--text)">
          <span className="font-mono">{rt.o.i ?? rt.o.c ?? ""}</span> {rt.o.n} <span className="text-(--muted)">→</span> <span className="font-mono">{rt.d.i ?? rt.d.c ?? ""}</span> {rt.d.n}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
        {rows.map(([k, v, sub]) => (
          <div key={k}>
            <dt className="text-[0.75rem] text-(--muted)">{k}</dt>
            <dd className="font-mono text-sm text-(--text)">
              {v}
              {sub && <span className="block text-xs text-(--muted)">{sub}</span>}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
