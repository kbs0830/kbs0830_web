"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import { mapOrder, neighbor, type NavDir } from "@/shared/client/map-nav";
import { PREFECTURES } from "./prefectures";
import geo from "./geo-pref.json";
import type { JapanMapProps } from "./types";
import "./japan-map.css";

// 日本 47 都道府縣地圖（2026-12-14，日本住宿熱度地圖；都道府県踏破地圖也用）：每縣一個 path（role=button），顏色由呼叫端給。
// 底圖 geo-pref.json 由 scripts/build-japan-geo.py 從 Natural Earth（public domain）簡化產生，約 20KB；沖繩放在左上小圖框。
// 鍵盤（照選舉地圖 ElectionMap 的做法與三個坑）：整張圖一個 Tab 停靠點、方向鍵往那個方向找最近的縣、Home／End 最北／最南、Enter／空白鍵選取；
//   選取框與對焦框另外畫在最上層（畫在色塊自己的 stroke 上會被鄰居蓋掉一半；也不用瀏覽器預設 outline，它在 SVG 上會畫成大圓）。
// 小縣（東京、大阪、香川）在手機上很難點：手機版請用 JapanTileMap（方塊地圖），兩個吃同一組 props。

const UNITS = PREFECTURES.map((p) => ({ k: p.code, a: geo.p[p.code as keyof typeof geo.p].a as [number, number], d: geo.p[p.code as keyof typeof geo.p].d }));
const ORDERED = mapOrder(UNITS);

export default function JapanMap({ cells, sel, onSelect, ariaLabel, kbdHint = "方向鍵在地圖上移動，Enter 選取", className }: JapanMapProps) {
  const hintId = useId();
  const refs = useRef(new Map<string, SVGPathElement>());
  const [cursor, setCursor] = useState<string | null>(null);
  const [ring, setRing] = useState<string | null>(null);

  const nav = ORDERED.filter((u) => !cells[u.k]?.nodata);
  const has = (k: string | null) => k !== null && nav.some((u) => u.k === k);
  const stop = has(cursor) ? cursor : has(sel) ? sel : (nav[0]?.k ?? null);
  const selUnit = sel ? UNITS.find((u) => u.k === sel) : undefined;
  const ringUnit = ring ? UNITS.find((u) => u.k === ring) : undefined;

  const move = (to: string | null) => {
    if (!to) return;
    setCursor(to);
    refs.current.get(to)?.focus();
  };
  const keydown = (e: KeyboardEvent<SVGPathElement>, k: string) => {
    const dirs: Record<string, NavDir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(k);
    } else if (e.key in dirs) {
      e.preventDefault();
      move(neighbor(nav, k, dirs[e.key]));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      move((e.key === "Home" ? nav[0] : nav.at(-1))?.k ?? null);
    }
  };

  return (
    <div className={["jm-geo", className].filter(Boolean).join(" ")}>
      <svg viewBox={geo.vb.join(" ")} role="group" aria-label={ariaLabel} aria-describedby={hintId}>
        <path d={geo.inset} className="jm-inset" aria-hidden="true" />
        {ORDERED.map((u) => {
          const c = cells[u.k];
          return (
            <path
              key={u.k}
              ref={(el) => {
                if (el) refs.current.set(u.k, el);
                return () => {
                  refs.current.delete(u.k);
                };
              }}
              d={u.d}
              role="button"
              tabIndex={u.k === stop ? 0 : -1}
              aria-label={c?.tip}
              aria-pressed={u.k === sel}
              aria-disabled={c?.nodata || undefined}
              data-code={u.k}
              className={[c?.nodata ? "jm-nodata" : "", c?.dim ? "jm-dim" : ""].filter(Boolean).join(" ") || undefined}
              style={{ fill: c?.fill }}
              onClick={() => {
                if (c?.nodata) return;
                setCursor(u.k);
                onSelect(u.k);
              }}
              onKeyDown={(e) => !c?.nodata && keydown(e, u.k)}
              onFocus={(e) => {
                setCursor(u.k);
                setRing(e.currentTarget.matches(":focus-visible") ? u.k : null);
              }}
              onBlur={() => setRing(null)}
            >
              <title>{c?.tip}</title>
            </path>
          );
        })}
        {selUnit && <path d={selUnit.d} className="jm-selring" aria-hidden="true" />}
        {ringUnit && (
          <g aria-hidden="true">
            <path d={ringUnit.d} className="jm-ring-halo" />
            <path d={ringUnit.d} className="jm-ring" />
          </g>
        )}
      </svg>
      <p id={hintId} className="jm-kbd">
        {kbdHint}
      </p>
    </div>
  );
}
