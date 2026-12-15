import DotList from "@/shared/ui/DotList";
import Link from "next/link";
import PageShell from "@/shared/layout/PageShell";
import SectionHeading from "@/shared/ui/SectionHeading";
import { Tiles } from "@/shared/ui/StatCharts";
import {
  availability,
  readDeploys,
  readRestarts,
  readUptime,
  summarizeStatus,
  uptimeSince,
  type DayUptime,
  type DeployResult,
  type RestartKind,
} from "@/features/ops/lib/status";
import { incidents } from "@/features/ops/lib/incidents";
import { incidentsEn } from "@/features/ops/lib/incidents-en";
import { getAllPosts, getPostBySlug } from "@/features/blog/lib/blog";
import { getPostEnBySlug } from "@/features/blog/lib/blog-en";
import { Suspense } from "react";
import Bonsai from "@/features/projects/components/Bonsai";
import { connection } from "next/server";
import LoadingBlock from "@/shared/ui/LoadingBlock";
import Mascot from "@/shared/ui/Mascot";
import { durationText, durationTextEn, twMonth, twStamp } from "@/shared/format";
import { localeHref, type Locale } from "@/shared/i18n/config";

// /status 跟 /en/status 共用的畫面（2026-12-02）。metadata 在各自的 page.tsx。
// 資料見 features/ops/lib/status.ts（只公開彙總，不放 log 原文）、事故報告在 features/ops/lib/incidents.ts（英文 incidents-en.ts）。每次請求現讀，所以沒有 Markdown 版。

const pct = (v: number | null, en = false) => (v === null ? (en ? "Accumulating" : "累積中") : `${(v * 100).toFixed(v === 1 ? 0 : 2)}%`);



const DEPLOY_LABEL: Record<DeployResult, string> = { ok: "成功", failed: "失敗", rollback: "自動退回", running: "進行中" };
const DEPLOY_LABEL_EN: Record<DeployResult, string> = { ok: "OK", failed: "Failed", rollback: "Rolled back", running: "Running" };
const RESTART_LABEL: Record<RestartKind, string> = {
  site: "網站沒回應",
  tunnel: "外網連不到（Tunnel）",
  runner: "自動部署的 runner 停了",
};
const RESTART_LABEL_EN: Record<RestartKind, string> = {
  site: "Site not responding",
  tunnel: "External access unreachable (Tunnel)",
  runner: "Auto-deploy runner stopped",
};

/** 90 天長條：每天一根，滿格＝100%，有掛過的那天換琥珀色，還沒開始記的日子是淡灰 */
function UptimeBars({ days, en }: { days: DayUptime[]; en: boolean }) {
  const W = 600;
  const H = 36;
  const gap = 2;
  const bw = (W - gap * (days.length - 1)) / days.length;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={en ? `Availability for each of the last ${days.length} days` : `近 ${days.length} 天每天的可用率`}>
      {days.map((d, i) => {
        const ratio = d.checks ? d.up / d.checks : null;
        const fill = ratio === null ? "var(--border)" : ratio === 1 ? "var(--accent)" : "var(--warn)";
        const title = en
          ? ratio === null
            ? `${d.date} · no record${d.maint ? ` (${d.maint} maintenance)` : ""}`
            : `${d.date} · ${(ratio * 100).toFixed(ratio === 1 ? 0 : 2)}% (${d.checks} checks${d.maint ? `, ${d.maint} maintenance` : ""})`
          : ratio === null
            ? `${d.date} · 沒有紀錄${d.maint ? `（維修 ${d.maint} 次）` : ""}`
            : `${d.date} · ${(ratio * 100).toFixed(ratio === 1 ? 0 : 2)}%（${d.checks} 次檢查${d.maint ? `、維修 ${d.maint} 次` : ""}）`;
        return (
          <rect key={d.date} x={i * (bw + gap)} y={0} width={bw} height={H} rx={1} style={{ fill }} opacity={ratio === null ? 0.6 : 0.9}>
            <title>{title}</title>
          </rect>
        );
      })}
    </svg>
  );
}

// 盆栽（2026-11-25）：枝＝部署、葉＝文章、幹＝運作天數、落葉＝近 90 天有中斷的日子、疤＝事故報告。
// 放在元件外面：元件裡直接呼叫 Date.now() 會被 React 的 purity 規則擋（理由同 /radar 的 loadRadar）
function loadBonsai(deploys: ReturnType<typeof readDeploys>, since: string | null, days: ReturnType<typeof readUptime>) {
  const now = Date.now();
  // 「幾歲」：可用率紀錄、部署紀錄、事故報告裡最早的那天（網站比監控早開始）
  const born = [since, deploys.at(-1)?.start, ...incidents.map((i) => (i.date.length === 7 ? `${i.date}-01` : i.date))]
    .filter((d): d is string => Boolean(d))
    .map((d) => new Date(d).getTime())
    .reduce((x, y) => Math.min(x, y), now);
  return {
    deploys: deploys.filter((d) => d.result !== "running").length,
    posts: getAllPosts().length,
    ageDays: Math.max(0, Math.floor((now - born) / 86400000)),
    fallen: days.filter((d) => d.checks > 0 && d.up < d.checks).length,
    scars: incidents.length,
    month: twMonth(now),
  };
}

async function StatusContent({ locale }: { locale: Locale }) {
  const en = locale === "en";
  await connection(); // Cache Components：下面讀的都是即時資料（TODO C13）
  const days = readUptime(90);
  const since = uptimeSince();
  const deploys = readDeploys();
  const restarts = readRestarts();
  const sum = summarizeStatus(deploys, restarts);
  const bonsai = loadBonsai(deploys, since, days);
  // 吉祥物ピコ（2026-12-16）：平常是中性臉；有明確「出事」才換出事臉——上次部署失敗／自動退回，或今天有中斷（長條最後一根是琥珀色）
  const lastBad = sum.lastDeploy?.result === "failed" || sum.lastDeploy?.result === "rollback";
  const today = days.at(-1);
  const outageToday = Boolean(today && today.checks > 0 && today.up < today.checks);

  return (
    <Shell locale={locale}>
      <div className="flex items-center gap-3 mb-10 p-4 border border-(--border) rounded-sm bg-(--surface)">
        {/* 靜止的點：設計原則「不跳不彈不閃」，不用 ping 動畫 */}
        <span aria-hidden className="inline-flex size-2.5 shrink-0 rounded-full bg-(--accent)" />
        <p className="text-sm font-light text-(--text)">
          {en ? "Running normally" : "目前正常運作"}
          <span className="text-(--muted)">
            {" "}
            {en ? `· up for ${durationTextEn(sum.processUptime)} since this start` : `· 這次啟動已經跑了 ${durationText(sum.processUptime)}`}
            {sum.lastDeploy && (en ? ` · last deployment ${twStamp(sum.lastDeploy.start)}` : ` · 上次部署 ${twStamp(sum.lastDeploy.start)}`)}
          </span>
          {(lastBad || outageToday) && (
            <span className="text-(--warn)">
              {" "}
              {outageToday ? (en ? "· there was an outage today" : "· 今天有中斷過") : en ? "· the last deployment did not go through" : "· 上次部署沒成功"}
            </span>
          )}
        </p>
        <Mascot mood={lastBad || outageToday ? "worried" : "idle"} size={48} className="ml-auto w-10 sm:w-12" />
      </div>

      <Bonsai input={bonsai} locale={locale} />

      <Tiles
        items={[
          [pct(availability(days.slice(-30)), en), en ? "Availability, last 30 days" : "近 30 天可用率"],
          [String(sum.deploys90), en ? `Deployments, last 90 days (${sum.okDeploys90} OK)` : `近 90 天部署（成功 ${sum.okDeploys90}）`],
          [String(sum.rollbacks90), en ? "Failed health check, rolled back" : "健檢沒過、自動退回"],
          [String(sum.autoRestarts90), en ? "Automatic restarts, last 90 days" : "近 90 天自動重啟"],
        ]}
      />

      <section className="mb-12">
        <SectionHeading en={en ? undefined : "Uptime"}>{en ? "Availability · last 90 days" : "可用率 · 近 90 天"}</SectionHeading>
        <UptimeBars days={days} en={en} />
        <div className="flex justify-between text-[11px] text-(--muted) font-mono mt-2">
          <span>{days[0].date}</span>
          <span>{en ? "Today" : "今天"}</span>
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-xs text-(--muted) font-light mt-4">
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-xs bg-(--accent)" /> {en ? "Normal all day" : "全天正常"}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-xs bg-(--warn)" /> {en ? "Had an outage" : "有中斷"}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="size-2.5 rounded-xs bg-(--border)" /> {en ? "No record yet" : "還沒有紀錄"}
          </li>
        </ul>
        <p className="text-xs text-(--muted) font-light mt-3 leading-relaxed">
          {en
            ? `Every 5 minutes the watchdog requests the home page once from the desktop itself and once from the outside network; the site counts as available only if both are fine (maintenance mode is not counted). ${since ? `Every round has been recorded since ${twStamp(since).slice(0, 10)}; ` : "This record has only just started to accumulate; "}earlier logs only recorded anomalies, so the earlier days are grey: it is not that nothing happened, but that there is no data to work out a ratio from. Everything that went wrong is in the incident reports below.`
            : `watchdog 每 5 分鐘從桌機自己跟從外網各打一次首頁，兩邊都正常才算可用（維修模式不計）。${since ? `從 ${twStamp(since).slice(0, 10)} 開始每一輪都記；` : "這份紀錄剛開始累積；"}之前的 log 只記異常，所以更早的日子是灰的——不是沒出事，是沒有可以算比例的資料，出過的事都寫在下面的事故報告裡。`}
        </p>
      </section>

      <section className="mb-12">
        <SectionHeading en={en ? undefined : "Deploys"}>{en ? "Deployments" : "部署紀錄"}</SectionHeading>
        <p className="text-xs text-(--muted) font-light mb-4 leading-relaxed">
          {en
            ? "Pushing to GitHub deploys automatically: it builds into the folder not in use, switches over, runs a health check, and rolls back to the previous version if the check fails."
            : "push 到 GitHub 就自動部署：先 build 到沒在用的那個資料夾，切過去後健檢，沒過就自動退回上一版。"}
          {sum.medianDeploySeconds !== null && (en ? ` Half of the successful deployments in the last 90 days finished within ${sum.medianDeploySeconds} seconds.` : ` 近 90 天成功的部署，一半在 ${sum.medianDeploySeconds} 秒內完成。`)}
        </p>
        <ul className="divide-y divide-(--border) border-y border-(--border)">
          {deploys.slice(0, 12).map((d) => (
            <li key={d.start} className="py-2.5 flex items-baseline justify-between gap-3">
              <time dateTime={d.start} className="text-xs text-(--muted) font-mono">
                {twStamp(d.start)}
              </time>
              <span className="text-[11px] text-(--muted) font-mono">
                {d.seconds !== undefined && (en ? `${d.seconds} s · ` : `${d.seconds} 秒 · `)}
                <span className={d.result === "ok" ? "text-(--accent)" : d.result === "running" ? "" : "text-(--warn)"}>
                  {(en ? DEPLOY_LABEL_EN : DEPLOY_LABEL)[d.result]}
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-12">
        <SectionHeading en={en ? undefined : "Auto recovery"}>{en ? "Automatic restarts" : "自動重啟紀錄"}</SectionHeading>
        <p className="text-xs text-(--muted) font-light mb-4 leading-relaxed">
          {en ? "When the watchdog finds the site not responding it restarts it by itself; when external access is unreachable (Tunnel) it can only email me. The latest 12:" : "watchdog 發現網站沒回應會自己重啟；外網連不到（Tunnel）只能寄信通知我。最近 12 筆："}
        </p>
        {restarts.length === 0 ? (
          <p className="text-sm font-light text-(--muted)">{en ? "No records." : "沒有紀錄。"}</p>
        ) : (
          <ul className="divide-y divide-(--border) border-y border-(--border)">
            {restarts.slice(0, 12).map((r, i) => (
              <li key={`${r.time}-${i}`} className="py-2.5 flex items-baseline justify-between gap-3">
                <time dateTime={r.time} className="text-xs text-(--muted) font-mono shrink-0">
                  {twStamp(r.time)}
                </time>
                <span className="text-[13px] font-light text-(--text) text-right">
                  {(en ? RESTART_LABEL_EN : RESTART_LABEL)[r.kind]}
                  <span className="text-(--muted)"> · {en ? (r.auto ? "recovered automatically" : r.kind === "tunnel" ? "email sent" : "needs a person") : r.auto ? "自動恢復" : r.kind === "tunnel" ? "寄信通知" : "需要人處理"}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <SectionHeading en={en ? undefined : "Incident reports"}>{en ? "Incident reports" : "事故報告"}</SectionHeading>
        <p className="text-xs text-(--muted) font-light mb-6 leading-relaxed">
          {en ? "What has gone wrong, written down as: what happened → how it was found → why → how it was fixed → how to avoid it next time. Some are written up as longer posts." : "出過的事，照「發生什麼 → 怎麼發現 → 為什麼 → 怎麼修 → 之後怎麼避免」記下來。有些寫成了比較長的文章。"}
        </p>
        <div className="space-y-4">
          {incidents.map((inc) => {
            const post = inc.post ? getPostBySlug(inc.post) : undefined;
            const postEn = inc.post ? getPostEnBySlug(inc.post) : undefined; // 有英文版的文章才連英文版
            const e = incidentsEn[inc.id];
            return (
              <details key={inc.id} id={inc.id} className="group border border-(--border) rounded-sm scroll-mt-24">
                <summary className="cursor-pointer list-none p-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="text-[15px] sm:text-sm font-normal text-(--text) group-open:text-(--accent)">{en ? e.title : inc.title}</h3>
                  <span className="text-[11px] text-(--muted) font-mono">
                    {inc.date} · {en ? e.duration : inc.duration}
                  </span>
                </summary>
                <dl className="px-4 pb-4 grid sm:grid-cols-[6rem_1fr] gap-x-4 gap-y-2 text-[14px] sm:text-[13px] leading-relaxed">
                  {(
                    [
                      [en ? "Impact" : "影響", en ? e.impact : inc.impact],
                      [en ? "Detection" : "怎麼發現", en ? e.detection : inc.detection],
                      [en ? "Cause" : "原因", en ? e.cause : inc.cause],
                      [en ? "Fix" : "修法", en ? e.fix : inc.fix],
                      [en ? "Afterwards" : "之後", en ? e.prevention : inc.prevention],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="contents">
                      <dt className="text-(--muted) font-mono text-xs pt-0.5">{k}</dt>
                      <dd className="font-light text-(--text)">{v}</dd>
                    </div>
                  ))}
                </dl>
                {post && (
                  <p className="px-4 pb-4 -mt-1">
                    <Link
                      href={localeHref(locale, `/blog/${post.slug}` as never)}
                      className="text-xs text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent) font-mono"
                    >
                      {en ? (postEn ? `Full post: ${postEn.title} →` : "Full post (in Chinese) →") : `完整文章：${post.title} →`}
                    </Link>
                  </p>
                )}
              </details>
            );
          })}
        </div>
      </section>
    </Shell>
  );
}

// 頁首（標題、說明）是 build 時就畫好的外殼；內容讀即時資料，訪客打開時才串流補進來（Cache Components，TODO C13）
function Shell({ children, locale }: { children: React.ReactNode; locale: Locale }) {
  const en = locale === "en";
  return (
    <PageShell
      locale={locale}
      eyebrow="Status"
      title={en ? "Status" : <DotList items={["維運狀態", "Status"]} />}
      intro={
        <>
          {en
            ? "This site runs on a desktop at my home, with no rented cloud server. How stable it is, how often it is updated, what has gone wrong and how it was fixed are all here. For how the whole thing is put together, see "
            : "這個網站跑在我家的桌機上，沒有租雲端主機。它多穩、多常更新、出過哪些事、怎麼修的，都在這裡。整套怎麼搭起來的看 "}
          <Link href={localeHref(locale, "/colophon")} className="text-(--accent) underline underline-offset-4 decoration-(--border) hover:decoration-(--accent)">
            {en ? "How this site runs" : "本站構造"}
          </Link>
          {en ? "." : "。"}
        </>
      }
    >
      {children}
    </PageShell>
  );
}

export default function StatusView({ locale = "zh-Hant" }: { locale?: Locale }) {
  return (
    <Suspense
      fallback={
        <Shell locale={locale}>
          <LoadingBlock label={locale === "en" ? "Loading operations records…" : "讀取維運紀錄中…"} minHeight={1200} />
        </Shell>
      }
    >
      <StatusContent locale={locale} />
    </Suspense>
  );
}
