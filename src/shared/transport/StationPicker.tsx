"use client";

import { useEffect, useId, useRef, useState } from "react";
import { fieldLabel } from "@/shared/transport/ChoiceGroup";
import { trackRoute } from "@/shared/client/track";

// 選站（2026-12-03，parts/18.md §10.3）：可以打字找站的下拉（ARIA 1.2 combobox＋listbox）。
//   - 中文、英文、別名（注音略號、站號、舊站名）都能找：比對 PickStation.keys，不分大小寫、子字串
//   - 打字當下就過濾；0 筆時清單裡寫「找不到這站」（即時驗證，不用送出才知道）
//   - ↑↓ 移動、Enter 選、Esc 取消；沒選就離開時還原成原本的站
//   - 每個選項 ≥44px
// 台鐵、客運的站很多：清單最多顯示 50 筆，打字縮小範圍。
export interface PickStation {
  value: number;
  name: string;
  /** 第二行小字（英文名、站號、所屬路線） */
  sub?: string;
  /** 額外可搜尋的字（英文、注音略號、站號…） */
  keys?: readonly string[];
}

const MAX = 50;
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, "").replaceAll("臺", "台");

export function matchStations(list: readonly PickStation[], q: string): PickStation[] {
  const n = norm(q);
  if (!n) return list.slice(0, MAX);
  const hit = (s: PickStation) => [s.name, s.sub ?? "", ...(s.keys ?? [])].some((k) => norm(k).includes(n));
  // 開頭符合的排前面
  const starts = (s: PickStation) => [s.name, ...(s.keys ?? [])].some((k) => norm(k).startsWith(n));
  return list.filter(hit).toSorted((a, b) => Number(starts(b)) - Number(starts(a))).slice(0, MAX);
}

export default function StationPicker({
  id,
  label,
  stations,
  value,
  onChange,
  en,
}: {
  id: string;
  label: string;
  stations: readonly PickStation[];
  value: number;
  onChange: (v: number) => void;
  en: boolean;
}) {
  const cur = stations.find((s) => s.value === value);
  const [text, setText] = useState<string | null>(null); // null＝沒在打字，顯示目前的站名
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const items = matchStations(stations, text ?? "");

  const pick = (s: PickStation) => {
    onChange(s.value);
    setText(null);
    setOpen(false);
  };
  const close = () => {
    setText(null);
    setOpen(false);
  };

  return (
    <div className="relative min-w-0">
      <label htmlFor={id} className={fieldLabel}>
        {label}
      </label>
      <input
        ref={input}
        id={id}
        data-track={`station-${id}`}
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && items[active] ? `${listId}-${items[active].value}` : undefined}
        autoComplete="off"
        enterKeyHint="done"
        value={text ?? cur?.name ?? ""}
        onFocus={(e) => {
          e.currentTarget.select();
          setOpen(true);
          setActive(Math.max(0, items.findIndex((s) => s.value === value)));
          // 手機鍵盤彈出時把輸入框捲到看得到的位置（parts/18.md 驗收 7）
          const el = e.currentTarget;
          setTimeout(() => el.scrollIntoView({ block: "nearest" }), 300);
        }}
        onBlur={() => setTimeout(close, 150)}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
          setActive(0);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            setOpen(true);
            const d = e.key === "ArrowDown" ? 1 : -1;
            setActive((a) => (items.length ? (a + d + items.length) % items.length : 0));
          } else if (e.key === "Enter") {
            if (open && items[active]) {
              e.preventDefault();
              pick(items[active]);
            }
          } else if (e.key === "Escape") {
            close();
          }
        }}
        className="min-h-11 w-full rounded-sm border border-(--border) bg-transparent px-3 text-base font-light text-(--text) focus:border-(--accent) focus:outline-hidden"
      />
      <div
        id={listId}
        role="listbox"
        aria-label={label}
        hidden={!open}
        className="absolute inset-x-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-sm border border-(--border) bg-(--bg) py-1 shadow-sm"
      >
        {items.length === 0 ? (
          <p className="px-3 py-3 text-sm font-light text-(--warn)">
            {en ? "No station matches. Try English or Chinese names." : "找不到這站，試試中文或英文站名。"}
          </p>
        ) : (
          items.map((s, i) => (
            <div
              key={s.value}
              id={`${listId}-${s.value}`}
              role="option"
              tabIndex={-1}
              data-track="station-pick"
              aria-selected={s.value === value}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(s)}
              className={`flex min-h-11 cursor-pointer flex-col justify-center px-3 py-1.5 ${i === active ? "bg-(--accent-light)" : ""}`}
            >
              <span className={`text-sm font-light ${s.value === value ? "text-(--accent)" : "text-(--text)"}`}>{s.name}</span>
              {s.sub && <span className="text-xs font-light text-(--muted)">{s.sub}</span>}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/** 起訖站＋中間對調鈕（常見鐵路 App 的樣子：⇅ 圖示旁邊有文字） */
export function StationPair({
  ids,
  labels,
  stations,
  from,
  to,
  onChange,
  en,
}: {
  ids: [string, string];
  labels: [string, string];
  stations: readonly PickStation[];
  from: number;
  to: number;
  onChange: (from: number, to: number) => void;
  en: boolean;
}) {
  // 熱門起訖（使用數據，2026-12-04）：使用者改過起訖站、停下來 1.5 秒之後才回報一次「起站→訖站」，選到一半的組合不算。
  // 站名來自選單（不是打字的內容）；第一次載入的預設組合不算（沒人動過）。只在 client 跑、不 import 追蹤程式
  const touched = useRef(false);
  const lastSent = useRef("");
  useEffect(() => {
    const key = `${from}>${to}`;
    if (!touched.current || lastSent.current === key) return; // stations 參考一變 effect 會重跑，同一組合只送一次
    const name = (v: number) => stations.find((s) => s.value === v)?.name ?? "";
    const t = setTimeout(() => {
      lastSent.current = key;
      trackRoute(name(from), name(to));
    }, 1500);
    return () => clearTimeout(t);
  }, [from, to, stations]);
  const change = (f: number, t: number) => {
    touched.current = true;
    onChange(f, t);
  };
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2">
      <StationPicker id={ids[0]} label={labels[0]} stations={stations} value={from} onChange={(v) => change(v, to)} en={en} />
      <button
        type="button"
        data-track="station-swap"
        onClick={() => change(to, from)}
        aria-label={en ? "Swap stations" : "對調起訖站"}
        className="flex min-h-11 min-w-11 flex-col items-center justify-center rounded-sm border border-(--border) px-1 text-(--muted) transition-colors hover:border-(--accent) hover:text-(--accent)"
      >
        <span aria-hidden className="text-base leading-none">⇄</span>
        <span aria-hidden className="mt-0.5 text-[10px] leading-none">{en ? "Swap" : "對調"}</span>
      </button>
      <StationPicker id={ids[1]} label={labels[1]} stations={stations} value={to} onChange={(v) => change(from, v)} en={en} />
    </div>
  );
}
