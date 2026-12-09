import type { ReactNode } from "react";
import type { Route } from "next";
import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import Phrase from "@/shared/ui/Phrase";
import BulletList from "@/shared/ui/BulletList";
import { POLICY_PAGES } from "@/shared/registry/site-map";
import { REPO_URL } from "@/shared/site/site";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { POLICY_DESC_EN } from "@/features/policies/lib/policy-en";

// 說明頁共用外框（2026-11-29）：/privacy、/cookies、/terms、/accessibility、/license、/ai、/security。
// 版面：說明 → 最後更新＋GitHub 修改紀錄 →（選用）重點 → 目次 → 一節一節 → 其他說明。
// 內容用資料陣列傳（sections），目次跟各節的錨點從同一份產生，不會對不上。
//
// ⚠️ 這幾頁每一句都要跟程式實際的做法一致（2026-11-29 逐一讀過程式碼才寫的，對照在 .claude/skills/kbs-site/parts/16.md）。
//    新增或改了收集資料、存在瀏覽器、連到外部的功能，要回來改對應的那一頁，並改 updated 日期。

export const textLink = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) transition-colors";

/** 站外連結（新分頁開） */
export function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={textLink}>
      {children}
    </a>
  );
}

/** 站內連結 */
// 英文頁（2026-12-02）：目標有英文版就連英文版，沒有的照舊連中文頁（呼叫端在字面上寫「(in Chinese)」）
export function In({ href, children, locale = "zh-Hant" }: { href: Route; children: ReactNode; locale?: Locale }) {
  return (
    <Link href={localeHref(locale, href)} className={textLink}>
      {children}
    </Link>
  );
}

/** 程式碼、網址、鍵名 */
export function Code({ children }: { children: ReactNode }) {
  // wrap-anywhere：放得下就整個不拆，只有比一整行還長才斷（break-all 會把 localStorage 從中間切開）。
  // 不用 break-words：它不影響 min-content，放在 BulletList 的 flex 項目裡時長網址（static.cloudflareinsights.com）照樣把 320px 的頁面撐寬（2026-11-30）
  return <code className="font-mono text-[13px] px-1 py-px rounded-sm bg-(--surface) wrap-anywhere">{children}</code>;
}

export interface PolicySection {
  /** 錨點（英數字、-） */
  id: string;
  zh: string;
  en: string;
  body: ReactNode;
}

export default function PolicyPage({
  href,
  eyebrow,
  title,
  intro,
  updated,
  summary,
  sections,
  locale = "zh-Hant",
}: {
  locale?: Locale;
  href: Route;
  eyebrow: string;
  title: ReactNode;
  intro: ReactNode;
  /** 最後更新（YYYY-MM-DD，內容真的改了才改） */
  updated: string;
  /** 一句話版的重點（放最上面） */
  summary?: ReactNode[];
  sections: PolicySection[];
}) {
  const others = POLICY_PAGES.filter((p) => p.href !== href);
  // 2026-12-01 雙語版：中文頁面在 src/app/(zh)/（路由群組，網址不變）
  // 英文頁（2026-12-02 其他公開頁英文版）：同一個元件、locale="en" 時介面字換英文，頁面在 src/app/en/
  const en = locale === "en";
  const history = `${REPO_URL}/commits/main/src/app/${en ? "en" : "(zh)"}${href}/page.tsx`;
  return (
    <PageShell locale={locale} eyebrow={eyebrow} title={title}>
      {/* 2026-11-30（美編）：內文原本拉滿約 1,150px，一行 80 個中文字；收到 max-w-2xl（約 670px，一行 40 多字），跟作品頁的文字同寬。
          最下面「其他說明」兩欄連結維持整寬 */}
      <div className="max-w-2xl">
      <p className="text-sm font-light text-(--muted) leading-relaxed">{intro}</p>
      <p className="mt-4 mb-12 text-xs font-mono tracking-wider text-(--muted)">
        {en ? "Last updated" : "最後更新"} <time dateTime={updated}>{updated}</time>
        <span aria-hidden> · </span>
        <a href={history} target="_blank" rel="noopener noreferrer" className="inline-block py-1 -my-1 underline underline-offset-4 decoration-(--border) hover:text-(--accent) hover:decoration-(--accent) transition-colors">
          {en ? "Change history" : "修改紀錄"}
        </a>
      </p>

      {summary && (
        <div className="mb-12 rounded-sm bg-(--surface) px-5 py-5 sm:px-6">
          <p className="mb-3 text-xs tracking-[0.2em] text-(--muted) font-mono">{en ? "In short" : "重點 · In short"}</p>
          <BulletList items={summary} />
        </div>
      )}

      {sections.length >= 4 && (
        <nav aria-label={en ? "Contents" : "目次"} className="mb-14">
          <p className="mb-2 text-xs tracking-[0.2em] text-(--muted) font-mono">{en ? "Contents" : "目次 · Contents"}</p>
          <ol className="grid sm:grid-cols-2 gap-x-8 text-sm font-light">
            {sections.map((s, i) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="group flex items-baseline gap-3 py-1.5 text-(--text) hover:text-(--accent) transition-colors">
                  <span className="w-5 shrink-0 text-right font-mono text-[11px] text-(--muted) group-hover:text-(--accent)">{i + 1}</span>
                  <span>{en ? s.en : s.zh}</span>
                </a>
              </li>
            ))}
          </ol>
        </nav>
      )}

      <div className="space-y-12 text-[15px] sm:text-sm font-light leading-[1.9] sm:leading-relaxed text-(--text)">
        {sections.map((s) => (
          // scroll-mt：頁首固定在上方（PageTopBar），點目次跳過來時標題不要被蓋住
          <section key={s.id} id={s.id} aria-labelledby={`${s.id}-h`} className="scroll-mt-24">
            <SectionHeading as="h2" en={en ? undefined : s.en} className="mb-4">
              {/* <Phrase>：手機上「與外部連／結」這種斷在詞中間的換行（2026-11-30 ui-scan） */}
              <span id={`${s.id}-h`}>
                {en ? s.en : <Phrase>{s.zh}</Phrase>}
              </span>
            </SectionHeading>
            <div className="space-y-4">{s.body}</div>
          </section>
        ))}
      </div>
      </div>

      <nav aria-label={en ? "Other policies" : "其他說明"} className="mt-20 pt-8 border-t border-(--border)">
        <p className="mb-3 text-xs tracking-[0.2em] text-(--muted) font-mono">{en ? "Other policies" : "其他說明 · Policies"}</p>
        <ul className="grid sm:grid-cols-2 gap-x-8">
          {others.map((p) => (
            <li key={p.href}>
              <Link href={localeHref(locale, p.href)} className="group block py-2.5 border-b border-(--border)">
                <span className="text-sm text-(--text) group-hover:text-(--accent) transition-colors">{en ? p.en : p.zh}</span>
                {!en && <span className="ml-2 text-[11px] sm:text-[10px] tracking-wider text-(--muted) font-mono">{p.en}</span>}
                <span className="block mt-0.5 text-xs font-light text-(--muted) leading-relaxed">{en ? POLICY_DESC_EN[p.href] : p.desc}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </PageShell>
  );
}
