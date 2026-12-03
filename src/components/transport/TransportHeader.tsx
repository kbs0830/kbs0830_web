import Link from "next/link";
import type { ReactNode } from "react";
import Eyebrow from "@/components/ui/Eyebrow";
import type { Locale } from "@/lib/i18n/config";
import { modeHref, modeLabel, TRANSPORT_MODES, type TransportMode } from "@/components/transport/modes";

// 台灣交通四個工具共用的頁首（2026-12-03，parts/18.md §10.2 #1 #2）：交通切換列＋小標＋短標題＋一句話＋資料時間與出處一行。
// Server Component。PageShell 不傳 title／intro，改由這個元件畫（多了切換列與資料時間）。
// 手機：切換列在最上面一排 4 顆等寬；桌機（lg）：標題在左、切換列在右上。
export default function TransportHeader({
  locale,
  current,
  eyebrow,
  title,
  intro,
  stamp,
}: {
  locale: Locale;
  current: TransportMode;
  eyebrow: string;
  title: ReactNode;
  /** 一句話說明（白話：這頁能幫你做什麼） */
  intro: ReactNode;
  /** 資料時間＋出處（一行；放 <b> 標資料日期） */
  stamp: ReactNode;
}) {
  const label = locale === "en" ? "Taiwan transport tools" : locale === "ja" ? "台湾の交通ツール" : "台灣交通小工具";
  return (
    <header className="mt-6 mb-10 lg:mt-8 lg:mb-12 lg:grid lg:grid-cols-[1fr_auto] lg:items-start lg:gap-x-12">
      <nav aria-label={label} className="lg:col-start-2 lg:row-start-1 lg:mt-1">
        <ul className="grid grid-cols-4 gap-1.5 lg:flex lg:gap-1">
          {TRANSPORT_MODES.map((m) => {
            const on = m.key === current;
            return (
              <li key={m.key}>
                {/* prefetch={false}：切換列一進畫面就在視窗內，預設會把另外三個工具的 JS 全部預先下載（客運資料就 140KB），改成滑過或點了才載 */}
                <Link
                  href={modeHref(m.href, locale)}
                  prefetch={false}
                  aria-current={on ? "page" : undefined}
                  className={`flex min-h-11 items-center justify-center rounded-sm border px-3 text-sm font-light transition-colors lg:min-w-20 ${
                    on ? "border-(--accent) text-(--accent) bg-(--accent-light)" : "border-(--border) text-(--muted) hover:text-(--accent) hover:border-(--accent)"
                  }`}
                >
                  {modeLabel(m, locale)}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className="mt-8 lg:mt-0 lg:col-start-1 lg:row-start-1">
        <Eyebrow className="mb-3">{eyebrow}</Eyebrow>
        <h1 className="font-serif text-3xl font-light text-(--text) sm:text-4xl">{title}</h1>
        <p className="mt-3 max-w-2xl text-sm font-light leading-relaxed text-(--muted)">{intro}</p>
        <p className="mt-3 text-xs font-light leading-relaxed text-(--muted)">{stamp}</p>
      </div>
    </header>
  );
}
