"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { APPLIANCES, APPLIANCE_SOURCES, applianceText } from "@/lib/tools/plug-appliances";
import type { Locale } from "@/lib/i18n/config";

// 常見電器一次看（2026-12-02，流量研究 #9）：點電器看「能不能用、要注意什麼」。手機第一屏就是這排按鈕。網址 ?a= 可分享
const MARK = {
  ok: { sym: "✓", zh: "可以", en: "OK", ja: "使える", cls: "text-(--accent)" },
  warn: { sym: "△", zh: "注意", en: "Caution", ja: "注意", cls: "text-(--text)" },
  no: { sym: "✕", zh: "不行", en: "No", ja: "使えない", cls: "text-(--warn)" },
} as const;

export default function PlugAppliances({ locale = "zh-Hant" }: { locale?: Locale }) {
  const en = locale === "en";
  const ja = locale === "ja";
  const p = useSearchParams();
  const [id, setId] = useState(() => APPLIANCES.find((a) => a.id === p.get("a"))?.id ?? APPLIANCES[0].id);
  const cur = APPLIANCES.find((a) => a.id === id) ?? APPLIANCES[0];
  const m = MARK[cur.level];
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
      </div>
      <div role="group" aria-label={ja ? "家電を選ぶ" : en ? "Choose an appliance" : "選電器"} className="flex flex-wrap gap-2">
        {APPLIANCES.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={a.id === id}
            onClick={() => {
              setId(a.id);
              history.replaceState(null, "", `?a=${a.id}`);
            }}
            className={`min-h-11 rounded-sm border px-3 py-2 text-left text-base font-light leading-snug transition-colors ${a.id === id ? "border-(--accent) bg-(--accent-lt) text-(--accent)" : "border-(--border) text-(--text) hover:border-(--accent)"}`}
          >
            <span className={`mr-1 font-mono text-sm ${MARK[a.level].cls}`} aria-hidden>
              {MARK[a.level].sym}
            </span>
            {t(a.name)}
          </button>
        ))}
      </div>
      <div className="space-y-3 border-y border-(--border) py-4" role="status">
        <p className={`text-lg font-light ${m.cls}`}>
          {m.sym} {t(cur.name)}：{ja ? m.ja : en ? m.en : m.zh}
        </p>
        <p className="text-base font-light leading-relaxed text-(--text) text-pretty">{t(cur.answer)}</p>
        <p className="text-base font-light leading-relaxed text-(--muted) text-pretty">
          <span className="font-mono text-[11px] tracking-wide">{ja ? "確認ポイント　" : en ? "Check　" : "出發前看　"}</span>
          {t(cur.check)}
        </p>
      </div>
      <p className="text-xs text-(--muted) font-light leading-relaxed">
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
    </section>
  );
}
