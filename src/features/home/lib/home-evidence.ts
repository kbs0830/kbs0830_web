import "server-only";
import type { Route } from "next";
import type { Locale } from "@/shared/i18n/config";
import { toolCardCount } from "@/features/tool-catalog/lib/tool-cards";
import { TOOL_JA } from "@/shared/registry/tool-ja";
import { listedProjects } from "@/features/projects/lib/projects";
import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";
import { apiRadar, radarLive, radarTotal } from "@/features/radar/lib/radar-api";
import { readDeploys } from "@/features/ops/lib/status";
import { localeHref } from "@/shared/i18n/config";

// 首頁 Hero 的「即時證據列」（2026-12-08 首頁大改版第二輪，使用者選「左對齊＋證據列」）：
//   稼働中 · 上次部署 N 分鐘前／雷達今天收到 N 架／15 作品 · 36 工具 · 99 篇
// 數字全部從現有資料算，不寫死。作品、工具、文章數是 build 時就知道的（靜態外殼直接帶），
// 部署時間、雷達架次是即時的（HeroEvidence 在 "use cache"＋cacheLife("minutes") 裡讀，首頁維持靜態；理由見該檔開頭）。
// 雷達只給架數，不給位置；部署只給時間，不給 log 內容。

export type EvidenceCount = { n: number; label: string; href: Route; track: string };

/** 作品／工具／文章數：各語言連到各自的總覽，數字是該總覽實際列出的數量 */
export function evidenceCounts(locale: Locale): EvidenceCount[] {
  const en = locale === "en";
  const ja = locale === "ja";
  const tools = ja ? TOOL_JA.length : toolCardCount(en ? "en" : "zh-Hant");
  // 日文作品頁還沒有：連到英文作品一覽（跟 JaHome 的作品連結一樣）。
  // 分開寫不用三元：「字面路徑 ? : localeHref()」在 next build 的 tsc 會報 TS2590（typedRoutes 的 Route 聯集太大）
  let projectsHref: Route = "/en/projects";
  if (!ja) projectsHref = localeHref(locale, "/projects");
  const out: EvidenceCount[] = [
    { n: listedProjects.length, label: ja ? "作品" : en ? "projects" : "作品", href: projectsHref, track: "hero-proof-projects" },
    { n: tools, label: ja ? "ツール" : en ? "tools" : "工具", href: ja ? "/ja/tools" : en ? "/en/tools" : "/tools", track: "hero-proof-tools" },
  ];
  // 文章：日文沒有；英文只算有英文版的
  if (!ja) out.push({ n: (en ? getAllPostsEn() : getAllPosts()).length, label: en ? "notes" : "篇", href: en ? "/en/blog" : "/blog", track: "hero-proof-blog" });
  return out;
}

export type EvidenceLive = {
  /** 上次成功部署結束的時間（ms）；log 讀不到是 null */
  deployedAt: number | null;
  /** 雷達今天收到幾架（不重複）；沒設定／讀不到是 null */
  radarToday: number | null;
  radarOnline: boolean;
  /** 雷達累積收到幾架次（永不歸零，跟 /radar 同一份）與起算日 "YYYY-MM-DD"；讀不到是 null（只有架數與日期，沒有位置） */
  radarTotal: number | null;
  radarSince: string | null;
  /** 近 7 天每小時「最多同時幾架」的平均（0～23 時，台灣時間；沒資料的時段 null）。整個讀不到是 null */
  radarHours: (number | null)[] | null;
  /** 最後一次收到飛機的時間（ms，只有時間、沒有位置）；沒有是 null */
  radarLastAt: number | null;
  now: number;
};

/** 即時那兩格。要在 "use cache" 裡呼叫（Date.now 在快取範圍內才合法），任何一個來源壞了就給 null，不讓整列掛掉 */
export function loadEvidenceLive(): EvidenceLive {
  const now = Date.now();
  let deployedAt: number | null = null;
  try {
    const last = readDeploys().find((d) => d.result === "ok");
    if (last) deployedAt = new Date(last.start).getTime() + (last.seconds ?? 0) * 1000;
    if (deployedAt !== null && !Number.isFinite(deployedAt)) deployedAt = null;
  } catch {
    deployedAt = null;
  }
  let radarToday: number | null = null;
  let radarOnline = false;
  let radarLastAt: number | null = null;
  try {
    const r = apiRadar(now);
    if (r.configured) {
      radarToday = r.today.unique;
      radarOnline = r.online;
      const last = r.lastAircraftAt ? Date.parse(r.lastAircraftAt) : NaN;
      radarLastAt = Number.isFinite(last) ? last : null;
    }
  } catch {
    radarToday = null;
  }
  let radarHours: (number | null)[] | null = null;
  try {
    const h = radarLive(now)?.hours;
    radarHours = Array.isArray(h) && h.length === 24 ? h : null;
  } catch {
    radarHours = null;
  }
  let total: number | null = null;
  let since: string | null = null;
  try {
    const t = radarTotal();
    if (t) {
      total = t.unique;
      since = t.from;
    }
  } catch {
    total = null;
  }
  return { deployedAt, radarToday, radarOnline, radarTotal: total, radarSince: since, radarHours, radarLastAt, now };
}

// ── 第一屏底部的 6 格入口列（2026-12-14 八方討論共識 2：「站的招牌」）──
// 製作物／旅行工具／記事／雷達／問 AI／API·MCP，每格直接連到該頁。**靜態**：數字是 build 時的（跟上面 evidenceCounts 同一份），
// 不即時抓——即時數字只留 Hero 右欄的狀態卡（6 方選靜態：計器盤多個即時數字故障面大、跟狀態卡重複）。
export type HeroEntry = { key: string; label: string; value: string; unit?: string; href: Route; hrefLang?: "en"; live?: boolean };

export function heroEntries(locale: Locale): HeroEntry[] {
  const en = locale === "en";
  const ja = locale === "ja";
  const [projects, tools] = evidenceCounts(locale);
  // 日文：記事は英語版へ（日本語の記事はない）
  const posts = (ja || en ? getAllPostsEn() : getAllPosts()).length;
  const L = (zh: string, e: string, j: string) => (ja ? j : en ? e : zh);
  // 三元會 TS2590（Route 聯集太大，見上面 evidenceCounts），用 if
  function zhOr(zh: Route, other: Route): Route {
    if (en || ja) return other;
    return zh;
  }
  return [
    { key: "projects", label: L("製作物", "Projects", "製作物"), value: String(projects.n), unit: L("件", "", "件"), href: projects.href, hrefLang: ja ? "en" : undefined },
    { key: "tools", label: L("旅行工具", "Travel tools", "旅行ツール"), value: String(tools.n), unit: L("個", "", "個"), href: tools.href },
    { key: "blog", label: L("記事", "Notes", "記事（英語）"), value: String(posts), unit: L("篇", "", "本"), href: zhOr("/blog", "/en/blog"), hrefLang: ja ? "en" : undefined },
    { key: "radar", label: L("自家雷達", "Home radar", "自宅レーダー"), value: "Live", href: zhOr("/radar", "/en/radar"), hrefLang: ja ? "en" : undefined, live: true },
    { key: "ask", label: L("問 AI", "Ask the AI", "AI に聞く（英語）"), value: "Ask", href: zhOr("/ask", "/en/ask"), hrefLang: ja ? "en" : undefined },
    { key: "api", label: L("開放 API", "Open API", "公開 API（英語）"), value: "API·MCP", href: zhOr("/developers", "/en/developers"), hrefLang: ja ? "en" : undefined },
  ];
}
