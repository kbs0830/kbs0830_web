"use client";

import { useState } from "react";
import { useLocalStorage } from "@/shared/client/hooks";

// 「我這區星期幾收？」：點過哪一區就記在這台裝置（localStorage），重訪首屏直接顯示「你的區」＋該區官方收集日連結。
// 站上沒有町名級資料，所以只記區、只給官方連結，不編收集日。連結照舊是一般外部連結（沒開 JS 也能用）。
interface Ward {
  zh: string;
  ja: string;
  url: string;
}

const KEY = "fg-ward";
const linkCls =
  "underline underline-offset-4 decoration-(--border) hover:text-(--accent) hover:decoration-(--accent)";

export default function WardPicker({ wards }: { wards: readonly Ward[] }) {
  const [saved, setSaved] = useLocalStorage(KEY);
  const mine = wards.find((w) => w.ja === saved);
  const [changing, setChanging] = useState(false);
  const showList = !mine || changing;
  return (
    <div data-testid="fg-wards">
      {mine && (
        <div
          className="mb-4 rounded-sm border border-(--border) bg-(--surface) p-4"
          data-testid="fg-my-ward"
        >
          <p className="text-xs font-light text-(--muted)">你的區</p>
          <p className="mt-0.5 text-lg font-normal text-(--text)">
            {mine.zh}
            <span className="ml-2 font-mono text-[11px] tracking-wide text-(--muted)">
              {mine.ja}
            </span>
          </p>
          <a
            href={mine.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex min-h-11 items-center text-sm text-(--accent) underline underline-offset-4"
          >
            查{mine.zh}的官方收集日（找你的町名那一行）
          </a>
          <p className="text-xs font-light leading-relaxed text-(--muted) text-pretty">
            收集日以官方查詢為準，這頁不編。
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-4">
            <button
              type="button"
              data-testid="fg-change-ward"
              aria-expanded={changing}
              onClick={() => setChanging((v) => !v)}
              className="inline-flex min-h-11 items-center rounded-sm border border-(--border) px-3 text-sm text-(--text) hover:border-(--accent) hover:text-(--accent)"
            >
              {changing ? "收起" : "換一區"}
            </button>
            <button
              type="button"
              onClick={() => {
                setSaved("");
                setChanging(false);
              }}
              className={`inline-flex min-h-11 items-center text-xs text-(--muted) ${linkCls}`}
            >
              清除記憶
            </button>
          </div>
        </div>
      )}
      {showList && (
        <>
          <h3 className="text-sm font-normal text-(--text)">
            我這區星期幾收？
          </h3>
          <p className="mt-1 text-xs font-light leading-relaxed text-(--muted) text-pretty">
            收集日依區、町名而定，這頁不編；點你住的區，在官方表格找你的町名那一行（點過的區會記在這台裝置）。
          </p>
          <ul className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {wards.map((w) => (
              <li key={w.ja}>
                <a
                  href={w.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setSaved(w.ja);
                    setChanging(false);
                  }}
                  aria-current={mine?.ja === w.ja ? "true" : undefined}
                  className={`flex min-h-11 items-center justify-center rounded-sm border px-2 text-sm hover:border-(--accent) hover:text-(--accent) ${mine?.ja === w.ja ? "border-(--accent) text-(--accent)" : "border-(--border) bg-(--surface) text-(--text)"}`}
                >
                  {w.zh}
                </a>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
