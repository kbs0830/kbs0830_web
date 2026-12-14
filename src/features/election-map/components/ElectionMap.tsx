"use client";

import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { MapView } from "@/features/election-map/lib/view";
import { mapOrder, neighbor, type NavDir } from "@/shared/client/map-nav";

// 水質硬度地圖（features/water-hardness/components/）也用這張圖：只要 vb 與 units，所以 view 收 Pick<MapView, "vb" | "units">；ariaLabel／lang／loadingText 是它用的選項。

// SVG 地圖。每個單位是一個 path（role=button），被選到的、鍵盤對焦的另外畫一層外框在最上面。
// 鍵盤（2026-12-03 全站 UI/UX 健檢包 F）：整張地圖只佔「一個」Tab 停靠點（roving tabindex）——
//   Tab 進來落在目前選取的單位（沒有就是最北邊那個），方向鍵往那個方向找最近的單位，Home／End 跳到最北／最南，Enter／空白鍵選取，再按一次 Tab 就離開地圖。
//   以前每個色塊都是 Tab 停靠點，而且 DOM 順序是資料檔的順序（台東→宜蘭→台北…），要按幾十下才走得出地圖。
//   DOM 順序改成北→南、西→東（讀屏的瀏覽模式也照地理順序念）。
// 三個踩過的坑（e2e/election-map.spec.ts 有回歸測試）：
//  1. 多邊形的「洞」要一起存＋fill-rule: evenodd，不然新北市會把裡面的台北市整個蓋住。
//  2. 不能用瀏覽器預設的對焦外框（outline: auto）：它在 SVG 上會被畫成蓋住整張地圖的大圓。改成自己畫的外框。
//  3. 外框不能畫在 path 自己的 stroke 上：鄰居後畫、會蓋掉一半（水硬度頁「對焦時看不到框」就是這個）；
//     也不能把選到的 path 搬到最後面去畫（React 搬動 DOM 節點會讓它失去焦點）。所以選取框、對焦框都是最上層另外畫的 path（aria-hidden、不接收滑鼠）。

export default function ElectionMap({
  view,
  sel,
  county,
  loading,
  onSelect,
  ariaLabel,
  lang,
  loadingText = "載入中…",
  kbdHint = "方向鍵在地圖上移動，Enter 選取",
  hoverSelect = true,
  onHover,
}: {
  view: Pick<MapView, "vb" | "units"> | null;
  sel: string | null;
  county: string | null;
  loading: boolean;
  onSelect: (k: string) => void;
  ariaLabel?: string;
  lang?: string;
  loadingText?: string;
  /** 鍵盤操作說明（對焦在地圖上時顯示，也給讀屏當描述） */
  kbdHint?: string;
  /** false＝滑鼠移上去不選取（水硬度全台縣市圖：選取會縮放進縣市，只能點）；onHover 回報滑鼠目前指到的單位 */
  hoverSelect?: boolean;
  onHover?: (k: string | null) => void;
}) {
  const hintId = useId();
  const refs = useRef(new Map<string, SVGPathElement>());
  /** 鍵盤游標停在哪個單位（roving tabindex 的那一個） */
  const [cursor, setCursor] = useState<string | null>(null);
  /** 鍵盤對焦中的單位（只有 :focus-visible 才畫框；滑鼠點的不畫） */
  const [ring, setRing] = useState<string | null>(null);

  if (!view) {
    return (
      <div className="elx-map elx-loading" aria-busy={loading}>
        {loading ? loadingText : ""}
      </div>
    );
  }
  const fs = view.vb[2] * (county ? 0.03 : 0.022);
  const ordered = mapOrder(view.units);
  const nav = ordered.filter((u) => !u.nodata);
  const has = (k: string | null) => k !== null && nav.some((u) => u.k === k);
  // Tab 進來落在哪：上次鍵盤停的 → 目前選取的 → 最北邊的
  const stop = has(cursor) ? cursor : has(sel) ? sel : (nav[0]?.k ?? null);
  const selUnit = sel ? view.units.find((u) => u.k === sel) : undefined;
  const ringUnit = ring ? view.units.find((u) => u.k === ring) : undefined;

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
    <div className="elx-map" lang={lang}>
      <svg viewBox={view.vb.join(" ")} role="group" aria-label={ariaLabel ?? (county ? `${county}各鄉鎮市區地圖` : "全台灣縣市地圖")} aria-describedby={hintId}>
        {ordered.map((u) => (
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
            aria-label={u.tip}
            aria-pressed={u.k === sel}
            aria-disabled={u.nodata || undefined}
            className={[u.nodata ? "elx-nodata" : "", u.k === sel ? "elx-sel" : "", u.flip ? "elx-flip" : "", u.nominal ? "elx-nominal" : ""].filter(Boolean).join(" ")}
            style={{ fill: u.fill }}
            onClick={() => {
              if (u.nodata) return;
              setCursor(u.k);
              onSelect(u.k);
            }}
            onKeyDown={(e) => !u.nodata && keydown(e, u.k)}
            onFocus={(e) => {
              setCursor(u.k);
              setRing(e.currentTarget.matches(":focus-visible") ? u.k : null);
            }}
            onBlur={() => setRing(null)}
            onPointerEnter={(e) => {
              if (e.pointerType !== "mouse" || u.nodata) return;
              onHover?.(u.k);
              if (hoverSelect && u.k !== sel) onSelect(u.k);
            }}
          >
            <title>{u.tip}</title>
          </path>
        ))}
        {view.units
          .filter((u) => u.showLabel)
          .map((u) => (
            <text key={u.k} x={u.a[0]} y={u.a[1]} fontSize={fs} dy=".35em" className={u.weak ? "elx-weak" : undefined}>
              {u.label}
            </text>
          ))}
        {selUnit && <path d={selUnit.d} className="elx-selring" aria-hidden="true" />}
        {ringUnit && (
          <g aria-hidden="true">
            <path d={ringUnit.d} className="elx-ring-halo" />
            <path d={ringUnit.d} className="elx-ring" />
          </g>
        )}
      </svg>
      <p id={hintId} className="elx-kbd">
        {kbdHint}
      </p>
    </div>
  );
}
