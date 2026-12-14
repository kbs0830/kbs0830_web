"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { mapOrder, neighbor, type NavDir } from "@/shared/client/map-nav";
import { PREFECTURES, TILE_COLS, TILE_CORNER, TILE_ROWS } from "./prefectures";
import type { JapanMapProps } from "./types";
import "./japan-map.css";

// 日本 47 都道府縣「方塊地圖」（2026-12-14）：每縣一格、大小一樣，手機 390px 上每一格都點得到（實際形狀的東京、大阪、香川只有幾個像素）。
// 9 欄 × 13 列，位置在 prefectures.ts；左上角空白處（TILE_CORNER，prefectures.test 會擋格子放進這塊）可以放 corner（例如目前選取的縣的完整名稱與數字），不浪費版面。
// 格子寬度跟著容器（撐滿內容寬），間距固定；選取用格子內側的框線，不改變格子大小。
// 鍵盤跟 JapanMap 一樣：一個 Tab 停靠點＋方向鍵找那個方向最近的格子（同一支 map-nav）。

const UNITS = PREFECTURES.map((p) => ({ k: p.code, a: p.tile, p }));
const ORDERED = mapOrder(UNITS);

export default function JapanTileMap({ cells, sel, onSelect, ariaLabel, kbdHint = "方向鍵在地圖上移動，Enter 選取", className, corner }: JapanMapProps & { corner?: ReactNode }) {
  const hintId = useId();
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const [cursor, setCursor] = useState<string | null>(null);
  const nav = ORDERED.filter((u) => !cells[u.k]?.nodata);
  const has = (k: string | null) => k !== null && nav.some((u) => u.k === k);
  const stop = has(cursor) ? cursor : has(sel) ? sel : (nav[0]?.k ?? null);

  const move = (to: string | null) => {
    if (!to) return;
    setCursor(to);
    refs.current.get(to)?.focus();
  };
  const keydown = (e: KeyboardEvent<HTMLButtonElement>, k: string) => {
    const dirs: Record<string, NavDir> = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right" };
    if (e.key in dirs) {
      e.preventDefault();
      move(neighbor(nav, k, dirs[e.key]));
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      move((e.key === "Home" ? nav[0] : nav.at(-1))?.k ?? null);
    }
  };

  return (
    <div className={["jm-tiles", className].filter(Boolean).join(" ")}>
      <div role="group" aria-label={ariaLabel} aria-describedby={hintId} className="jm-grid" style={{ gridTemplateColumns: `repeat(${TILE_COLS}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${TILE_ROWS}, auto)` }}>
        {corner && (
          <div className="jm-corner" style={{ gridColumn: `1 / span ${TILE_CORNER.cols}`, gridRow: `1 / span ${TILE_CORNER.rows}` }}>
            {corner}
          </div>
        )}
        {ORDERED.map(({ k, p }) => {
          const c = cells[k];
          return (
            <button
              key={k}
              ref={(el) => {
                if (el) refs.current.set(k, el);
                return () => {
                  refs.current.delete(k);
                };
              }}
              type="button"
              tabIndex={k === stop ? 0 : -1}
              aria-label={c?.tip ?? p.zh}
              aria-pressed={k === sel}
              disabled={c?.nodata}
              data-code={k}
              className={["jm-tile", c?.dim ? "jm-dim" : "", c?.dark && !c.dim ? "jm-dark" : "", k === sel ? "jm-on" : ""].filter(Boolean).join(" ")}
              style={{ gridColumn: p.tile[0] + 1, gridRow: p.tile[1] + 1, background: c?.nodata ? undefined : c?.fill }}
              onClick={() => {
                setCursor(k);
                onSelect(k);
              }}
              onKeyDown={(e) => keydown(e, k)}
              onFocus={() => setCursor(k)}
            >
              <span aria-hidden="true">{p.short}</span>
            </button>
          );
        })}
      </div>
      <p id={hintId} className="jm-kbd">
        {kbdHint}
      </p>
    </div>
  );
}
