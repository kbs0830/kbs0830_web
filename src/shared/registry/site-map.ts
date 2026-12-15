import { GITHUB_URL, HIRE_ENABLED, INSTAGRAM_URL, LINKEDIN_URL, OWNER_NAME, EMAIL } from "@/shared/site/site";
import { isGuideIntent, synonymVariants } from "@/shared/site/search-synonyms";
import { DIRECT_FLIGHT_PAGES, JAPAN_MONTH_PAGES, TOOL_PAGES, WEATHER_CITY_PAGES, TAIWAN_WEATHER_PAGES, type SitePage } from "@/shared/registry/tool-registry";

// 全站頁面索引（2026-11-23，「頁面瀏覽方便程度」）：右上角選單（SiteIndex／PageMenu）跟 Ctrl+K 快速跳轉（QuickJump）共用這一份；
// 頁尾（SiteFooter）2026-11-29 起不列頁面清單，只讀下面的 POLICY_PAGES（說明頁）。
// 新增獨立頁面時加進對應的分組，兩邊就都找得到（還是要另外加進 sitemap.ts）。
// desc 只在快速跳轉裡顯示、也拿來比對關鍵字；不要寫進雷達位置、本名這類不公開的東西。

const HOME_SECTIONS: SitePage[] = [
  { href: "/", zh: "首頁", en: "Home", desc: `${OWNER_NAME} 個人網站首頁` },
  // 順序跟首頁一致（2026-12-07 第二批）：作品、工具（下面）、自介、聯絡。作品、自介是獨立頁（/projects、/about），首頁區塊（#portfolio／#about）是精選／精簡版
  { href: "/projects", zh: "製作物", en: "Work", desc: "作品集：個人專案、課程專題，可用技術標籤篩選" },
  { href: "/about", zh: "自己紹介", en: "About", desc: "關於我、歷程、技能、開発活動、足跡" },
  { href: "/#contact", zh: "連絡先", en: "Contact", desc: "Email、GitHub、LinkedIn" },
  // 小工具總覽：選單裡小工具自己有一整區（TOOL_GROUPS 分組）＋「全部說明 →」，不再放進下面的「本站」欄；這裡留著讓 Ctrl+K 搜得到
  { href: "/tools", zh: "小工具", en: "Tools", desc: "日幣換匯、台灣⇄福岡直飛、福岡穿搭、機場距離、日本消費稅、AI 爬蟲檢查" },
];

// 分組（2026-11-29 健檢後重排，使用者同意）：履歷原本放在「文章」底下、小工具放在「本站」（跟維運狀態、更新紀錄這些網站本身的說明擠在一起）。
// 改成「我」＝關於我的東西＋我寫的東西，「本站」只放網站本身的說明。桌機選單是三欄，維持三組
// labelEn：英文頁選單用的組名（2026-12-01 雙語版）
export const SITE_GROUPS: { label: string; labelEn: string; pages: SitePage[] }[] = [
  {
    label: "我 · Me",
    labelEn: "Me",
    pages: [
      { href: "/blog", zh: "記事", en: "Notes", desc: "技術部落格：真的踩過的坑跟修法" },
      { href: "/resume", zh: "履歷", en: "Resume", desc: "教育、技能、作品、證照" },
      { href: "/now", zh: "近況", en: "Now", desc: "現在在做什麼、在學什麼" },
      { href: "/uses", zh: "開発環境", en: "Uses", desc: "硬體、軟體、工具" },
      { href: "/ask", zh: "問我", en: "Ask", desc: "本地 AI 小助理：問作品、技術，附來源連結" },
      ...(HIRE_ENABLED ? [{ href: "/hire" as const, zh: "接案", en: "Hire", desc: "私有 AI 小助理、網站、影像辨識，每一項都連到做過的作品" }] : []),
    ],
  },
  {
    // 2026-12-03 包 B：原本叫「旅 · Travel」，跟「去日本」工具搞混——這欄是我自己的旅行紀錄（飛過的、住過的、雷達收到的），不是給訪客用的工具
    label: "旅行紀錄 · Travel log",
    labelEn: "Travel log",
    pages: [
      { href: "/travel", zh: "旅行地球", en: "Travel", desc: "搭過的航線跟住過的城市畫在地球上" },
      { href: "/flights", zh: "飛行紀錄", en: "Flights", desc: "航班、機場、航空公司" },
      { href: "/hotels", zh: "住宿紀錄", en: "Hotels", desc: "住過的飯店、會籍" },
      { href: "/airports", zh: "機場時刻表", en: "Airports", desc: "小港、福岡機場即時航班" },
      { href: "/radar", zh: "自家雷達", en: "Radar", desc: "ADS-B 接收器收到的飛機" },
      { href: "/radar/zukan", zh: "機體図鑑", en: "Zukan", desc: "自家雷達收到過的機型，收到過的點亮" },
      { href: "/radar/3d", zh: "3D 立體雷達", en: "3D Radar", desc: "自家雷達的飛機畫成立體航跡：小港跑道、起飛爬升、進場下滑" },
    ],
  },
  {
    label: "本站 · Site",
    labelEn: "This site",
    pages: [
      { href: "/colophon", zh: "本站構造", en: "Colophon", desc: "網站架構、部署方式" },
      { href: "/status", zh: "維運狀態", en: "Status", desc: "可用率、部署紀錄、事故報告" },
      { href: "/stats", zh: "訪客分析", en: "Stats", desc: "流量、來源、裝置" },
      { href: "/changelog", zh: "更新紀錄", en: "Changelog", desc: "新功能上線紀錄" },
      { href: "/developers", zh: "開發者", en: "API & MCP", desc: "公開 JSON API、MCP 伺服器" },
    ],
  },
];

// 說明頁（2026-11-29，使用者：「幫我做網站的隱私權聲明跟各種妳懂得那種很多文字的頁面」）：
// 頁尾最底下一排小字連結（手機也看得到，不用打開選單）＋每頁最下面的「其他說明」＋Ctrl+K。
// /privacy 原本在上面「本站」欄，搬來這裡（頁尾每一頁都有這排，不用列兩次）。
// short：頁尾那排用的短名字；每頁內容都要照程式實際的做法寫，改了收集資料的功能要回來改（見 features/policies/components/PolicyPage.tsx）
export const POLICY_PAGES: (SitePage & { short: string })[] = [
  { href: "/privacy", zh: "隱私權聲明", short: "隱私權", en: "Privacy", desc: "收集什麼、存多久、不收集什麼：訪客統計只存彙總、不記 IP、不用 cookie" },
  { href: "/cookies", zh: "Cookie 與本機儲存", short: "Cookie", en: "Cookies", desc: "網站不設 cookie；瀏覽器裡存的每一個設定、離線快取" },
  { href: "/terms", zh: "使用條款", short: "使用條款", en: "Terms", desc: "內容、即時資料、小工具、AI 回答、公開 API 的使用規則" },
  { href: "/accessibility", zh: "無障礙聲明", short: "無障礙", en: "Accessibility", desc: "鍵盤、螢幕閱讀器、減少動態效果、深色模式、已知的限制" },
  { href: "/license", zh: "授權與版權", short: "授權", en: "License", desc: "文章、程式碼能不能用；字型、程式庫、資料來源的授權" },
  { href: "/ai", zh: "AI 使用說明", short: "AI", en: "AI", desc: "站上哪裡用了 AI、用什麼模型、資料會不會拿去訓練、給 AI 爬蟲的說明" },
  { href: "/security", zh: "安全回報", short: "安全回報", en: "Security", desc: "發現漏洞怎麼回報、範圍、測試規則（security.txt）" },
];

// 小工具名單 2026-12-07 搬到 tool-registry.ts；這裡留 re-export，還沒 rebase 的分支照舊 import 得到（新程式直接從 tool-registry 匯入）
export { ALL_TOOL_PAGES, DIRECT_FLIGHT_PAGES, JAPAN_MONTH_PAGES, TOOL_GROUPS, TOOL_PAGES, WEATHER_CITY_PAGES, TAIWAN_WEATHER_PAGES, toolGroup } from "@/shared/registry/tool-registry";
export type { SitePage, ToolGroup, ToolGroupId } from "@/shared/registry/tool-registry";

/** 快速跳轉的一筆結果（頁面、作品、文章共用） */
export interface JumpItem {
  href: string;
  title: string;
  sub: string;
  /** 只拿來比對，不顯示 */
  keywords?: string;
}

export const OPEN_QUICK_JUMP = "quickjump:open";
/** 快速跳轉 <dialog> 的 id：搜尋按鈕的 commandfor 指向它（Invoker Commands，不用 JS 就能打開） */
export const QUICK_JUMP_ID = "quick-jump";

const pageItem = (p: SitePage): JumpItem => ({ href: p.href, title: p.zh, sub: p.en, keywords: `${p.desc} ${p.href}` });

export const PAGE_ITEMS: JumpItem[] = [...HOME_SECTIONS, ...SITE_GROUPS.flatMap((g) => g.pages), ...TOOL_PAGES, ...WEATHER_CITY_PAGES, ...TAIWAN_WEATHER_PAGES, ...JAPAN_MONTH_PAGES, ...DIRECT_FLIGHT_PAGES, ...POLICY_PAGES].map(pageItem);

/** 多個詞 AND、不分大小寫的「包含」比對；標題開頭符合的排前面 */
export function matchItems(items: JumpItem[], query: string): JumpItem[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return items;
  const scored: { item: JumpItem; score: number }[] = [];
  for (const item of items) {
    const title = item.title.toLowerCase();
    const hay = `${title} ${item.sub} ${item.keywords ?? ""}`.toLowerCase();
    if (!terms.every((t) => hay.includes(t))) continue;
    const score = title.startsWith(terms[0]) ? 0 : title.includes(terms[0]) ? 1 : 2;
    scored.push({ item, score });
  }
  return scored.sort((a, b) => a.score - b.score).map((s) => s.item);
}

/**
 * Ctrl+K 專用的排序（2026-12-10，健檢 P1-15）：跟 matchItems 同一套「全部詞 AND、包含」比對，但分四級——
 * 0 標題開頭、1 標題或英文名包含、2 只有說明／網址等隱藏欄位命中（弱命中）、3 弱命中裡的大量套版頁（每月頁等，用 bulk 判斷）。
 * 有精確標題命中時，弱命中自然排在後面；月份頁不移出索引，只排到弱命中的最後。/tools 頁內搜尋仍用 matchItems，不受影響。
 */
export function rankItems(items: JumpItem[], query: string, isBulk?: (item: JumpItem) => boolean): JumpItem[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return items;
  // 同義詞（2026-12-13，S-13）：原本的字找得到的照舊（0～3 級）排前面；只有同義詞才找得到的接在後面（原字的 1 級與 2 級之間起算：同義詞的名稱命中，贏過原字只有說明命中的弱命中）。表在 shared/site/search-synonyms.ts
  const variants = synonymVariants(query).map((v) => v.split(/\s+/).filter(Boolean));
  const tier = (item: JumpItem, ts: string[]): number => {
    const title = item.title.toLowerCase();
    const strong = `${title} ${item.sub}`.toLowerCase();
    const hay = `${strong} ${item.keywords ?? ""}`.toLowerCase();
    if (!ts.every((t) => hay.includes(t))) return -1;
    return title.startsWith(ts[0]) ? 0 : ts.every((t) => strong.includes(t)) ? 1 : isBulk?.(item) ? 3 : 2;
  };
  const scored: { item: JumpItem; score: number; i: number }[] = [];
  items.forEach((item, i) => {
    let score = tier(item, terms);
    if (score < 0) {
      for (const v of variants) {
        const s = tier(item, v);
        if (s >= 0 && (score < 0 || s + 1.5 < score)) score = s + 1.5;
      }
    }
    if (score >= 0) scored.push({ item, score, i });
  });
  return scored.sort((a, b) => a.score - b.score || a.i - b.i).map((s) => s.item);
}

/**
 * Ctrl+K 頁面區的結果（2026-12-13）：rankItems＋「指南」意圖。打「日本指南」「福岡攻略」「懶人包」這類字時，
 * 把 guide（呼叫端依語言組好的「日本旅行工具」入口，連到 /tools#g-jp-trip）放在第一筆；其他字照 rankItems。
 */
export function searchPages(items: JumpItem[], query: string, isBulk: ((item: JumpItem) => boolean) | undefined, guide: JumpItem): JumpItem[] {
  const ranked = rankItems(items, query, isBulk);
  if (!isGuideIntent(query)) return ranked;
  return [guide, ...ranked.filter((i) => i.href !== guide.href)];
}

/** 每月頁（/tools/japan-month/N）：套版產生的大量頁面，Ctrl+K 弱命中時排最後 */
export const isMonthPage = (item: JumpItem) => item.href.includes("/japan-month/");

// 「找我」一欄（TODO F8，2026-11-26）：外部連結跟 mailto 不是站內 Route，獨立一份；之後 /hire、贊助連結也加在這。
// 原本在頁尾，2026-11-29 頁尾索引拿掉後只剩右上角選單（SiteIndex：首頁 NavBar 抽屜、其他頁 PageMenu）。
export const CONTACT_LINKS: { label: string; en: string; href: string; external?: boolean }[] = [
  // 2026-11-26：跟首頁 Contact 區同一組、同一個順序；API 拿掉（「本站」欄已經有「開發者 · API & MCP」，重複）
  // 信箱 EMAIL 是系統信箱 otemon（使用者 2026-11-30「頁尾跟 JSON-LD 也改 otemon」，之後全站都改成同一個）
  { label: "Email", en: "寫信", href: `mailto:${EMAIL}` },
  { label: "GitHub", en: "kbs0830", href: GITHUB_URL, external: true },
  { label: "LinkedIn", en: "LinkedIn", href: LINKEDIN_URL, external: true },
  { label: "Instagram", en: "IG", href: INSTAGRAM_URL, external: true },
];
