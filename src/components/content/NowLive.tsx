import Link from "next/link";
import { connection } from "next/server";
import Phrase from "@/components/ui/Phrase";
import { isStale, loadNowLive } from "@/lib/live/now-live";
import type { Locale } from "@/lib/i18n/config";
import { nf } from "@/lib/format";

// /now、/en/now 的「活的」區塊（2026-12-01 改版）：資料全部從網站已有的來源彙整（lib/live/now-live.ts）。
// 每一塊沒資料就整塊不出現。⚠️ 隱私：雷達只放數字跟航空公司，不放位置；英文版不放中文 commit 標題。
const heading = "text-xs tracking-[0.2em] text-(--accent) font-mono mb-4";
const fmt = (d: string) => d.slice(5).replace("-", "/");

// Date.now() 不能在元件本體呼叫（react-hooks/purity）：放在元件外
const staleNow = (updated: string) => isStale(updated, Date.now());

/** 手寫那段超過 30 天沒更新的淡淡提示（要 Date.now()，所以放在 Suspense 裡） */
export async function NowStale({ updated, locale = "zh-Hant" }: { updated: string; locale?: Locale }) {
  await connection();
  if (!staleNow(updated)) return null;
  return <p className="mt-3 text-xs text-(--muted) font-light">{locale === "en" ? "This may be out of date." : "可能過時了。"}</p>;
}

// Date.now() 不能在元件本體呼叫（purity 規則）：放在元件外
const load = () => loadNowLive(Date.now());

export default async function NowLive({ locale = "zh-Hant" }: { locale?: Locale }) {
  await connection();
  const en = locale === "en";
  const { deploys7, features, radar } = load();
  const showFeatures = !en && features.length > 0;
  const showWork = deploys7 !== null || showFeatures;
  if (!showWork && !radar) return null;
  return (
    <>
      {showWork && (
        <section aria-labelledby="now-building" className="enter-fade mt-14">
          <h2 id="now-building" className={heading}>
            {en ? "Lately on this site" : "最近在做 · Building"}
          </h2>
          {deploys7 !== null && (
            <p className="text-[15px] sm:text-sm font-light leading-relaxed">
              {en ? `${deploys7} deploys in the last 7 days` : `近 7 天部署了 ${deploys7} 次`}
            </p>
          )}
          {showFeatures && (
            <ul className="mt-3 divide-y divide-(--border) border-y border-(--border)">
              {features.map((f) => (
                <li key={f.sha} className="py-3 grid grid-cols-[auto_1fr] items-baseline gap-x-3">
                  <time dateTime={f.date} className="text-[11px] text-(--muted) font-mono">
                    {fmt(f.date)}
                  </time>
                  <span className="text-[15px] sm:text-sm font-light leading-relaxed">
                    <Phrase>{f.text}</Phrase>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-xs font-mono text-(--muted)">
            <Link href="/changelog" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
              {en ? "changelog (in Chinese)" : "更新紀錄"}
            </Link>
          </p>
        </section>
      )}
      {radar && (
        <section aria-labelledby="now-radar" className="enter-fade mt-14">
          <h2 id="now-radar" className={heading}>
            {en ? "Home ADS-B receiver, today" : "自家雷達 · 今天"}
          </h2>
          <p className="text-[15px] sm:text-sm font-light leading-relaxed">
            {en
              ? `${nf.format(radar.unique)} aircraft received, up to ${nf.format(radar.peak)} at once${radar.airline ? `; most seen: ${radar.airline.code}` : ""}.`
              : `收到 ${nf.format(radar.unique)} 架，最多同時 ${nf.format(radar.peak)} 架${radar.airline ? `；最常出現：${radar.airline.name}` : ""}。`}{" "}
            <Link href="/radar" className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
              {en ? "Radar (in Chinese)" : "雷達頁"}
            </Link>
          </p>
        </section>
      )}
    </>
  );
}
