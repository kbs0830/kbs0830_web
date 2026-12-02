"use client";

import type { KeyboardEvent } from "react";
import type { MapView } from "@/lib/election/view";

// 水質硬度地圖（components/water/）也用這張圖：只要 vb 與 units，所以 view 收 Pick<MapView, "vb" | "units">；ariaLabel／lang／loadingText 是它用的選項。

// SVG 地圖。每個單位是一個 path（role=button，鍵盤 Enter／空白鍵選取），被選到的畫在最上層。
// 兩個踩過的坑（e2e/election-map.spec.ts 有回歸測試）：
//  1. 多邊形的「洞」要一起存＋fill-rule: evenodd，不然被選中疊到最上層的新北市會把裡面的台北市整個蓋住。
//  2. 不能用瀏覽器預設的對焦外框（outline: auto）：它在 SVG 上會被畫成蓋住整張地圖的大圓。改成 :focus-visible 的自訂描邊（globals.css 的 .elx path）。

export default function ElectionMap({
  view,
  sel,
  county,
  loading,
  onSelect,
  ariaLabel,
  lang,
  loadingText = "載入中…",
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
  /** false＝滑鼠移上去不選取（水硬度全台縣市圖：選取會縮放進縣市，只能點）；onHover 回報滑鼠目前指到的單位 */
  hoverSelect?: boolean;
  onHover?: (k: string | null) => void;
}) {
  if (!view) {
    return (
      <div className="elx-map elx-loading" aria-busy={loading}>
        {loading ? loadingText : ""}
      </div>
    );
  }
  const fs = view.vb[2] * (county ? 0.03 : 0.022);
  // 被選到的畫在最後（SVG 沒有 z-index，後畫的在上面）
  const ordered = [...view.units.filter((u) => u.k !== sel), ...view.units.filter((u) => u.k === sel)];

  const keydown = (e: KeyboardEvent<SVGPathElement>, k: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(k);
    }
  };

  return (
    <div className="elx-map" lang={lang}>
      <svg viewBox={view.vb.join(" ")} role="group" aria-label={ariaLabel ?? (county ? `${county}各鄉鎮市區地圖` : "全台灣縣市地圖")}>
        {ordered.map((u) => (
          <path
            key={u.k}
            d={u.d}
            role="button"
            tabIndex={u.nodata ? -1 : 0}
            aria-label={u.tip}
            aria-pressed={u.k === sel}
            aria-disabled={u.nodata || undefined}
            className={[u.nodata ? "elx-nodata" : "", u.k === sel ? "elx-sel" : "", u.flip ? "elx-flip" : "", u.nominal ? "elx-nominal" : ""].filter(Boolean).join(" ")}
            style={{ fill: u.fill }}
            onClick={() => !u.nodata && onSelect(u.k)}
            onKeyDown={(e) => !u.nodata && keydown(e, u.k)}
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
      </svg>
    </div>
  );
}
