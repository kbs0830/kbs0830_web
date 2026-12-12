"use client";

import { useRef, type ReactNode } from "react";
import { APPLIANCES, APPLIANCE_SOURCES, applianceText } from "@/features/plug-check/lib/plug-appliances";
import type { Locale } from "@/shared/i18n/config";
import { resultOutOfView } from "@/features/plug-check/lib/result-visible";
import { scrollBehavior } from "@/shared/client/motion";

// 常見電器一次看（2026-12-02，流量研究 #9）：點電器看「能不能用、要注意什麼」。手機第一屏就是這排按鈕。網址 ?a= 可分享
const MARK = {
  ok: { sym: "✓", zh: "可以", en: "OK", ja: "使える", cls: "text-(--accent)" },
  warn: { sym: "△", zh: "注意", en: "Caution", ja: "注意", cls: "text-(--text)" },
  no: { sym: "✕", zh: "不行", en: "No", ja: "使えない", cls: "text-(--warn)" },
} as const;

// 電器小圖示（2026-12-03，UX 健檢包 C）：24px 線條 SVG，自己畫，旁邊一定附文字名稱
const ICON: Record<string, string> = {
  hairdryer: "M3 9h12a4 4 0 0 1 0 6H3z M6 15l-1 6h3l1-6",
  curling: "M4 7h14v4H4z M18 9h3 M7 11v8",
  laptop: "M5 6h14v9H5z M2 19h20",
  phone: "M8 3h8v18H8z M11 18h2",
  toothbrush: "M4 18L15 9 M15 9l2-3 3 1-1 3z",
  ricecooker: "M5 10a7 5 0 0 1 14 0v8H5z M9 7h6",
  kettle: "M6 10h10v9H6z M16 12h3a2 2 0 0 1 0 4h-3 M8 10V7h6v3",
  motor: "M4 9h10v8H4z M14 11h4v4h-4z M8 9V6",
  heater: "M5 5h14v14H5z M9 8v8 M12 8v8 M15 8v8",
  medical: "M4 4h16v16H4z M12 8v8 M8 12h8",
};

// 受控元件：選了哪個電器、是不是「目前的結論」都由 PlugCheck 管（同一頁同一時間只有一個結論，A-12）。
// active=false 代表使用者正在看下方自訂判斷，這裡的結論卡換成 customNote，按鈕不亮
export default function PlugAppliances({ locale = "zh-Hant", id, active, onPick, customNote }: { locale?: Locale; id: string; active: boolean; onPick: (id: string) => void; customNote: ReactNode }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const cur = APPLIANCES.find((a) => a.id === id) ?? APPLIANCES[0];
  const m = MARK[cur.level];
  const resultRef = useRef<HTMLDivElement>(null);
  // 手機上按鈕在結果下方：點了之後結果若不在畫面內，捲回來（減少動態時直接跳）；結果區是 role=status，讀屏會念
  const show = (next: string) => {
    onPick(next);
    const el = resultRef.current;
    if (el && resultOutOfView(el.getBoundingClientRect(), innerHeight)) el.scrollIntoView({ block: "start", behavior: scrollBehavior() });
  };
  const t = (x: readonly [string, string, string]) => applianceText(x, locale);

  return (
    <section aria-labelledby="plug-app" className="space-y-4">
      <div className="space-y-1">
        <h2 id="plug-app" className="text-base font-normal text-(--text) tracking-wide">
          {ja ? "日本の家電は台湾で使える？ 家電ごとに確認" : en ? "Can my appliance work in Japan? Pick one" : "台灣電器帶去日本能用嗎？點一個電器看答案"}
        </h2>
        <p className="text-xs text-(--muted) font-light leading-relaxed">
          {ja ? "日本（100V）の家電を台湾（110V・60Hz）へ持っていく場合の目安です。" : en ? "For taking a Taiwanese appliance (110V/60Hz) to Japan (100V; 50Hz in the east, 60Hz in the west)." : "台灣電器（110V／60Hz）帶去日本（100V，東日本 50Hz、西日本 60Hz）的情況。"}
        </p>
      <p data-testid="plug-sources" className="text-xs text-(--muted) font-light leading-relaxed">
        {ja ? "出典：" : en ? "Sources: " : "資料來源："}
        {APPLIANCE_SOURCES.map((s, i) => (
          <span key={s.url}>
            {i > 0 && (ja ? "、" : ", ")}
            <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
              <span lang={s.label.startsWith("台灣") ? "zh-Hant" : "ja"}>{s.label}</span>
            </a>
          </span>
        ))}
      </p>
      </div>
      {/* 直接給答案（預設：吹風機）；下面的圖示格換別的電器 */}
      <div ref={resultRef} className="scroll-mt-24 space-y-3 border-y border-(--border) py-4" role="status" aria-live="polite" aria-atomic="true" aria-label={ja ? "判定結果" : en ? "Result" : "判斷結果"}>
        {active ? (
          <>
        <p className="font-mono text-[11px] tracking-wide text-(--muted)">
          {t(cur.name)} · {ja ? "日本の家電を台湾で" : en ? "Taiwan appliance in Japan" : "台灣電器在日本"}
        </p>
        <p className={`text-xl font-light ${m.cls}`}>
          {m.sym} {t(cur.name)}：{ja ? m.ja : en ? m.en : m.zh}
        </p>
        <p className="text-base font-light leading-relaxed text-(--text) text-pretty">{t(cur.answer)}</p>
        <p className="text-base font-light leading-relaxed text-(--muted) text-pretty">
          <span className="font-mono text-[11px] tracking-wide">{ja ? "確認ポイント　" : en ? "Check　" : "出發前看　"}</span>
          {t(cur.check)}
        </p>
          </>
        ) : (
          <p data-testid="plug-custom-note" className="text-base font-light leading-relaxed text-(--muted) text-pretty">{customNote}</p>
        )}
      </div>
      <div role="group" aria-label={ja ? "家電を選ぶ" : en ? "Choose an appliance" : "選電器"} className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {APPLIANCES.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={active && a.id === id}
            onClick={() => show(a.id)}
            className={`flex min-h-16 flex-col items-center justify-center gap-1 rounded-sm border px-2 py-2 text-center text-sm font-light leading-snug transition-colors ${active && a.id === id ? "border-(--accent) bg-(--accent-lt) text-(--accent)" : "border-(--border) text-(--text) hover:border-(--accent)"}`}
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round">
              <path d={ICON[a.id] ?? "M5 5h14v14H5z"} />
            </svg>
            <span>
              <span className={`mr-1 font-mono text-xs ${MARK[a.level].cls}`} aria-hidden>
                {MARK[a.level].sym}
              </span>
              {t(a.name)}
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
