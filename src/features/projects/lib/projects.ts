import type { Route } from "next";
// 作品內容一個作品一個檔：./entries/<slug>.ts（2026-12-09 拆檔，腳本已刪、看 git 歷史）；下面的陣列只決定順序。
import foodlensAdvisor from "./entries/foodlens-advisor.ts";
import ticketingSystem from "./entries/ticketing-system.ts";
import frcRobot from "./entries/frc-robot.ts";
import autoFollowingRobot from "./entries/auto-following-robot.ts";
import kbs0830Web from "./entries/kbs0830-web.ts";
import fr24Receiver from "./entries/fr24-receiver.ts";
import signalforge from "./entries/signalforge.ts";
import electionMap from "./entries/election-map.ts";
import yenRateAnalyzer from "./entries/yen-rate-analyzer.ts";
import expenseTracker from "./entries/expense-tracker.ts";
import lukouPailei from "./entries/lukou-pailei.ts";
import aqiClassification from "./entries/aqi-classification.ts";
import sqlAnalysis from "./entries/sql-analysis.ts";
import churnPreprocessing from "./entries/churn-preprocessing.ts";
import maBacktest from "./entries/ma-backtest.ts";
import school from "./entries/school.ts";
import trashCollector from "./entries/trash-collector.ts";
import vocationalRecords from "./entries/vocational-records.ts";

interface ProjectDetailSection {
  heading: string;
  headingEn?: string;
  body: string[];
  /** 這段相關的站內頁面（例：課程 → 那門課的期末專題作品頁），列在條列下面 */
  links?: { href: Route; label: string }[];
  /** 這段的附圖（2026-11-25：FRC 休士頓世界賽照片、卡皮巴拉餐飲中心的三種版面），放在條列下面 */
  images?: { src: string; alt: string; caption?: string; width: number; height: number }[];
  /** 作品頁 case study 版型（2026-12-01 改版）這段放在哪一大段：不寫＝「做法」；寫 "result"＝放進「結果」。
   *  只是歸位、不改內容。英文版（features/projects/lib/en/projects.ts）同一個位置的段落跟著這裡走 */
  part?: "result";
  /** 這段的附圖（Mermaid，2026-12-08 多張圖）：放在段落標題下、條列之前，作品頁自動編「圖 N」。
   *  跟 architectureDiagram 一樣部署前由 scripts/render-diagrams.mjs 預先畫成 SVG；內容要對得上 repo 裡真的程式，不要編造 */
  diagram?: ProjectDiagram;
}

/** 作品頁的一張圖：title＝圖的標題（例：「部署流程（scripts/deploy.ps1）」）、caption＝圖說（怎麼讀這張圖）、chart＝Mermaid 原始碼 */
export interface ProjectDiagram {
  title: string;
  caption?: string;
  chart: string;
}

/** 案例段落（TODO B9，2026-11-25）：背景 → 角色 → 關鍵決定（做了什麼＋為什麼）→ 取捨 → 成果。只寫查得到的事實 */
export interface CaseStudy {
  problem: string;
  role?: string;
  decisions: { what: string; why: string }[];
  tradeoffs?: string[];
  results: string[];
  /** 學到的（2026-12-01 作品頁改版預留）：只放使用者自己說過、或報告／紀錄裡寫得出來的心得，沒有就不寫，作品頁那一大段就不出現 */
  lessons?: string[];
}

export interface ProjectDetail {
  intro: string;
  caseStudy?: CaseStudy;
  sections: ProjectDetailSection[];
  context?: string; // 課程/團隊背景等補充說明，不含第三方姓名
  architectureDiagram?: string; // Mermaid flowchart 語法，內容須對應 sections 裡已經寫的真實架構，不要編造新細節
  /** 架構圖的圖說（可不寫）。其他圖放在各段落的 diagram */
  architectureCaption?: string;
}

/** 一份 detail 裡全部的 Mermaid 原始碼（架構圖＋各段落的圖）：scripts/render-diagrams.mjs 預先渲染、測試檢查用 */
export function detailCharts(d: ProjectDetail): string[] {
  return [d.architectureDiagram, ...d.sections.map((s) => s.diagram?.chart)].filter((c): c is string => !!c);
}

export interface Project {
  slug: string;
  title: string;
  titleJa: string;
  titleZh: string;
  description: string;
  descriptionZh: string;
  tags: string[];
  github?: string;
  /** 沒有 GitHub／Demo 的作品，在原本放 GitHub 連結的位置改顯示這句（中文）；英文頁用 sourceNoteEn */
  sourceNote?: string;
  sourceNoteEn?: string;
  highlight: string;
  highlightZh: string;
  status: "完成" | "製作中" | "學習記錄" | "課程專題";
  isPersonal?: boolean;
  /** 整個作品先隱藏：頁面 404、不進作品集／sitemap／API（資料留著，拿掉這行就恢復） */
  hidden?: boolean;
  /** 隱藏的作品，舊網址 308 轉去哪（有提到它的頁面）；不寫就是 404。redirect 由 next.config.ts 從這裡產生，恢復顯示（拿掉 hidden）就自動消失 */
  hiddenRedirect?: string;
  /** 有作品頁，但不列在首頁作品集、終端機、Ctrl+K（只從別的頁面連過去） */
  unlisted?: boolean;
  /** 卡片跟作品頁頂端的圖。2026-11-29 起統一用 public/image/projects/cover/*.webp：1600×900 透明畫布、
   *  中間 1376×774 圓角小視窗（截圖裁成 16:9），留白透明＝露出卡片的 --surface，深色模式自動換底。
   *  用 scripts/frame-project-covers.py 產生；新增作品照同樣做法，不要直接放原始截圖。
   *  卡片上如果 features/projects/lib/project-covers.ts 有這個 slug 的手繪示意圖，卡片改用示意圖，這張只在作品頁顯示 */
  image?: string;
  /** 深色模式用的封面（同一個畫面、深色主題重拍，同樣 1600×900 透明畫布）。有填就同時輸出兩張 <Image>，用 CSS（data-theme）切換，不用 JS 判斷主題 */
  imageDark?: string;
  /** 圖不是截圖時寫清楚是什麼（示意圖、封面）；沒寫就用「○○ 截圖」 */
  imageAlt?: string;
  /** 手機作品卡片左邊的小圖示（2026-11-25 使用者：「換簡易版的」「先畫，畫不出來再用 emoji」，截圖點進作品頁才看）。
   *  thumb＝畫好的 480×480 圖示（public/image/projects/icons/，暖白底＋米色線＋靛藍），沒有才用 icon 的 emoji。
   *  換圖要換檔名：同網址會被 next/image 跟 Cloudflare 快取住舊圖（FR24 雷達圓盤就卡過） */
  thumb?: string;
  icon: string;
  /** 站內的即時展示（例：雷達 → /flights#radar），詳細頁顯示成連結 */
  live?: { href: Route; label: string };
  /** 作品頁上的即時資料區塊（TODO D2／D5：課程作品的「線上版」，資料由伺服器抓外部 API） */
  liveWidget?: "jpy-rate" | "air-quality";
  /** 作品頁摘要卡的「期間」（2026-12-01 改版）：只寫查得到出處的（about.ts 時間軸、git 紀錄、報告），查不到就不寫、摘要卡那一列不出現 */
  period?: { zh: string; en: string };
  /** 有寫到這個作品的部落格文章 slug（content/blog/<slug>.mdx），列在作品頁最後。要真的在講這個作品，只拿它當網址範例的不算 */
  relatedPosts?: string[];
  detail?: ProjectDetail;
}

const allProjects: Project[] = [
  foodlensAdvisor,
  ticketingSystem,
  frcRobot,
  autoFollowingRobot,
  kbs0830Web,
  fr24Receiver,
  electionMap,
  signalforge, // 2026-12-17：最新的課程專題，排在課程專題區第一個（個人專案區照舊）
  yenRateAnalyzer,
  expenseTracker,
  lukouPailei,
  aqiClassification,
  sqlAnalysis,
  churnPreprocessing,
  maBacktest,
  school,
  trashCollector,
  vocationalRecords,
];

export const projects = allProjects.filter((p) => !p.hidden);

/** 隱藏作品的舊網址轉址表（給 next.config.ts 的 redirects()；TODO R1） */
export const hiddenProjectRedirects = allProjects
  .filter((p) => p.hidden && p.hiddenRedirect)
  .map((p) => ({ source: `/projects/${p.slug}`, destination: p.hiddenRedirect as string, permanent: true }));
/** 首頁作品集、終端機、Ctrl+K 用：不含 unlisted */
export const listedProjects = projects.filter((p) => !p.unlisted);
export const personalProjects = listedProjects.filter((p) => p.isPersonal);
export const courseProjects = listedProjects.filter((p) => !p.isPersonal);

// 技能 ↔ 作品互連（2026-11-09）：About 的技能名稱對到作品 tag（技能常帶版本號，例如「Next.js 16」→「Next.js」）。
const projectTags = new Set(projects.flatMap((p) => p.tags));
const tagCounts = new Map<string, number>();
for (const t of projects.flatMap((p) => p.tags)) tagCounts.set(t, (tagCounts.get(t) ?? 0) + 1);

/** 技能名稱 → 作品 tag；沒有作品用到就回 undefined */
export function tagForSkill(name: string): string | undefined {
  const candidates = [name, name.replace(/\s+v?\d+(\s.*)?$/, ""), name.replace(/\s+(API|Web)$/, "")];
  return candidates.find((c) => projectTags.has(c));
}

/** 這個 tag 有幾個作品用到 */
export function projectCountForTag(tag: string): number {
  return tagCounts.get(tag) ?? 0;
}
