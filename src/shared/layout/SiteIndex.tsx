"use client";

import { useState } from "react";
import type { Route } from "next";
import Link from "next/link";
import { CONTACT_LINKS, SITE_GROUPS } from "@/shared/registry/site-map";
import { TOOL_GROUPS } from "@/shared/registry/tool-registry";
import { listedTools } from "@/shared/registry/tool-list";
import { localeHref, type Locale } from "@/shared/i18n/config";
import { jaToolPath, TOOL_JA, TOOL_JA_GROUPS } from "@/shared/registry/tool-ja";
import { ui } from "@/shared/i18n/ui";
import { useMediaQuery } from "@/shared/client/hooks";

// 全站頁面目錄（右上角選單用）：每組「小標＋連結」，點擊高度約 40px。
// 2026-11-24 使用者：「手機版多利用右上角選單做收納，重點顯示，剩下收起來」——
// 手機上頁尾不再列頁面，全部收進右上角選單（首頁 NavBar 的抽屜、子頁面的 PageMenu 共用這一份）。
// 2026-11-29 使用者：「電腦版右上角做一個像手機版的列表，而且我的功能很多都很難找」——
// 桌機也有這個選單（面板靠右下拉、三欄），小工具不再只有一個入口：依分組全部列出。
// 2026-12-03 包 B：分組換成跟 /tools、工具頁尾同一套 TOOL_GROUPS（6 組），三個總覽入口拆開、成員直接列（以前 4 類 19 項、要再點一層）。
// 手機上小工具太長，收成一行 <details>（重點顯示、其他收起來）；桌機直接攤開。兩份各用 sm:hidden／hidden sm:block
const label = "mb-0.5 text-[11px] sm:text-[10px] tracking-[0.25em] uppercase text-(--muted) font-mono"; // 手機 11px、桌機 10px（2026-11-30）
const link = "inline-block py-2 sm:py-1.5 text-[15px] sm:text-sm font-light text-(--text) hover:text-(--accent) transition-colors";

// 站長登入入口（/login 再分「訪客參觀」跟「站長登入」）：最後一列、不預先載入（訪客幾乎不會點）
function LoginRow({ onNavigate, locale }: { onNavigate?: () => void; locale: Locale }) {
  return (
    <div className="sm:pt-5 sm:border-t sm:border-(--border) sm:flex sm:items-baseline sm:gap-6">
      <p className={label}>{locale === "en" ? "Owner" : locale === "ja" ? "管理者" : "站長 · Owner"}</p>
      <ul className="flex flex-wrap gap-x-5">
        <li>
          <Link href="/login" prefetch={false} onClick={onNavigate} className={link}>
            {ui(locale).login}
          </Link>
        </li>
      </ul>
    </div>
  );
}

// 英文頁（2026-12-01 雙語版）：頁名、組名換英文；目前大部分頁面只有中文版，最上面一行說一次，不在每個連結後面標（太吵）。
// 有英文版的頁面（localeHref）連英文版。
// 英文頁：有英文版的工具連英文版（localeHref），沒有的照舊連中文頁
// 清單合併（2026-12-10）：選單跟 /tools 一樣只列主卡（TOOL_CHILD_PAGES 的子頁收在主卡底下）；英文版主卡沒有英文頁的子頁各自列（isTopLevelTool）。
// 季節工具（tool-details.ts 的 season）選單不收：選單是靜態的，不知道今天幾月
// 2026-12-13：清單與「（N）」改讀 shared/registry/tool-list.ts（/tools 同一個出處）。英文選單跟 /en/tools 一樣只列有英文頁的工具
// （以前連只有中文頁的也列，標題寫 48、/en/tools 寫 35）；中文工具從英文 /en/tools 最下面的「Chinese tool list」過去
const topTools = (en: boolean) => listedTools(en ? "en" : "zh-Hant");

function ToolGroups({ onNavigate, en }: { onNavigate?: () => void; en: boolean }) {
  return (
    <div className="space-y-2 sm:space-y-1">
      {TOOL_GROUPS.map((g) => (
        <div key={g.id} className="sm:grid sm:grid-cols-[8.5rem_1fr] sm:items-baseline">
          <p className="text-[11px] text-(--muted) font-mono pt-1 sm:pt-0">{en ? g.en : g.zh}</p>
          <ul className="flex flex-wrap gap-x-5 sm:gap-x-4">
            {topTools(en).filter((t) => t.group === g.id).map((t) => (
              <li key={t.href}>
                <Link href={(en ? (localeHref("en", t.href) as string) : (t.href as string)) as Route} onClick={onNavigate} className={link}>
                  {en ? t.en : t.zh}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

// 日文頁（2026-12-02）：日本語のページだけを並べ、ない頁は英語版（なければ中国語版）へ。言語は必ず表示する
function JaIndex({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="space-y-4 sm:space-y-6">
      <p className="text-xs font-light text-(--muted)">日本語のページは旅行ツールと自己紹介です。ほかのページは英語版・中国語版でご覧いただけます。</p>
      <div className="space-y-4 sm:space-y-0 sm:grid sm:grid-cols-3 sm:gap-x-8">
        <div>
          <p className={label}>サイト</p>
          <ul className="flex flex-wrap gap-x-5 sm:flex-col">
            {([
              ["/ja", "ホーム"],
              ["/ja#portfolio", "製作物"],
              ["/ja#about", "自己紹介"],
              ["/ja#contact", "連絡先"],
              ["/ja/tools", "旅行ツール一覧"],
            ] as const).map(([href, text]) => (
              <li key={href}>
                <Link href={href as Route} onClick={onNavigate} className={link}>
                  {text}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        {TOOL_JA_GROUPS.map((g) => (
          <div key={g.id}>
            <p className={label}>{g.label}</p>
            <ul className="flex flex-wrap gap-x-5 sm:flex-col">
              {TOOL_JA.filter((t) => t.group === g.id).map((t) => (
                <li key={t.href}>
                  <Link href={jaToolPath(t.href)} onClick={onNavigate} className={link}>
                    {t.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="sm:pt-5 sm:border-t sm:border-(--border) sm:flex sm:items-baseline sm:gap-6">
        <p className={label}>他の言語</p>
        <ul className="flex flex-wrap gap-x-5">
          <li>
            <Link href="/en" onClick={onNavigate} lang="en" className={link}>
              English
            </Link>
          </li>
          <li>
            <Link href="/" onClick={onNavigate} lang="zh-Hant" className={link}>
              中文（繁體）
            </Link>
          </li>
        </ul>
      </div>
      <div className="sm:pt-5 sm:border-t sm:border-(--border) sm:flex sm:items-baseline sm:gap-6">
        <p className={label}>連絡先</p>
        <ul className="flex flex-wrap gap-x-5">
          {CONTACT_LINKS.filter((c) => !c.href.startsWith("/")).map((c) => (
            <li key={c.label}>
              <a href={c.href} {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={link}>
                {c.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
      {/* 站長登入（2026-12-07 首頁改版第二批 #2）：原本在首頁頂端列（2026-11-26 G5）；手機頂端列加了語言切換後太擠、訪客也用不到，移進這份選單。頁尾的「後台」小字也還在 */}
      <LoginRow onNavigate={onNavigate} locale="ja" />
    </div>
  );
}

export default function SiteIndex({ onNavigate, locale = "zh-Hant" }: { onNavigate?: () => void; locale?: Locale }) {
  const en = locale === "en";
  // 伺服器與水合時是 null（當成手機：<details> 關著）
  const isDesktop = useMediaQuery("(width >= 640px)");
  // 手機上自己展開過就記住：視窗拉寬（桌機強制 open）再縮回手機時維持原狀（改前手機、桌機是兩份，各自保留）
  const [toolsOpen, setToolsOpen] = useState(false);
  if (locale === "ja") return <JaIndex onNavigate={onNavigate} />;
  return (
    <div className="space-y-4 sm:space-y-6">
      {en && <p className="text-xs font-light text-(--muted)">Most pages are in Chinese for now; this site&apos;s English version is growing.</p>}
      <div className="space-y-4 sm:space-y-0 sm:grid sm:grid-cols-3 sm:gap-x-8">
        {SITE_GROUPS.map((g) => (
          <div key={g.label}>
            <p className={label}>{en ? g.labelEn : g.label}</p>
            <ul className="flex flex-wrap gap-x-5 sm:flex-col">
              {g.pages.map((p) => (
                <li key={p.href}>
                  <Link href={localeHref(locale, p.href)} onClick={onNavigate} className={link}>
                    {en ? p.en : p.zh}
                    {!en && <span className="hidden sm:inline ml-2 text-[10px] tracking-wider text-(--muted) font-mono">{p.en}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      {/* 小工具：手機收一層、桌機攤開。清單只輸出一份（2026-12-08，UI/UX 審查 U6：原本手機 <details>、桌機 <div> 各一份，36 個連結在 HTML 裡兩份）：
          同一個 <details>，桌機（水合後才知道寬度）強制 open、藏 summary，桌機的標題列另外放。選單是關著載入的，水合前沒人看得到裡面 */}
      <div className="sm:pt-5 sm:border-t sm:border-(--border)">
        <p className={`hidden sm:block ${label} mb-2`}>
          {en ? "Tools" : "小工具 · Tools"}（{topTools(en).length}）
          <Link href={en ? "/en/tools" : "/tools"} onClick={onNavigate} className="ml-3 normal-case tracking-normal hover:text-(--accent) transition-colors">
            {en ? "All tools →" : "全部說明 →"}
          </Link>
        </p>
        <details
          className="group/tools"
          open={isDesktop || toolsOpen ? true : undefined}
          onToggle={(e) => {
            if (!isDesktop) setToolsOpen(e.currentTarget.open);
          }}
        >
          <summary className={`sm:hidden ${label} py-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
            {en ? "Tools" : "小工具 · Tools"}（{topTools(en).length}）<span className="group-open/tools:hidden"> ▸</span>
            <span className="hidden group-open/tools:inline"> ▾</span>
          </summary>
          <ToolGroups onNavigate={onNavigate} en={en} />
        </details>
      </div>
      {/* 手機的小工具總覽入口（2026-11-29：/tools 從「本站」欄拿掉後）：放在收合區外面，不用先展開就看得到 */}
      <Link href={en ? "/en/tools" : "/tools"} onClick={onNavigate} className={`sm:hidden ${link}`}>
        {en ? "All tools →" : "小工具總覽 →"}
      </Link>

      <div className="sm:pt-5 sm:border-t sm:border-(--border) sm:flex sm:items-baseline sm:gap-6">
        <p className={label}>{en ? "Find me" : "找我 · Find me"}</p>
        <ul className="flex flex-wrap gap-x-5">
          {CONTACT_LINKS.filter((c) => !c.href.startsWith("/")).map((c) => (
            <li key={c.label}>
              <a href={c.href} {...(c.external ? { target: "_blank", rel: "noopener noreferrer" } : {})} className={link}>
                {c.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
      {/* 站長登入（2026-12-07 首頁改版第二批 #2）：原本在首頁頂端列（2026-11-26 G5）；手機頂端列加了語言切換後太擠、訪客也用不到，移進這份選單。頁尾的「後台」小字也還在 */}
      <LoginRow onNavigate={onNavigate} locale={locale} />
    </div>
  );
}
