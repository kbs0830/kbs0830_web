"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import type { Route } from "next";
import Link from "next/link";
import { matchItems, type ToolKind } from "@/lib/site/site-map";

// /tools 總覽的搜尋＋分類篩選＋收藏（2026-11-29，使用者：「讓小工具好找一點」）。
// 清單從 server 傳進來（lib/site/site-map.ts 的 TOOL_PAGES）；沒開 JS 時也是完整清單（SSR 會把全部列出來）。
// 收藏存在這個瀏覽器的 localStorage（key：tool-favs，網址用空格分隔），不上傳——已經列在 /cookies。
export interface ExplorerTool {
  href: Route;
  zh: string;
  en: string;
  desc: string;
  kind: ToolKind;
  isNew?: boolean;
}

const KEY = "tool-favs";
const listeners = new Set<() => void>();
const subscribe = (cb: () => void) => {
  listeners.add(cb);
  window.addEventListener("storage", cb);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", cb);
  };
};
const readRaw = () => {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return ""; // 無痕模式讀不到：當成沒有收藏
  }
};
const writeFavs = (set: Set<string>) => {
  try {
    localStorage.setItem(KEY, [...set].join(" "));
  } catch {}
  listeners.forEach((l) => l());
};

function Row({ t, fav, onFav }: { t: ExplorerTool; fav: boolean; onFav: () => void }) {
  return (
    <li className="flex items-start gap-2 border-b border-(--border)">
      <Link href={t.href} className="group flex flex-col gap-1 py-4 flex-1 min-w-0">
        <span className="flex items-baseline gap-3 flex-wrap">
          <span className="text-base font-light text-(--text) group-hover:text-(--accent) transition-colors">{t.zh}</span>
          <span className="text-[11px] text-(--muted) font-mono tracking-wider">{t.en}</span>
          {t.isNew && <span className="text-[10px] text-(--accent) font-mono border border-(--accent) rounded-sm px-1.5 leading-4">新</span>}
        </span>
        <span className="text-sm font-light text-(--muted) leading-relaxed">{t.desc}</span>
      </Link>
      <button
        type="button"
        onClick={onFav}
        aria-pressed={fav}
        aria-label={fav ? `取消收藏${t.zh}` : `收藏${t.zh}`}
        className={`mt-3 size-10 shrink-0 text-lg transition-colors ${fav ? "text-(--accent)" : "text-(--muted) hover:text-(--accent)"}`}
      >
        {fav ? "★" : "☆"}
      </button>
    </li>
  );
}

export default function ToolsExplorer({ tools, kinds }: { tools: ExplorerTool[]; kinds: { kind: ToolKind; label: string }[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [kind, setKind] = useState<ToolKind | "all">("all");
  const raw = useSyncExternalStore(subscribe, readRaw, () => "");
  const favs = new Set(raw.split(" ").filter(Boolean));

  const toggle = (href: string) => {
    const next = new Set(favs);
    if (!next.delete(href)) next.add(href);
    writeFavs(next);
  };

  const searching = q.trim() !== "";
  const hits = new Set(
    matchItems(
      tools.map((t) => ({ href: t.href, title: t.zh, sub: t.en, keywords: t.desc })),
      q,
    ).map((i) => i.href),
  );
  const visible = tools.filter((t) => (kind === "all" || t.kind === kind) && (!searching || hits.has(t.href)));
  const favTools = tools.filter((t) => favs.has(t.href) && (!searching || hits.has(t.href)));
  const chip = (on: boolean) =>
    `px-3 py-1.5 text-xs border rounded-sm transition-colors ${on ? "border-(--accent) text-(--accent)" : "border-(--border) text-(--muted) hover:text-(--accent)"}`;

  return (
    <div className="space-y-10">
      <div className="space-y-4">
        <label className="flex flex-col gap-2 text-[11px] text-(--muted) font-mono tracking-wide">
          找工具（例如「畳」「METAR」「電費」，Enter 開第一個）
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value.slice(0, 40))}
            onKeyDown={(e) => {
              // Enter 直接開第一個結果、Esc 清掉搜尋
              if (e.key === "Enter" && searching && visible[0]) router.push(visible[0].href);
              if (e.key === "Escape") setQ("");
            }}
            placeholder={`在 ${tools.length} 個小工具裡搜尋`}
            className="w-full bg-transparent border border-(--border) rounded-sm px-3 py-2.5 text-base text-(--text) font-sans font-light focus:outline-none focus:border-(--accent)"
          />
        </label>
        <div className="flex flex-wrap gap-2" role="group" aria-label="分類">
          <button type="button" aria-pressed={kind === "all"} className={chip(kind === "all")} onClick={() => setKind("all")}>
            全部 {tools.length}
          </button>
          {kinds.map((k) => (
            <button key={k.kind} type="button" aria-pressed={kind === k.kind} className={chip(kind === k.kind)} onClick={() => setKind(k.kind)}>
              {k.label} {tools.filter((t) => t.kind === k.kind).length}
            </button>
          ))}
        </div>
      </div>

      {favTools.length > 0 && (
        <section aria-labelledby="tools-favs">
          <h2 id="tools-favs" className="text-xs tracking-[0.2em] text-(--accent) font-mono mb-2">
            ★ 我的收藏
          </h2>
          <ul className="grid md:grid-cols-2 md:gap-x-10 border-t border-(--border)">
            {favTools.map((t) => (
              <Row key={t.href} t={t} fav onFav={() => toggle(t.href)} />
            ))}
          </ul>
        </section>
      )}

      {visible.length === 0 ? (
        <p className="text-sm font-light text-(--muted)" role="status">
          沒有符合「{q}」的小工具。換個字試試，或按 Ctrl＋K 搜尋整個網站。
        </p>
      ) : (
        kinds
          .filter((k) => visible.some((t) => t.kind === k.kind))
          .map(({ kind: k, label }) => (
            <section key={k} aria-labelledby={`tools-${k}`}>
              <h2 id={`tools-${k}`} className="text-xs tracking-[0.2em] text-(--accent) font-mono mb-2">
                {label}
              </h2>
              <ul className="grid md:grid-cols-2 md:gap-x-10 border-t border-(--border)">
                {visible
                  .filter((t) => t.kind === k)
                  .map((t) => (
                    <Row key={t.href} t={t} fav={favs.has(t.href)} onFav={() => toggle(t.href)} />
                  ))}
              </ul>
            </section>
          ))
      )}
      {searching && visible.length > 0 && (
        <p className="text-[11px] text-(--muted) font-mono" role="status">
          找到 {visible.length} 個
        </p>
      )}
    </div>
  );
}
