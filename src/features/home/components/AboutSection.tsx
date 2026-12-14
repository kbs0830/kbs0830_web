// Server Component：整個 section 在 server 產生 HTML，不進 client bundle。
// 需要瀏覽器的只有 <Reveal>/<RevealHeading>（捲動淡入）、<SpotifyNowPlaying>、<Tabs>（只管顯示哪一頁），
// 技能 accordion 用原生 <details>、時間軸展開用 CSS :hover/:focus，都不需要 JS。
// 2026-11-05：歷程／技能／活動／足跡原本一路往下排、整區很長，改成分頁（Tabs），面板內容照樣在 server 產生。
import ContribHeatmap from "@/features/home/components/ContribHeatmap";
import { getContributions } from "@/features/home/lib/github-contrib";
import ScrollEnd from "@/shared/ui/ScrollEnd";
import Image from "next/image";
import Reveal from "@/shared/ui/Reveal";
import RevealHeading from "@/shared/ui/RevealHeading";
import SpotifyNowPlaying from "@/features/now/components/SpotifyNowPlaying";
import { RadarBadge } from "@/features/radar/components/RadarStatus";
import Eyebrow from "@/shared/ui/Eyebrow";
import SectionNo from "@/features/home/components/SectionNo";
import Link from "next/link";
import { Fragment } from "react";
import Tabs from "@/shared/ui/Tabs";
import RomanPixel from "@/features/about/components/RomanPixel";
import Phrase from "@/shared/ui/Phrase";
import TimelineCard from "@/shared/ui/TimelineCard";
import DotList from "@/shared/ui/DotList";
import { flightStats } from "@/features/travel/lib/flights";
import { hotelStats } from "@/features/travel/lib/hotels";
import { coreSkillNames, planningCountries, skillTierOf, skills, statusHiddenOnMobile, statusLines, statusLinesEn, timeline, visitedCountries } from "@/features/about/lib/about";
import { projectCountForTag, tagForSkill } from "@/features/projects/lib/projects";
import { GITHUB_URL, RADAR_LIVE_URL } from "@/shared/site/site";
import { HOME_WIDTH } from "@/shared/layout/home-width";
import { localeHref, type Locale } from "@/shared/i18n/config";

// 英文首頁（/en，2026-12-01 雙語版）也用這個區塊：en=true 時只放英文（中文版是「中文大字＋英文小字」），
// 資料的英文欄位在 features/about/lib/about.ts（nameEn、citiesEn、statusLinesEn、時間軸的 en／detailEn）。

// 技能 chip、到訪城市共用的小膠囊樣式
const pill = "px-3 py-1 text-xs font-light text-(--muted) border border-(--border) rounded-sm bg-(--surface) tracking-wide";
const pillHover = "hover:border-(--accent) hover:text-(--accent) transition-colors cursor-default";
// 技能 chip（2026-12-13 A6）：可點的（有作品用到）是靛藍字＋靛藍細框＋底線，hover 反白；不可點的只是淡色字、沒有框也沒有底線，一眼分得出來（原本只差虛線底線）
const chipLink = "px-3 py-1 text-xs font-normal text-(--accent) border border-(--accent) rounded-sm bg-(--accent-light) tracking-wide underline decoration-(--accent) underline-offset-4 hover:bg-(--accent) hover:text-(--bg) hover:decoration-transparent transition-colors";
const chipPlain = "px-1 py-1 text-xs font-light text-(--muted) tracking-wide cursor-default";
const label = "text-xs tracking-[0.2em] uppercase font-mono";

function ProficiencyDots({ level }: { level: number }) {
  return (
    <span className="inline-flex gap-[2px] ml-1.5 align-middle" aria-hidden>
      {[1, 2, 3, 4, 5].map((n) => (
        <span key={n} className={`w-[3px] h-[3px] rounded-full ${n <= level ? "bg-(--accent)" : "bg-(--border)"}`} />
      ))}
    </span>
  );
}

type SkillItem = (typeof skills)[0]["items"][0] & { nameEn?: string };

function SkillChip({ item, className = "inline-flex", en, dots = true }: { item: SkillItem; className?: string; en: boolean; dots?: boolean }) {
  const tag = tagForSkill(item.name);
  const name = en ? (item.nameEn ?? item.name) : item.name;
  const level = dots && <ProficiencyDots level={item.level} />;
  // 有作品用到的技能：點了到作品頁並篩出那些作品（2026-12-07 作品搬到 /projects；ProjectFilter 讀 ?tag=）。用一般 <a>：換頁後 URL 參數一定已經在
  return tag ? (
    <a
      href={`${en ? "/en" : ""}/projects?tag=${encodeURIComponent(tag)}`}
      data-filter-tag={tag}
      title={en ? `Projects using ${tag} (${projectCountForTag(tag)})` : `看用到 ${tag} 的作品（${projectCountForTag(tag)} 個）`}
      className={`${className} items-center ${chipLink}`}
    >
      {name}
      {level}
    </a>
  ) : (
    <span className={`${className} items-center ${chipPlain}`}>
      {name}
      {level}
    </span>
  );
}

// 原生 <details>：開合、鍵盤操作、aria-expanded 都由瀏覽器處理；動畫見 globals.css details.disclosure
// 手機：熟練度用文字分組（2026-12-02 改版，TODO P7），一層一列——左邊「熟練／會用／学習中」小字、右邊那層的技能（不畫小點）
function TierRows({ items, en }: { items: SkillItem[]; en: boolean }) {
  const rows = Map.groupBy(items, (i) => skillTierOf(i.level));
  return (
    // 標籤欄固定寬（不用 auto）：上面露出來的那層跟「還有 N 個」裡的是兩個 <dl>，auto 會讓兩邊技能的起點對不齊（英文 Proficient／Familiar 長度不同）
    <dl className={`grid ${en ? "grid-cols-[4rem_1fr]" : "grid-cols-[2.5rem_1fr]"} gap-x-3 gap-y-2.5 items-baseline`}>
      {[...rows].map(([tier, list]) => (
        <Fragment key={tier.zh}>
          <dt className="text-xs font-light text-(--muted) tracking-wide">{en ? tier.en : tier.zh}</dt>
          <dd className="flex flex-wrap gap-2">
            {list.map((item) => (
              <SkillChip key={item.name} item={item} en={en} dots={false} />
            ))}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

function SkillGroup({ group, defaultOpen, en }: { group: (typeof skills)[0]; defaultOpen: boolean; en: boolean }) {
  const sorted = group.items.toSorted((a, b) => b.level - a.level);
  return (
    <details open={defaultOpen} className="disclosure group pt-3 first:pt-0">
      <summary className="w-full grid sm:grid-cols-[180px_1fr] gap-3 sm:gap-6 items-center cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <span className="flex items-center gap-2">
          <span className="inline-block text-(--accent) text-xs transition-[rotate] duration-200 group-open:rotate-90">▸</span>
          <span>
            {/* 2026-12-07 C2：中文頁只放中文分類名（原本英文大寫在上、中文在下） */}
            <span className={en ? `block ${label} text-(--accent)` : "block text-sm font-light tracking-[0.1em] text-(--accent)"}>{en ? group.categoryEn : group.category}</span>
          </span>
        </span>
        <span className="text-xs font-light text-(--muted) hidden sm:block group-open:invisible">
          {en ? `${group.items.length} skills (click to expand)` : `${group.items.length} 項技能，點擊展開`}
        </span>
      </summary>
      {/* 熟練度高的排前面（同分照原本順序）。桌機（640px 以上）全部攤開＋小點，跟以前一樣 */}
      <div className="hidden sm:flex flex-wrap gap-2 pt-4 sm:pl-[204px]">
        {sorted.map((item) => (
          <SkillChip key={item.name} item={item} en={en} />
        ))}
      </div>
      {/* 手機：熟練度用文字分組、一層一列（2026-12-02）。2026-12-13 A6：拿掉第二層「還有 N 個」，分類展開就是全部（核心技能已經不在這裡，每類最多 8 項） */}
      <div className="sm:hidden pt-4">
        <TierRows items={sorted} en={en} />
      </div>
    </details>
  );
}

// 直式時間軸的標題：有「 · 」的（「自動跟隨機器人 · 全國專題競賽…」「Graduated · Enrolled at…」）手機用 <DotList>，
// 換行時「·」不會掛在行尾（2026-12-02 總機桌機 Chrome 全站檢查：320px 首頁、/en 都有）。
// 640px 以上照舊一段字（平板直式時間軸的版面不動）
function TimelineTitle({ text, zh }: { text: string; zh: boolean }) {
  const show = (t: string) => (zh ? <Phrase>{t}</Phrase> : t);
  const parts = text.split(" · ");
  if (parts.length < 2) return show(text);
  return (
    <>
      <DotList className="sm:hidden" items={parts.map((t) => <Fragment key={t}>{show(t)}</Fragment>)} />
      <span className="hidden sm:inline">{show(text)}</span>
    </>
  );
}

// 最新一項（最後一個）手機上預設展開（2026-12-13 A3）；其餘滑鼠移上去、或鍵盤/觸控 focus 時展開補充說明——純 CSS（group-hover / group-focus），不需要 state
function TimelineItem({ item, index, en, defaultOpen = false }: { item: (typeof timeline)[0]; index: number; en: boolean; defaultOpen?: boolean }) {
  return (
    <Reveal from="left" duration={0.5} delay={index * 0.08} margin={60} className="group/tl flex items-start gap-6">
      <p className="text-xs text-(--accent) tracking-[0.15em] w-[60px] shrink-0 pt-0.5 text-right font-mono">{item.year}</p>
      <TimelineCard defaultOpen={defaultOpen} className="relative flex-1 pl-8 pr-8 sm:pr-0 py-3.5 -my-3.5 cursor-pointer group/item text-left">
        {/* 手機看不出可以點開（TODO P8，2026-11-28）：右邊一個淡淡的「＋」，點開（focus）時轉 45° 變成「×」，跟技能分類 ▸ 轉向同一套語言。
            桌機是滑鼠移上去就展開，不需要提示 */}
        <span
          aria-hidden
          className="sm:hidden absolute right-0 top-3.5 grid place-items-center size-6 -mt-1 text-base font-light leading-none text-(--muted) transition-[rotate,color] duration-300 ease-(--ease-ma) group-data-open/item:rotate-45 group-data-open/item:text-(--accent)"
        >
          +
        </span>
        {/* 外層 Reveal 加上 data-shown 時，圓點跟著放大出現 */}
        <div
          className="absolute left-[-4px] top-[19px] w-2 h-2 rounded-full border border-(--accent) bg-(--bg) scale-0 transition-[scale] duration-300 group-data-shown/tl:scale-100"
          style={{ transitionDelay: `${index * 0.08 + 0.15}s` }}
        />
        {/* <Phrase>：手機上「智慧商／務系」「活動報名／系統」這種斷在詞中間的換行（2026-11-30 A21s 截圖） */}
        <p className="text-sm 3xl:text-[0.9375rem] font-light text-(--text) leading-snug transition-colors group-hover/item:text-(--accent) group-data-open/item:text-(--accent)">
          <TimelineTitle text={en ? item.en : item.zh} zh={!en} />
        </p>
        {/* 2026-12-07 C2：中文首頁只放中文（標題、補充說明都是），英文只在 /en。原本每項下面還有英文標題＋英文補充，2024 那兩項看起來像重複 */}
        <div className="grid grid-rows-[0fr] opacity-0 transition-[grid-template-rows,opacity] duration-300 ease-(--ease-ma) group-hover/item:grid-rows-[1fr] group-hover/item:opacity-100 group-data-open/item:grid-rows-[1fr] group-data-open/item:opacity-100">
          <div className="overflow-hidden">
            <div className="pt-2 mt-2 border-t border-(--border) space-y-0.5">
              <p className="text-xs 3xl:text-[0.8125rem] font-light text-(--muted)">{en ? item.detailEn : item.detailZh}</p>
            </div>
          </div>
        </div>
      </TimelineCard>
    </Reveal>
  );
}

const skillCount = skills.reduce((n, g) => n + g.items.length, 0);

function TimelinePanel({ en }: { en: boolean }) {
  return (
    <>
      <div className="relative lg:hidden">
        <div className="absolute left-[72px] top-2 bottom-2 w-[1px] bg-(--border)" />
        <div className="space-y-6">
          {timeline.map((item, i) => (
            // 同一年可以有兩件事（2024：全國佳作、高工畢業），key 不能只用年份
            <TimelineItem key={`${item.year}-${item.zh}`} item={item} index={i} en={en} defaultOpen={i === timeline.length - 1} />
          ))}
        </div>
      </div>
      <TimelineRow en={en} />
    </>
  );
}

// 桌機（1024px 以上）的橫向時間軸（2026-11-29 美編，使用者「三個都做」）：
// 直式只用到左邊約 700px，右半邊跟下面空一大片；2021→2026 本來就是一條往前走的線，橫著排剛好用滿寬度。
// 一排 6 個節點，年份用明朝體大字當錨點，補充說明直接攤開（橫排有空間，不需要滑過去才展開）。
// 分頁面板有最小高度（以最高的「足跡」為準，切換時下面不跳），時間軸在裡面上下置中，空白變成上下等距的「間」。1024 以下維持直式
function TimelineRow({ en }: { en: boolean }) {
  return (
    <div className="hidden lg:flex lg:min-h-[28rem] items-center">
      <ol className="grid w-full relative" style={{ gridTemplateColumns: `repeat(${timeline.length}, minmax(0, 1fr))` }}>
        <li aria-hidden className="absolute left-0 right-0 top-[3.25rem] h-px bg-(--border) list-none" />
        {timeline.map((item, i) => (
          // 每欄四列（年份／圓點／標題／補充；2026-12-07 C2 拿掉中文頁的英文標題那列）用 subgrid 跟其他欄對齊：中文標題長短不一時，補充說明的分隔線還是同一條水平線
          <li key={`${item.year}-${item.zh}`} className="pr-8 grid grid-rows-subgrid row-span-4">
            <Reveal delay={i * 0.08} margin={60} className="group/tl grid grid-rows-subgrid row-span-4">
              <p className="h-9 text-3xl font-light font-serif text-(--text) leading-none tracking-wide">{item.year}</p>
              <div className="relative h-6 my-1">
                <span
                  className="absolute left-0 top-1/2 -translate-y-1/2 size-2 rounded-full border border-(--accent) bg-(--bg) scale-0 transition-[scale] duration-300 group-data-shown/tl:scale-100"
                  style={{ transitionDelay: `${i * 0.08 + 0.15}s` }}
                />
              </div>
              <p className="mt-2 text-sm 3xl:text-[0.9375rem] font-light text-(--text) leading-snug">
                {en ? item.en : <Phrase>{item.zh}</Phrase>}
              </p>
              <div className="mt-4 pt-4 border-t border-(--border) self-start">
                <p className="text-xs 3xl:text-[0.8125rem] font-light text-(--muted) leading-relaxed">{en ? item.detailEn : item.detailZh}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </div>
  );
}

// 首頁先露出約 10 項核心技能（2026-12-07 C3），其他收在「全部技能」：原本五大類全部列出來（約 40 項）、手機一類還要再點開，Gemini 看首頁時抱怨技能牆太長。
// 外層用原生 <details>（零 JS、Ctrl+F 找得到、內容一樣在 HTML 裡）；裡面是原本的五個分類 accordion，沒動。
// ⚠️ 外層的 group 要有名字（group/all）：SkillGroup 裡的 group-open: 是找「任何祖先 .group[open]」，外層用沒名字的 group 會讓裡面所有分類一起跟著翻轉
function SkillsPanel({ en }: { en: boolean }) {
  const all = skills.flatMap((g) => g.items) as SkillItem[];
  const core = coreSkillNames.flatMap((n) => all.filter((i) => i.name === n));
  // 「其餘技能」不再重複列核心那 10 項（2026-12-13 A6）；整類都是核心的就不出現
  const rest = skills
    .map((g) => ({ ...g, items: g.items.filter((i) => !(coreSkillNames as readonly string[]).includes(i.name)) }))
    .filter((g) => g.items.length > 0);
  const restCount = rest.reduce((n, g) => n + g.items.length, 0);
  return (
    <>
      <div className="grid sm:grid-cols-[180px_1fr] gap-3 sm:gap-6 items-baseline">
        <p className={`${label} text-(--accent)`}>{en ? "Core · Proficient" : "核心 · 熟練"}</p>
        <div className="flex flex-wrap gap-2">
          {core.map((item) => (
            <SkillChip key={item.name} item={item} en={en} dots={false} />
          ))}
        </div>
      </div>

      <details className="disclosure group/all mt-6 pt-2 border-t border-(--border)">
        <summary className="flex items-center gap-2 min-h-11 cursor-pointer list-none [&::-webkit-details-marker]:hidden text-xs font-light text-(--muted) hover:text-(--accent) transition-colors">
          <span aria-hidden className="text-(--accent) text-xs transition-[rotate] duration-200 group-open/all:rotate-90">▸</span>
          <span className="group-open/all:hidden">{en ? `More skills (${restCount})` : `其餘技能（${restCount} 項）`}</span>
          <span className="hidden group-open/all:inline">{en ? "Show core skills only" : "只看核心技能"}</span>
        </summary>
        <div className="pt-4">
          {/* 圖例只給桌機的小點用；手機直接寫「熟練／會用／学習中」（2026-12-02 改版） */}
          <p className="hidden sm:flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-(--muted) font-light mb-6 font-mono">
            <span className="inline-flex items-center">
              <ProficiencyDots level={5} />
              <span className="ml-1.5">{en ? "Proficient" : "熟練"}</span>
            </span>
            <span className="inline-flex items-center">
              <ProficiencyDots level={2} />
              <span className="ml-1.5">{en ? "Learning" : "学習中"}</span>
            </span>
          </p>
          <div className="space-y-3 divide-y divide-(--border)">
            {rest.map((group, i) => (
              <SkillGroup key={group.category} group={group as (typeof skills)[0]} defaultOpen={i === 0} en={en} />
            ))}
          </div>
        </div>
      </details>
    </>
  );
}

async function ActivityPanel({ en }: { en: boolean }) {
  // 自己畫的熱力圖（TODO D1）；抓不到 GitHub 資料時退回舊的 ghchart 圖片（P4：手機先捲到最近）
  const days = await getContributions("kbs0830").catch(() => null);
  return (
    <>
      {days ? (
        <div className="p-5 sm:p-6 border border-(--border) rounded-sm bg-(--bg)">
          <ContribHeatmap user="kbs0830" days={days} en={en} />
        </div>
      ) : (
        <>
      {/* 手機放不下整年：先捲到最右邊（最近的月份）、邊緣淡出提示可以滑（TODO P4）；底色跟著主題，不再是寫死的白底 */}
      <ScrollEnd className="p-4 border border-(--border) rounded-sm bg-(--bg) overflow-x-auto">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="https://ghchart.rshah.org/2d5a8e/kbs0830"
          alt={en ? "GitHub contribution heatmap for kbs0830" : "kbs0830 的 GitHub 貢獻熱力圖"}
          width={663}
          height={104}
          className="min-w-[640px] w-full h-auto"
          loading="lazy"
        />
      </ScrollEnd>
        </>
      )}
      <p className="text-xs text-(--muted) font-light mt-2 font-mono">github.com/kbs0830 · {en ? "public contributions" : "公開貢獻紀錄"}</p>
      {/* 2026-12-13 A5（麻糬：單日 200 次沒說明、易被懷疑灌水）：照 GitHub 公開貢獻頁原樣顯示；組成用 GitHub API 對過（過去一年的提交約八成在本站 repo），自動提交有哪些見 repo 的 commit 紀錄 */}
      <p className="mt-4 max-w-prose text-sm font-light leading-relaxed text-(--muted)">
        {en
          ? "Numbers are shown as GitHub's public contribution page counts them (commits, pull requests, issues). Most are commits to this site's repo; automated commits (deploy-generated files, the daily-updated profile README) are counted too, so a busy day doesn't mean that much was typed by hand."
          : "數字照 GitHub 公開貢獻頁原樣顯示（提交、PR、issue 都算）。大多是本站 repo 的提交，部署產生的檔案、個人首頁 README 每天自動更新的提交也算在裡面，所以單日次數高不代表那天手寫了那麼多。"}
      </p>
      <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm font-light">
        {[
          { repo: "kbs0830_web", note: en ? "this site" : "本站" },
          { repo: "election-analysis", note: en ? "election data analysis" : "選舉數據分析" },
          { repo: "kbs0830", note: en ? "profile README" : "個人首頁 README" },
        ].map((r) => (
          <li key={r.repo}>
            <a
              href={`${GITHUB_URL}/${r.repo}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center gap-2 text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)"
            >
              <span className="font-mono text-xs">{r.repo}</span>
              <span className="text-xs text-(--muted) no-underline">{r.note} ↗</span>
            </a>
          </li>
        ))}
      </ul>
    </>
  );
}

function FootprintPanel({ en }: { en: boolean }) {
  return (
    <>
      <p className="text-xs text-(--muted) font-light mb-5 sm:mb-8 font-mono">
        {en
          ? `Visited ${visitedCountries.length} countries · ${planningCountries.length} planned`
          : `已到訪 ${visitedCountries.length} 個國家 · 規劃中 ${planningCountries.length} 個國家`}
      </p>
      {/* 手機改成清單式（TODO P6，2026-11-27）：一國一行，城市用「·」接成一行字；沒有城市的國家只放國名，不放佔一整行卻沒資訊的「已到訪」方框。
          811px → 約 350px。桌機維持下面的方框樣式（寬螢幕放得下、比較好看） */}
      <ul className="sm:hidden space-y-2.5 text-[0.9375rem] font-light leading-relaxed">
        {visitedCountries.map((c) => (
          <li key={c.country}>
            <span aria-hidden className="mr-1.5">{c.flag}</span>
            <span className="text-(--text)">{en ? c.countryEn : c.country}</span>
            {c.cities.length > 0 && <span className="text-(--muted) break-keep">{en ? ": " : "　"}{(en ? c.citiesEn : c.cities).join(" · ")}</span>}
          </li>
        ))}
        <li className="pt-2.5 border-t border-(--border) text-(--muted)">
          {en ? "Planned: " : "規劃中　"}
          {planningCountries.map((c, i) => (
            <span key={c.country}>
              {i > 0 && " · "}
              <span aria-hidden>{c.flag} </span>
              {en ? c.countryEn : c.country}
            </span>
          ))}
        </li>
      </ul>
      <div className="hidden sm:block space-y-8">
        <div className="space-y-4">
          {visitedCountries.map((c) => (
            <div key={c.country} className="grid sm:grid-cols-[180px_1fr] gap-3 sm:gap-6 items-start">
              <div>
                {/* 2026-12-07 C2：中文頁只放中文國名 */}
                <p className={en ? `${label} text-(--accent)` : "text-sm font-light tracking-[0.1em] text-(--accent)"}>
                  {c.flag} {en ? c.countryEn : c.country}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {c.cities.length > 0 ? (
                  (en ? c.citiesEn : c.cities).map((city) => (
                    <span key={city} className={`${pill} ${pillHover}`}>
                      {city}
                    </span>
                  ))
                ) : (
                  <span className={pill}>{en ? "Visited" : "已到訪"}</span>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid sm:grid-cols-[180px_1fr] gap-3 sm:gap-6 items-start pt-4 border-t border-(--border)">
          <div>
            <p className={en ? `${label} text-(--muted)` : "text-sm font-light tracking-[0.1em] text-(--muted)"}>{en ? "Planning" : "規劃中"}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {planningCountries.map((c) => (
              <span
                key={c.country}
                className="px-3 py-1 text-xs font-light text-(--muted) border border-dashed border-(--border) rounded-sm tracking-wide cursor-default"
              >
                {c.flag} {en ? c.countryEn : c.country}
              </span>
            ))}
          </div>
        </div>
      </div>
      <RomanPixel en={en} />
      {/* 航班明細 2026-11-05 搬到獨立頁面：首頁的主角是程式，足跡只留國家跟城市 */}
      {/* 手機上下間距收一點（2026-12-02 改版）：足跡是手機最高的一頁，分頁最小高度照它定 */}
      <div className="mt-6 sm:mt-8 flex flex-wrap gap-x-8 gap-y-2">
        <Link
          href="/flights"
          className="inline-block py-3 -my-3 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide"
        >
          {en
            ? `Flight log (${flightStats().flights} flights · ${flightStats().airports} airports) →`
            : `飛行紀錄 · Flight Log（${flightStats().flights} 航班 · ${flightStats().airports} 機場）→`}
        </Link>
        <Link
          href="/hotels"
          className="inline-block py-3 -my-3 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide"
        >
          {en
            ? `Hotel log (${hotelStats().hotels} hotels · ${hotelStats().cities} cities) →`
            : `住宿紀錄 · Hotel Log（${hotelStats().hotels} 間 · ${hotelStats().cities} 城市）→`}
        </Link>
        <Link
          href="/radar"
          className="inline-block py-3 -my-3 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide"
        >
          {en ? "My ADS-B radar (live) →" : "自家雷達 · My Radar（即時）→"}
        </Link>
        <a
          href={RADAR_LIVE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block py-3 -my-3 text-xs text-(--muted) hover:text-(--accent) transition-colors font-mono tracking-wide"
        >
          {en ? "YouTube 24-hour live stream ↗" : "YouTube 24 小時直播 · Live ↗"}
        </a>
      </div>
    </>
  );
}

// --cv-h（content-visibility 的高度估計，內容高度、不含 padding）2026-12-07 重新量過：預設分頁改開発活動、技能收成核心 10 項、中文頁拿掉英文之後，
// 實際（捲過一遍、扣掉 padding）360～390px 中文 1000～1070／英文 1150～1170、640～768px 1140～1210、1024px 以上 890～930
//
// 兩種版本（2026-12-07 首頁改版第二批 #4）：
//   variant="home"（首頁，預設）：精簡——照片、三句話、狀態卡、我家雷達入口，加「完整介紹 →」連到 /about。沒有分頁、沒有 Spotify
//   variant="full"（/about、/en/about）：原本整區（照片、三句話、狀態卡、Spotify、雷達＋歷程／技能／開発活動／足跡四個分頁），沒有區塊標題（頁面的 <h1>）
export default function AboutSection({ locale = "zh-Hant", variant = "home" }: { locale?: Locale; variant?: "home" | "full" }) {
  const en = locale === "en";
  const full = variant === "full";
  const lines = en ? statusLinesEn : statusLines;
  // 佔滿兩欄的門檻：中文字寬，16 字就滿；英文同樣寬度大約 28 個字元
  const wideAt = en ? 28 : 16;
  return (
    <section
      id="about"
      className={full ? "" : "cv-auto [--cv-h:800px] md:[--cv-h:760px] py-12 sm:py-16 md:py-20 bg-(--surface)"}
    >
      <div className={full ? "" : `${HOME_WIDTH} mx-auto px-6`}>
        {!full && (
          <Reveal>
            <Eyebrow className="mb-4">
              <SectionNo n={2} /> — About
            </Eyebrow>
            <RevealHeading text={en ? "About" : "自己紹介 · 關於我"} className="text-3xl sm:text-4xl 3xl:text-5xl font-light text-(--text) mb-6 sm:mb-8 md:mb-10 font-serif" />
          </Reveal>
        )}

        <div className={`grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 ${full ? "mb-14 md:mb-20" : ""}`}>
          <Reveal delay={0.1}>
            <div className="min-w-0 space-y-5 font-light leading-relaxed text-[0.9375rem] 3xl:text-[1.0625rem] break-keep">
              {/* 手機（TODO P1，2026-11-28）：照片縮成 64px、跟第一段並排（圖左字右），不再自己佔一行；桌機照舊照片在上 */}
              <div className="flex items-start gap-4 sm:block">
                <Image
                  src="/image/大頭貼.jpg"
                  alt="PINGWEI LI"
                  width={108}
                  height={108}
                  className={`size-16 sm:size-[6.75rem] ${full ? "" : "lg:size-32"} shrink-0 sm:mb-6 rounded-sm object-cover object-top grayscale-[15%]`}
                />
                {/* 2026-11-26 文案重寫（TODO N10，使用者選 1B＋2＋3）：一段一個具體事實，不用「深深」「探索…的可能性」這類空泛詞 */}
                {/* 中文句子在 JSX 裡不要換行：換行會變成一個半形空格（「福岡； 一半」）。外層 break-keep：只在標點、空格換行，不會斷成「靈／感」「程式／碼」 */}
                {/* min-w-0＋<wbr>：跟照片並排後一行變窄，break-keep 下「一半的靈感來自…航程」整串沒有斷點，360px 會把頁面撐到 404px（E2E 抓到）。
                    在詞組之間給斷點，不會斷在詞的中間 */}
                {en ? (
                  // 英文版（2026-12-01）：同樣三個具體事實，意譯；不用 break-keep 那套斷點
                  <p className="min-w-0 text-(--text) break-normal">
                    I study in <span className="text-(--accent)">Kaohsiung</span> and often fly to <span className="text-(--accent)">Fukuoka</span>. Half my ideas come from the flight between the two cities.
                  </p>
                ) : (
                  <p className="min-w-0 text-(--text)">
                    我在<span className="text-(--accent)">高雄</span>念書，常往返<span className="text-(--accent)">福岡</span>；一半的靈感<wbr />來自這兩座城市<wbr />之間的那段航程。
                  </p>
                )}
              </div>
              {en ? (
                <>
                  <p className="text-(--muted) break-normal">
                    What I build sits between AI and the web: the model makes the call, the interface makes it easy to use, and the code makes sense to whoever reads it next.
                  </p>
                  {/* 首頁手機不放這段（2026-12-08 第二輪，手機整頁目標 ≤ 4 屏）：正上方作品區就有「本站」那一列（部署停站 5～40 秒 → 1～2 秒） */}
                  <p className={`text-(--muted) break-normal ${full ? "" : "max-sm:hidden"}`}>
                    This site is one example: I wrote it, it runs on a desktop at home, and it emails me when something breaks.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-(--muted)">
                    我做的東西落在 AI 跟網頁之間：模型負責判斷，介面負責好用，程式碼負責讓下一個人看得懂。
                  </p>
                  {/* 首頁手機不放這段（同上英文版的說明） */}
                  <p className={`text-(--muted) ${full ? "" : "max-sm:hidden"}`}>
                    這個網站就是例子：自己寫、架在家裡的桌機上，出問題會自己寄信通知我。
                  </p>
                </>
              )}
              {/* 2026-12-07 C2：中文首頁的自介只放中文。原本桌機在三段中文下面還有一段英文（Student developer between…），語意重複；英文在 /en */}
            </div>
          </Reveal>

          <Reveal delay={0.15}>
            <div className="p-5 sm:p-6 border border-(--border) rounded-sm bg-(--bg) space-y-4 font-mono">
              <p className="text-xs tracking-[0.25em] text-(--accent) uppercase">{en ? "Status" : "現況"}</p>
              {/* 手機（TODO P2，2026-11-28）：7 行清單約 330px → 兩欄小格子（標籤小字在上、值在下），資訊全部保留、高度約減半。
                  值很長的（就讀）佔滿兩欄。桌機照舊「▸ 標籤　值」一行一項 */}
              {/* 首頁 xl 以上兩欄（2026-12-14 麻糬 H7；1024～1279 半欄太窄、值會折行，照舊一行一項：卡片右半空著），值很長的照舊佔滿兩欄；/about 照舊一行一項 */}
              <ul className={`grid grid-cols-2 gap-x-4 gap-y-3.5 sm:block sm:space-y-3 ${full ? "" : "xl:grid xl:gap-x-8 xl:gap-y-3 xl:space-y-0"} text-sm 3xl:text-[0.9375rem] font-light`}>
                {/* 每行「標籤＋全形空格＋值」：標籤固定一欄，值換行時對齊值的開頭（手機上就讀那行會換行） */}
                {lines.map((line) => {
                  const [key, value] = line.split("　");
                  // 佔滿兩欄：值很長的（就讀），或最後一項剛好落單在左欄（歡迎：原本半欄放不下「合作 · 技術交流 · 閒聊」，「·」掛在行尾、閒聊掉到下一行；
                  // 反正那一列右邊是空的，佔滿不會變高。2026-11-30 A21s 截圖）
                  const wide = (l: string) => (l.split("　")[1]?.length ?? 0) > wideAt;
                  // 手機不顯示跟上面重複的「所在」「專長」（2026-12-02 改版，TODO P2），格子只算看得到的那幾行
                  const shown = (l: string) => !statusHiddenOnMobile.has(l.split("　")[0]);
                  const mobileLines = lines.filter(shown);
                  const mi = mobileLines.indexOf(line);
                  const cellsBefore = mobileLines.slice(0, mi).reduce((n, l) => n + (wide(l) ? 2 : 1), 0);
                  const lastAlone = mi === mobileLines.length - 1 && cellsBefore % 2 === 0;
                  return (
                    <li key={line} className={`flex items-start gap-3 ${wide(line) || lastAlone ? "col-span-2" : ""} ${shown(line) ? "" : "max-sm:hidden"}`}>
                      <span className="hidden sm:inline text-(--accent) mt-0.5" aria-hidden>▸</span>
                      {value ? (
                        <span className="flex flex-col gap-0.5 sm:flex-row sm:gap-3 text-(--text) sm:text-(--muted)">
                          <span className="shrink-0 text-xs tracking-wide text-(--muted) sm:text-sm 3xl:text-[0.9375rem] sm:tracking-normal">{key}</span>
                          {/* 只在「 · 」之間換行，每一段不拆開（2026-11-26 使用者：手機上學歷那行被拆成兩行、括號掉到下一行開頭；2026-12-07 學歷改成「…智慧商務系 · 大三」、拿掉校區與年齡，括號不再出現，這條規則照舊留著）。
                              2026-11-30 改用 <DotList>：換行時「·」不再掛在上一行行尾（A21s 截圖「智慧商務系 ·」） */}
                          <DotList items={value.split(" · ").map((seg) => <span key={seg} className="whitespace-nowrap">{seg}</span>)} className="[--dot-gap:1em] sm:[--dot-gap:1.6em]" />
                        </span>
                      ) : (
                        <span className="text-(--muted)">{line}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
            {/* 首頁手機整塊不放（雷達小卡見下；Spotify 只有 /about 有），不然會留一段空的 mt-4 */}
            <div className={`mt-4 space-y-3 ${full ? "" : "max-sm:hidden"}`}>
              {full && <SpotifyNowPlaying />}
              {/* 自家 FR24 雷達即時小卡（2026-11-21）。首頁手機不放（2026-12-08 第二輪）：手機的旗艦作品就是雷達，就在上面一區。
                  /about 不放（2026-12-08）：那頁的雷達連結收在「足跡」分頁（e2e/about-tabs：整個自介區只有那一份）；
                  原本只有測試站沒雷達資料時才看不出重複，正式站一直是兩個 /radar 連結 */}
              {!full && <RadarBadge />}
            </div>
          </Reveal>
        </div>

        {!full && (
          <Reveal delay={0.2} className="mt-5 sm:mt-8 md:mt-10">
            <Link
              href={localeHref(locale, "/about")}
              data-track="home-full-about"
              className="inline-flex items-center min-h-11 lg:px-5 lg:border lg:border-(--border) lg:rounded-sm lg:bg-(--bg) lg:hover:border-(--accent) text-sm font-light text-(--text) hover:text-(--accent) transition-colors"
            >
              {/* lg 以上做成跟「看全部 N 件作品」同款的框線按鈕（麻糬 H7：原本一行小字容易漏看）；手機照舊 */}
              {en ? "Full story: timeline, skills, activity, footprint →" : "完整介紹：歷程、技能、開発活動、足跡 →"}
            </Link>
          </Reveal>
        )}

        {full && <Reveal delay={0.2}>
          <Tabs
            label={en ? "About sections" : "關於我的分類"}
            // 各分頁高度差很多，給同一個最小高度（以最高的為準），切換時下面的作品區不會整塊上下跳（TODO P5）。
            // 2026-12-02 改版後手機（390px）：足跡 390、技能 382、歷程 293、開発活動 223 → 24.5rem（原本歷程 481 → 30.5rem）。桌機照舊 29rem
            // 2026-12-07 C3：預設分頁改成開発活動（熱力圖約 230px）、技能預設收合成核心 10 項後，24.5／29rem 在預設畫面下面空出約 160～230px 的白，
            // 整頁白白多一截 → 降到 15rem（只防「分頁面板縮到 0」的跳動）。代價：點到歷程／足跡時，下面的區塊會往下移一次（使用者自己點的，不算 CLS）
            // 只加在顯示中的那頁：hidden="until-found" 的面板還佔版面（content-visibility），加了會多出好幾頁空白
            // 2026-12-13 A3／A7：預設分頁改回歷程（最高的一頁），不再需要最小高度——技能收合時只有核心 10 項，原本的 15rem 在下面留一大片空白
            sticky
            // 2026-12-07 C3 改成開発活動；2026-12-13 A3（麻糬實測：只捲不點的人只看到一張圖）改回「歷程」，第一眼是故事線。順序不變
            defaultKey="timeline"
            items={[
              // 英文版 label＝labelEn：Tabs 看到兩個一樣就只顯示一行
              { key: "timeline", label: en ? "Timeline" : "歷程", labelEn: "Timeline", count: timeline.length, panel: <TimelinePanel en={en} /> },
              { key: "skills", label: en ? "Skills" : "技能", labelEn: "Skills", count: skillCount, panel: <SkillsPanel en={en} /> },
              { key: "activity", label: en ? "Activity" : "開発活動", labelEn: "Activity", panel: <ActivityPanel en={en} /> },
              { key: "footprint", label: en ? "Footprint" : "足跡", labelEn: "Footprint", count: visitedCountries.length, panel: <FootprintPanel en={en} /> },
            ]}
          />
        </Reveal>}
      </div>
    </section>
  );
}
