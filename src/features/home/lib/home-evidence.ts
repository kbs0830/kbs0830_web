import "server-only";
import type { Route } from "next";
import { hasEnglish, type Locale } from "@/shared/i18n/config";
import { TOOL_PAGES } from "@/shared/registry/tool-registry";
import { TOOL_EN } from "@/shared/registry/tool-en";
import { TOOL_JA } from "@/shared/registry/tool-ja";
import { listedProjects } from "@/features/projects/lib/projects";
import { getAllPosts } from "@/features/blog/lib/blog";
import { getAllPostsEn } from "@/features/blog/lib/blog-en";
import { apiRadar } from "@/features/radar/lib/radar-api";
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
  const tools = ja ? TOOL_JA.length : en ? TOOL_PAGES.filter((t) => hasEnglish(t.href) && !!TOOL_EN[t.href]).length : TOOL_PAGES.length;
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
  try {
    const r = apiRadar(now);
    if (r.configured) {
      radarToday = r.today.unique;
      radarOnline = r.online;
    }
  } catch {
    radarToday = null;
  }
  return { deployedAt, radarToday, radarOnline, now };
}
