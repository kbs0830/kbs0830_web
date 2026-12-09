import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import AutoRefresh from "@/shared/tool-kit/AutoRefresh";
import ToolNote from "@/shared/tool-kit/ToolNote";
import ToolFaq from "@/features/tool-catalog/components/ToolFaq";
import ToolJsonLd from "@/shared/tool-kit/ToolJsonLd";
import QuakeMap from "@/features/japan-earthquake/components/QuakeMap";
import { agoText, twClock, twDateTime } from "@/shared/format";
import { ACTIONS, CHECKED, SHINDO_FEEL, SRC, TIER_MEANING, tierOf, type GuideSource, type QuakeTier } from "@/features/japan-earthquake/lib/guide";
import { countByIntensity, depthText, INTENSITIES, intensityLabel, intensityRank, jstText, type Intensity, type Quake } from "@/features/japan-earthquake/lib/parse";
import { getQuakeFeed, QUAKE_TTL_MS } from "@/features/japan-earthquake/lib/source";

// 日本地震即時・旅客版（/tools/japan-earthquake，2026-12-08 新工具挑題第 3 名）。
// 新聞站會報「哪裡地震」，這頁多做旅客要的：最大震度在室內是什麼感覺、電車會不會停、該做什麼——每句都附官方出處（features/japan-earthquake/lib/guide.ts）。
// 版面：頁首＋下面的震度說明、行動卡片是 build 時就畫好的外殼（Shell）；即時的地震清單在 <Suspense> 裡串流（Cache Components，照 /radar 的寫法）。
// 資料：伺服器端讀氣象廳 list.json，最快 3 分鐘抓一次、存快照（features/japan-earthquake/lib/source.ts）；瀏覽器不連 jma.go.jp。

const HREF = "/tools/japan-earthquake";
const LIST_N = 12;
const link = "text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)";
const ext = { target: "_blank", rel: "noopener noreferrer" } as const;

const CHIP: Record<QuakeTier, string> = {
  light: "border border-(--border) text-(--muted)",
  felt: "bg-(--accent-lt) text-(--accent)",
  strong: "bg-(--warn-lt) text-(--warn)",
};

function IntensityChip({ int, size = "sm" }: { int: Intensity; size?: "sm" | "lg" }) {
  const label = intensityLabel(int);
  if (size === "lg") {
    // 大方塊上面加小字「震度」：只有數字時一眼看會以為是「第 1 筆」或「規模 1」（Gemini 版面意見 2026-12-08）
    return (
      <span role="img" aria-label={`震度 ${label}`} className={`inline-flex shrink-0 flex-col items-center justify-center rounded-sm min-w-16 h-18 px-2 ${CHIP[tierOf(int)]}`}>
        <span aria-hidden className="text-[10px] tracking-wide">震度</span>
        <span aria-hidden className="font-mono text-2xl leading-none mt-1">{label}</span>
      </span>
    );
  }
  return (
    <span role="img" aria-label={`震度 ${label}`} className={`inline-flex shrink-0 items-center justify-center rounded-sm font-mono min-w-11 h-8 px-1.5 text-sm ${CHIP[tierOf(int)]}`}>
      <span aria-hidden>{label}</span>
    </span>
  );
}

function Sources({ list }: { list: GuideSource[] }) {
  return (
    <p className="mt-2 text-[11px] text-(--muted) font-light leading-relaxed">
      出處：
      {list.map((s, i) => (
        <span key={s.url}>
          {i > 0 && "、"}
          <a href={s.url} {...ext} className={link}>
            {s.label}
          </a>
        </span>
      ))}
    </p>
  );
}

/** 台灣時間為主，括號日本時間（日期不同才寫日期）；labeled＝前面寫「台灣」（人在日本的旅客才不會看錯） */
function When({ at, labeled = false }: { at: string; labeled?: boolean }) {
  const tw = twDateTime(at);
  const jp = jstText(at);
  const jpShort = jp.split(" ")[0] === tw.split(" ")[0] ? jp.split(" ")[1] : jp;
  return (
    <span className="font-mono">
      {labeled && "台灣 "}
      {tw}
      <span className="text-(--muted)">（日本 {jpShort}）</span>
    </span>
  );
}

/** 列表第二行補「最強的縣」：震央名稱像「根室地方中部」不帶縣名，看不出在哪（只列氣象廳給的縣，不自己推震央在哪縣） */
const strongestPref = (q: Quake) => (q.prefs[0] ? `${q.prefs[0].name} ${intensityLabel(q.prefs[0].maxInt)}` : null);

const Place = ({ q }: { q: Quake }) =>
  q.place ? <span lang="ja">{q.place}</span> : <span className="text-(--muted)">震央調查中（{q.prefs[0]?.name ?? "日本"}）</span>;

function LatestCard({ q, now }: { q: Quake; now: number }) {
  const t = tierOf(q.maxInt);
  const meaning = TIER_MEANING[t];
  const depth = depthText(q.depthKm);
  const prefs = q.prefs.slice(0, 4);
  return (
    <section aria-labelledby="quake-latest" className="border border-(--border) rounded-sm p-5 sm:p-7 md:grid md:grid-cols-2 md:gap-x-8" data-testid="quake-latest">
      <h2 id="quake-latest" className="text-[11px] text-(--muted) font-mono tracking-wide mb-4 md:col-span-2">
        最近一次有感地震 · {agoText(now - Date.parse(q.at), "zh-Hant")}
      </h2>
      <div className="flex items-start gap-4 sm:gap-6">
        <IntensityChip int={q.maxInt} size="lg" />
        <div className="min-w-0">
          <p className="text-lg sm:text-xl font-light text-(--text) leading-snug">
            <Place q={q} />
          </p>
          <p className="mt-1.5 text-sm font-light text-(--text)">
            <When at={q.at} labeled />
          </p>
          <p className="mt-1 text-xs text-(--muted) font-light">
            {[q.mag !== null ? `規模 M${q.mag.toFixed(1)}` : "規模未發表", depth ? `深度${depth}` : null].filter(Boolean).join(" · ")}
            {prefs.length > 0 && <> · 有感：{prefs.map((p) => `${p.name} ${intensityLabel(p.maxInt)}`).join("、")}{q.prefs.length > prefs.length ? " 等" : ""}</>}
          </p>
        </div>
      </div>
      <div className="mt-5 border-t border-(--border) pt-4 md:mt-0 md:border-t-0 md:border-l md:pt-0 md:pl-8">
        <p className={`text-sm ${t === "strong" ? "text-(--warn)" : "text-(--accent)"}`}>
          震度 {intensityLabel(q.maxInt)}：{meaning.title}
        </p>
        <p className="mt-1.5 text-sm font-light text-(--text) leading-relaxed">{SHINDO_FEEL[q.maxInt]}</p>
        <p className="mt-1.5 text-sm font-light text-(--muted) leading-relaxed">{meaning.text}</p>
        <Sources list={[SRC.shindo, ...meaning.sources.filter((s) => s !== SRC.shindo)]} />
      </div>
    </section>
  );
}

function WeekStrip({ quakes, now }: { quakes: Quake[]; now: number }) {
  const counts = countByIntensity(quakes, now, 7);
  const total = counts.reduce((n, c) => n + c.n, 0);
  const big = counts.filter((c) => intensityRank(c.int) >= intensityRank("4")).reduce((n, c) => n + c.n, 0);
  const max = Math.max(1, ...counts.map((c) => c.n));
  const since = now - 7 * 86_400_000;
  // 7 天內最大的一次（同震度取最新）：可能已經掉出下面「最近 12 次」清單，這裡補一行，地圖上的顏色才查得到是哪一筆
  const strongest = quakes.filter((q) => Date.parse(q.at) >= since).reduce<Quake | null>((a, q) => (!a || intensityRank(q.maxInt) > intensityRank(a.maxInt) ? q : a), null);
  return (
    <section aria-labelledby="quake-week" className="mt-10" data-testid="quake-week">
      <h2 id="quake-week" className="text-sm font-light text-(--text)">
        最近 7 天日本有感地震 <span className="font-mono text-(--accent)">{total}</span> 次
        {big > 0 ? (
          <>
            ，震度 4 以上 <span className="font-mono text-(--accent)">{big}</span> 次
          </>
        ) : (
          "，沒有震度 4 以上"
        )}
      </h2>
      {strongest && (
        <p className="mt-1 text-xs text-(--muted) font-light" data-testid="quake-week-max">
          最大一次：震度 {intensityLabel(strongest.maxInt)}，<Place q={strongest} />，<When at={strongest.at} labeled />
        </p>
      )}
      <ul className="mt-4 grid grid-cols-9 gap-1 items-end h-24" aria-label="最近 7 天各震度次數">
        {counts.map((c) => (
          <li key={c.int} className="flex flex-col items-center justify-end h-full gap-1">
            <span aria-hidden className="text-[10px] font-mono text-(--muted)">{c.n}</span>
            <span
              aria-hidden
              // 0 次的格子一律中性灰線（--warn 只給真的有 5 弱以上的那格，沒發生就不上色）
              className={`w-full rounded-t-sm ${!c.n ? "bg-(--border)" : tierOf(c.int) === "strong" ? "bg-(--warn) opacity-70" : tierOf(c.int) === "felt" ? "bg-(--accent) opacity-70" : "bg-(--muted) opacity-70"}`}
              style={{ height: `${Math.max(2, (c.n / max) * 56)}px` }}
            />
            <span aria-hidden className="text-[10px] font-mono text-(--muted) whitespace-nowrap">{intensityLabel(c.int).replace(" ", "")}</span>
            <span className="sr-only">{`震度 ${intensityLabel(c.int)}：${c.n} 次`}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

function QuakeList({ quakes }: { quakes: Quake[] }) {
  return (
    <ol className="divide-y divide-(--border) border-y border-(--border)" data-testid="quake-list">
      {quakes.map((q) => (
        <li key={q.id} className="flex items-center gap-3 py-3">
          <IntensityChip int={q.maxInt} />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-light text-(--text) truncate">
              <Place q={q} />
            </p>
            <p className="text-xs text-(--muted) font-light">
              <When at={q.at} />
              {q.place && strongestPref(q) && <span className="font-sans"> · {strongestPref(q)}</span>}
            </p>
          </div>
          <span className="shrink-0 text-xs font-mono text-(--muted)">{q.mag !== null ? `M${q.mag.toFixed(1)}` : "M —"}</span>
        </li>
      ))}
    </ol>
  );
}

function Unavailable() {
  return (
    <div className="border border-(--border) rounded-sm p-5 sm:p-7" data-testid="quake-unavailable">
      <p className="text-sm font-light text-(--text)">氣象廳的地震資料暫時讀不到，晚點再來看看。</p>
      <p className="mt-2 text-sm font-light text-(--muted) leading-relaxed">
        現在就要確認的話，直接看{" "}
        <a href={SRC.jmaQuakeMap.url} {...ext} className={link}>
          氣象廳地震情報
        </a>
        、
        <a href={SRC.jmaTsunamiMap.url} {...ext} className={link}>
          海嘯警報地圖
        </a>
        ，或{" "}
        <a href={SRC.jmaMulti.url} {...ext} className={link}>
          氣象廳繁體中文版
        </a>
        。
      </p>
    </div>
  );
}

// Date.now() 不能在元件本體呼叫（React Compiler／Cache Components），放這裡；呼叫端已經 await connection()
async function loadQuakes() {
  const feed = await getQuakeFeed();
  return { feed, now: Date.now() };
}

async function QuakeContent() {
  await connection(); // 下面讀的是即時資料（Cache Components）
  const { feed, now } = await loadQuakes();
  const [latest] = feed.quakes;
  // 地圖畫的範圍跟上面的 7 天統計一樣；7 天都沒有有感地震（很少見）才退回最近 12 次
  const week = feed.quakes.filter((q) => Date.parse(q.at) >= now - 7 * 86_400_000);
  const mapQuakes = week.length ? week : feed.quakes.slice(0, LIST_N);
  return (
    <>
      <AutoRefresh everyMs={QUAKE_TTL_MS} />
      <p className="text-xs text-(--muted) font-light mb-6" data-testid="quake-updated">
        {feed.at === null ? (
          "資料：日本氣象廳"
        ) : (
          <>
            資料時間：台灣 <span className="font-mono">{twClock(feed.at)}</span>（{agoText(now - feed.at, "zh-Hant")}）· 日本氣象廳 · 最快每 3 分鐘更新
            {feed.stale && <span className="text-(--warn)"> · 氣象廳暫時連不到，這是上次抓到的資料</span>}
          </>
        )}
      </p>
      {feed.notices.length > 0 && (
        <div role="note" className="mb-6 border-l-2 border-(--warn) bg-(--warn-lt) px-4 py-3 text-sm font-light text-(--text)" data-testid="quake-notice">
          氣象廳在 {jstText(feed.notices[0].at)}（日本時間）發表了「<span lang="ja">{feed.notices[0].title}</span>」，內容請看{" "}
          <a href={SRC.jmaQuakeMap.url} {...ext} className={link}>
            氣象廳
          </a>
          。
        </div>
      )}
      {!latest ? (
        <Unavailable />
      ) : (
        <>
          <LatestCard q={latest} now={now} />
          <WeekStrip quakes={feed.quakes} now={now} />
          <div className="mt-10 grid gap-8 md:grid-cols-2 md:items-start">
            <div>
              <h2 className="text-sm font-light text-(--text) mb-3">
                {week.length ? `最近 7 天的震央（${week.length} 個）` : `最近 ${mapQuakes.length} 次地震的震央`}
              </h2>
              <QuakeMap quakes={mapQuakes} latestId={latest.id} />
            </div>
            <div>
              <h2 className="text-sm font-light text-(--text) mb-3">最近 {Math.min(LIST_N, feed.quakes.length)} 次有感地震</h2>
              <QuakeList quakes={feed.quakes.slice(0, LIST_N)} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

/** 各震度的感覺與對旅客的意思（靜態，外殼的一部分） */
function IntensityGuide() {
  const tiers: QuakeTier[] = ["light", "felt", "strong"];
  return (
    <section aria-labelledby="quake-guide" className="mt-16 max-w-3xl">
      <SectionHeading as="h2" en="What each intensity means">
        <span id="quake-guide">各震度是什麼感覺、電車會停嗎</span>
      </SectionHeading>
      <p className="text-xs text-(--muted) font-light leading-relaxed mb-6">
        「震度」是各觀測點量到搖得多厲害（0～7，5、6 再分弱強，共 10 級），同一個地震每個地方不一樣；「規模 M」是地震本身的大小。下面是氣象廳整理的「觀測到這個震度時常見的情況」，實際可能更輕或更重，地盤與樓層也有影響。
      </p>
      <div className="space-y-8">
        {tiers.map((t) => {
          const m = TIER_MEANING[t];
          const ints = INTENSITIES.filter((i) => tierOf(i) === t);
          return (
            <div key={t}>
              <p className={`text-sm ${t === "strong" ? "text-(--warn)" : t === "felt" ? "text-(--accent)" : "text-(--text)"}`}>
                震度 {intensityLabel(ints[0])}
                {ints.length > 1 ? `～${intensityLabel(ints.at(-1)!)}` : ""}：{m.title}
              </p>
              <p className="mt-1 text-sm font-light text-(--muted) leading-relaxed">{m.text}</p>
              {/* 各級的室內描述收合（手機原本 5.8 屏、這段佔 3 屏；最新那一級已經寫在上面的卡片裡）。原生 details，內容還在 HTML 給搜尋引擎 */}
              <details className="group/lv mt-2">
                <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs text-(--muted) hover:text-(--accent) [&::-webkit-details-marker]:hidden">
                  <span aria-hidden className="transition-transform duration-300 ease-(--ease-ma) group-open/lv:rotate-45">+</span>
                  震度 {ints.map(intensityLabel).join("、")} 在室內是什麼樣子
                </summary>
                <ul className="mt-1 mb-2 space-y-2">
                  {ints.map((i) => (
                    <li key={i} className="flex items-start gap-3 text-sm font-light text-(--text) leading-relaxed">
                      <IntensityChip int={i} />
                      <span className="pt-1">{SHINDO_FEEL[i]}</span>
                    </li>
                  ))}
                </ul>
              </details>
              <Sources list={t === "light" ? m.sources : [SRC.shindo, ...m.sources]} />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Actions() {
  return (
    <section aria-labelledby="quake-actions" className="mt-16">
      <SectionHeading as="h2" en="What to do">
        <span id="quake-actions">遇到地震、看到警報怎麼辦</span>
      </SectionHeading>
      <div className="grid gap-4 md:grid-cols-3">
        {ACTIONS.map((a) => (
          <div key={a.title} className="flex flex-col border border-(--border) rounded-sm p-5">
            <h3 className="text-sm text-(--text) mb-3">{a.title}</h3>
            <ul className="space-y-2 text-sm font-light text-(--muted) leading-relaxed list-disc pl-4 marker:text-(--border)">
              {a.points.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
            <div className="mt-auto pt-2">
              <Sources list={a.sources} />
            </div>
          </div>
        ))}
      </div>
      <p className="mt-6 text-sm font-light text-(--muted) leading-relaxed">
        即時官方資訊：
        {[SRC.jmaQuakeMap, SRC.jmaTsunamiMap, SRC.jmaMulti, SRC.nhk, SRC.safetyTips].map((s, i) => (
          <span key={s.url}>
            {i > 0 && "、"}
            <a href={s.url} {...ext} className={link}>
              {s.label.replace(/^氣象廳：/, "氣象廳")}
            </a>
          </span>
        ))}
        。
      </p>
    </section>
  );
}

// 外殼：頁首、震度說明、行動卡片、問答、出處是 build 時就畫好的（靜態）；children＝即時清單那塊的 <Suspense>
function Shell({ children }: { children: ReactNode }) {
  return (
    <PageShell
      backHref="/tools"
      backLabel="返回小工具"
      eyebrow="Tools · Japan Earthquake"
      title={<>日本地震即時・旅客版</>}
      intro="日本氣象廳最新的有感地震，加上對旅客的意思：室內會怎樣、電車會不會停、該做什麼（每句附官方出處）。"
    >
      <ToolJsonLd href={HREF} />
      {children}
      <IntensityGuide />
      <Actions />
      <ToolFaq href={HREF} />
      <ToolNote>
        <p>
          地震資料來自日本氣象廳的公開資料（
          <a href={SRC.jmaList.url} {...ext} className={link}>
            地震情報清單
          </a>
          ），由這個網站的伺服器最快每 3 分鐘抓一次，你的瀏覽器不會直接連到氣象廳；氣象廳連不到時顯示上一次抓到的資料，並標出資料時間。同一個地震的「震度速報」「震源情報」會合併成一筆；國外的地震（遠地地震）不列。
        </p>
        <p>
          震度說明是氣象廳「震度階級関連解説表」的中文摘要——那張表是觀測到某個震度時常見的現象，實際可能更輕或更重。電車停駛的說明只寫 JR 西日本、JR 東海官方頁面讀得到的部分，各公司、各路線的基準不同，以鐵路公司公告為準。官方頁面查證日：{CHECKED}。
        </p>
        <p>這頁不是官方警報，也不會比氣象廳、手機的緊急地震速報快；有警報時請以氣象廳與當地廣播為準。</p>
      </ToolNote>
    </PageShell>
  );
}

export default function QuakeView() {
  // 外殼只有一份（build 時畫好），只有即時清單那塊在 <Suspense> 裡串流；loading 的高度＝有資料時最新卡片＋7 天統計＋地圖的大約高度，資料進來時下面的說明不會被推來推去
  return (
    <Shell>
      <Suspense fallback={<LoadingBlock label="讀取氣象廳最新地震…" minHeight={900} />}>
        <QuakeContent />
      </Suspense>
    </Shell>
  );
}
