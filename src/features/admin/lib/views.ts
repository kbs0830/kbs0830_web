import "server-only";
import type { Route } from "next";
import type { InboxEntry, ViewModel } from "@/features/admin/components/AdminView";
import { listDrafts } from "@/features/admin/lib/blog-drafts";
import { ALERT_TAGS, DEPLOY_RESULT, MAIL_TAGS, nextReportTimes, readMailState, readWatchdog } from "@/features/admin/lib/data";
import { recentLogins } from "@/features/admin/lib/db";
import { VIA_LABEL } from "@/features/admin/lib/login-log";
import { hostBlocks } from "@/features/admin/lib/host-health";
import { tidyIsoTimes } from "@/features/admin/lib/log-text";
import { readTodo, withoutDetail } from "@/features/admin/lib/todo";
import { readWorkers } from "@scripts/lib/dispatch.js";
import { piHealthLine } from "@/features/admin/lib/pi-health";
import { deploySeries, responseSeries } from "@/features/admin/lib/response-times";
import { readSiteFacts } from "@/features/ops/lib/colophon";
import { readCspCounts, trustedTypesSummary } from "@/features/ops/lib/csp-reports";
import { readLiveKeyTile } from "@/features/ops/lib/live-key";
import { readServerErrors } from "@/features/ops/lib/server-errors";
import { readDeploys, readRestarts } from "@/features/ops/lib/status";
import { presenceCount } from "@/features/stats/lib/presence";
import { buildReport, resolveRange } from "@/features/stats/lib/reports";
import { nf, regionName, twDateTime } from "@/shared/format";

// 真後台各頁的資料（TODO G4 拆層，2026-11-26）：從 data/、logs/、資料庫讀出來，整理成 AdminView 吃的格式。
// 訪客參觀用的範例在 demo-data.ts，格式一樣。這裡的函式要在 await connection() 之後呼叫（讀檔、Date.now）。

// HOST（主機硬體告警，2026-12-02）：寄出的是 warn、「✅ …恢復」是 ok
const alertTone = (tag: string, text = "") => (tag === "FAILED" || tag === "WARN" || (tag === "HOST" && !text.startsWith("✅")) ? "warn" : "ok");

// 總覽頂端「要你處理」（2026-12-11，三家 AI 討論 C6）：進後台第一屏就看到哪些事在等站長，點一下直接到那一頁。
// 只放真的要站長動手的：Claude 留了問題的待辦、等核准的文章、卡住或做完等你看的工人、24 小時內的 warn 告警。
// 全部是 0 時畫面只剩一行「今天沒有要你處理的事」（AdminView 的 Inbox）
const DAY = 86_400_000;
function inboxEntries(now: Date, todos: ReturnType<typeof readTodo>, workers: { name: string; task: string; state: string }[], alerts: { time: string; text: string; tag: string }[]): InboxEntry[] {
  const asked = withoutDetail(todos).filter((t) => t.asked);
  let drafts: { title: string }[] = [];
  try {
    drafts = listDrafts().filter((d) => d.status === "pending");
  } catch {}
  const waiting = workers.filter((w) => w.state === "blocked" || w.state === "review");
  const warns = alerts.filter((a) => alertTone(a.tag, a.text) === "warn" && now.getTime() - Date.parse(a.time) < DAY);
  return [
    { label: "Claude 有問題的待辦", count: asked.length, href: "/admin/todo", items: asked.map((t) => t.title) },
    { label: "等核准的文章", count: drafts.length, href: "/admin/blog", items: drafts.map((d) => d.title) },
    {
      label: "等你看的工人",
      count: waiting.length,
      href: "/admin/workers",
      items: waiting.map((w) => `${w.name}（${w.state === "blocked" ? "卡住要你決定" : "做完等合併"}）`),
    },
    { label: "24 小時內的告警", count: warns.length, href: "/admin/ops", tone: "warn", items: warns.map((a) => tidyIsoTimes(a.text)) },
  ];
}

export function overviewModel(now = new Date(), { inbox = true }: { inbox?: boolean } = {}): ViewModel {
  const facts = readSiteFacts(now.getTime());
  const today = buildReport(resolveRange("day", undefined, now), now);
  const last = readDeploys().find((d) => d.result !== "running");
  const alertLines = readWatchdog().filter((l) => ALERT_TAGS.has(l.tag)).slice(0, 20);
  const alerts = alertLines.slice(0, 5);
  const pi = piHealthLine(now.getTime());
  let logins: ReturnType<typeof recentLogins> = [];
  try {
    logins = recentLogins(8);
  } catch {}
  // 待辦、工人（2026-12-03，總覽「一眼看到最重要的狀態」）：網站、雷達、部署、待辦、告警都在第一屏。資料庫／dispatch.json 都是幾 KB 的小讀取
  const todos = readTodo();
  const needYou = todos.filter((t) => t.needsYou).length;
  const workers = (readWorkers() as { name: string; task: string; state: string }[]).filter((w) => w.state !== "merged");
  const stuck = workers.filter((w) => w.state === "blocked" || w.state === "review").length;
  return {
    // 看板（/admin/wall）不需要，省掉讀草稿資料夾
    inbox: inbox ? inboxEntries(now, todos, workers, alertLines) : undefined,
    tiles: [
      { label: "今天訪客", value: nf.format(today.visitors.cur.sessions), tone: "info" },
      { label: "現在線上", value: nf.format(presenceCount()), tone: "info" },
      {
        label: "上次部署",
        value: last ? DEPLOY_RESULT[last.result] : "—",
        sub: last ? twDateTime(last.start) : undefined,
        tone: !last ? "muted" : last.result === "failed" || last.result === "rollback" ? "warn" : "ok",
      },
      {
        label: "自家雷達",
        value: facts.radar ? (facts.radar.online ? `在線・${facts.radar.aircraftNow} 架` : "離線") : "—",
        sub: pi?.text,
        tone: !facts.radar ? "muted" : facts.radar.online && !pi?.bad ? "ok" : "warn",
      },
      {
        label: "30 天可用率",
        value: facts.uptime30 === null ? "—" : `${(facts.uptime30 * 100).toFixed(2)}%`,
        tone: facts.uptime30 === null ? "muted" : facts.uptime30 >= 0.995 ? "ok" : "warn",
      },
      { label: "待辦", value: `${nf.format(todos.length)} 項`, sub: needYou > 0 ? `${needYou} 項要你處理` : undefined, tone: "info" },
      { label: "工人", value: workers.length > 0 ? `${nf.format(workers.length)} 個進行中` : "沒有", sub: stuck > 0 ? `${stuck} 個等你看` : undefined, tone: workers.length > 0 ? "info" : "muted" },
      // 記憶體移到維運、下一封週報／月報在寄信頁（C6：總覽只留「有沒有事」）
    ],
    blocks: [
      {
        kind: "log",
        title: "最近的告警",
        en: "Alerts",
        rows: alerts.map((a) => ({ time: a.time, text: a.text, tone: alertTone(a.tag, a.text) })),
        empty: "最近沒有告警。",
      },
      {
        kind: "log",
        title: "登入紀錄",
        en: "Logins",
        limit: 4,
        empty: "還沒有紀錄。",
        rows: logins.map((l) => ({
          time: new Date(l.last_at).toISOString(),
          text: [
            VIA_LABEL[l.via],
            l.email,
            l.device,
            l.country ? regionName(l.country) : null,
            `${l.views} 頁`,
            l.first_at !== l.last_at ? `從 ${twDateTime(l.first_at)} 起` : null,
          ]
            .filter(Boolean)
            .join(" · "),
          tone: "ok" as const,
        })),
      },
    ],
  };
}

const KIND = { site: "網站", tunnel: "Tunnel", runner: "Runner" } as const;

// Trusted Types 的「sink ← 程式檔」在手機上只看得到前 25 字左右（390px 實測，來源檔整段被截掉）：
// sink 換短名、chunk 檔名只留前 8 碼（Turbopack 執行環境那支直接寫 turbopack），完整的看 /api/csp-report
const TT_SINK: Record<string, string> = {
  "HTMLScriptElement src": "script.src",
  "ServiceWorkerContainer register": "SW register",
  "Element innerHTML": "innerHTML",
  "Element outerHTML": "outerHTML",
  "Element insertAdjacentHTML": "insertAdjacentHTML",
};
function shortTtLabel(key: string) {
  const [sink, file = ""] = key.split(" ← ");
  const name = file.replace(/^chunks\//, "").replace(/\.js$/, "");
  return `${TT_SINK[sink] ?? sink} ← ${name.startsWith("turbopack-") ? "turbopack" : name.startsWith("/") || name.startsWith("http") ? name : name.slice(0, 8)}`;
}

export function opsModel(): ViewModel {
  const facts = readSiteFacts();
  const deploys = readDeploys().slice(0, 20);
  const restarts = readRestarts().slice(0, 10);
  const alerts = readWatchdog().filter((l) => ALERT_TAGS.has(l.tag)).slice(0, 30);
  const days = Math.floor(facts.processUptime / 86400);
  const resp = responseSeries();
  const tt = trustedTypesSummary(readCspCounts());
  return {
    tiles: [
      { label: "線上 build 槽", value: facts.slot, tone: "info" },
      { label: "這次啟動多久", value: days > 0 ? `${days} 天` : `${Math.round(facts.processUptime / 3600)} 小時` },
      { label: "上次備份", value: facts.lastBackup ? twDateTime(facts.lastBackup) : "—", tone: facts.lastBackup ? "ok" : "warn" },
      { label: "90 天部署／退回", value: `${facts.deploys90}／${facts.rollbacks90}`, tone: facts.rollbacks90 > 0 ? "warn" : "ok" },
      { label: "記憶體", value: `${facts.memoryMB} MB` }, // 從總覽搬過來（C6）
      readLiveKeyTile(), // 直播金鑰（obs-watch 每 5 分鐘檢查 OBS 網址有沒有 k=，2026-12-08）
    ],
    blocks: [
      // 桌機本身的硬體紀錄（2026-12-02，features/admin/lib/host-health.ts）：放最上面，「主機有沒有問題」先看這裡
      ...hostBlocks(),
      // 「是不是越來越慢」（TODO W4）：每天一點，部署花的秒數＋頁面回應 p95
      { kind: "series", title: "部署花的時間（每天中位數）", en: "Deploy seconds", unit: "秒", min: 0, points: deploySeries(readDeploys(), 60) },
      { kind: "series", title: "頁面回應時間 p95", en: "Response p95", unit: "ms", min: 0, warn: 500, points: resp.p95 },
      {
        kind: "log",
        title: "部署",
        en: "Deploys",
        limit: 6,
        rows: deploys.map((d) => ({
          time: d.start,
          text: `${DEPLOY_RESULT[d.result]}${d.seconds !== undefined ? `・${d.seconds} 秒` : ""}`,
          tone: d.result === "failed" || d.result === "rollback" ? "warn" : d.result === "running" ? undefined : "ok",
        })),
      },
      {
        kind: "log",
        title: "重啟紀錄",
        en: "Restarts",
        limit: 5,
        rows: restarts.map((r) => ({ time: r.time, text: `${KIND[r.kind]}・${r.auto ? "watchdog 自動救回" : "要人處理"}`, tone: r.auto ? "ok" : "warn" })),
      },
      {
        kind: "log",
        title: "最近的伺服器錯誤",
        en: "Server errors",
        limit: 5,
        empty: "最近沒有伺服器端錯誤。",
        rows: readServerErrors(20).map((e) => ({ time: e.t, text: `${e.kind} ${e.method} ${e.path}：${e.message}`, tone: "warn" as const })),
      },
      // Trusted Types 只開 report-only（2026-12-01，新技術第五輪 C4）：哪個 sink ← 哪支程式被觸發幾次，決定之後能不能真的開
      {
        kind: "share",
        title: "Trusted Types 違規（只回報）",
        en: "Trusted Types",
        entries: tt.entries.slice(0, 12).map(([k, v]) => [shortTtLabel(k), v]),
        total: tt.total,
        empty: "還沒有回報（只收經過 Cloudflare 的真實訪客）。",
        note: tt.total ? "「sink ← 程式檔」：chunk 檔名換版就變，對回模組的方法在 kbs-integrations parts/04.md。完整清單：/api/csp-report" : undefined,
      },
      {
        kind: "log",
        title: "watchdog 告警",
        en: "Watchdog",
        limit: 6,
        rows: alerts.map((a) => ({ time: a.time, text: a.text, tone: alertTone(a.tag, a.text) })),
      },
    ],
  };
}

export function mailModel(): ViewModel {
  const state = readMailState();
  const next = nextReportTimes();
  const history = readWatchdog()
    .filter((l) => MAIL_TAGS.has(l.tag) || (l.tag === "WARN" && /週報|月報/.test(l.text)))
    .slice(0, 20);
  return {
    tiles: [
      { label: "最後寄出的週報", value: state?.week ?? "—", tone: state?.week ? "ok" : "muted" },
      { label: "最後寄出的月報", value: state?.month ?? "—", tone: state?.month ? "ok" : "muted" },
      { label: "下一封週報", value: twDateTime(next.week), tone: "info" },
      { label: "下一封月報", value: twDateTime(next.month), tone: "info" },
    ],
    blocks: [
      {
        kind: "log",
        title: "寄送紀錄",
        en: "History",
        limit: 8,
        rows: history.map((h) => ({ time: h.time, text: h.text, tone: h.tag === "WARN" ? "warn" : "ok" })),
      },
    ],
  };
}

const RAW: Record<string, string> = { browser: "瀏覽器", ai: "AI 爬蟲", search: "搜尋引擎", bot: "其他機器人" };

export function trafficModel(now = new Date()): ViewModel {
  const r = buildReport(resolveRange("week", undefined, now), now);
  const rawEntries: [string, number][] = r.raw ? Object.entries(RAW).map(([k, name]) => [name, r.raw!.cur[k] ?? 0]) : [];
  const rawTotal = rawEntries.reduce((n, [, v]) => n + v, 0);
  const blocks: ViewModel["blocks"] = [];
  if (r.raw) {
    blocks.push({
      kind: "share",
      title: "誰在打網站",
      en: "Raw traffic",
      entries: rawEntries,
      total: rawTotal,
      note: r.raw.names.length ? `機器人前幾名：${r.raw.names.slice(0, 8).map(([n, v]) => `${n} ${nf.format(v)}`).join("、")}` : undefined,
    });
  }
  // 熱門頁面、來源只留在報表（C10，2026-12-11：三頁不合併，只去掉重複的區塊）——報表可以切日／週／月、看前後一期
  blocks.push({
    kind: "link",
    title: "熱門頁面、來源",
    en: "Pages & referrers",
    text: "真人看了哪些頁、從哪裡來，在報表的「真人訪客」段（可以切日報／週報／月報）。",
    href: "/admin/reports?p=week#rep-visitors" as Route,
    cta: "看報表 →",
  });
  if (r.notFound && r.notFound.paths.length > 0) {
    blocks.push({
      kind: "share",
      title: "404 網址",
      en: "Not found",
      entries: r.notFound.paths.slice(0, 15),
      total: r.notFound.total,
      note: `其中掃描器（找 .env、wp-admin 這類）${nf.format(r.notFound.scanners)} 次。`,
    });
  }
  return {
    tiles: [
      { label: "真人造訪", value: nf.format(r.visitors.cur.sessions), tone: "info" },
      { label: "瀏覽頁數", value: nf.format(r.visitors.cur.views), tone: "info" },
      { label: "全部請求（含機器人）", value: nf.format(rawTotal) },
      { label: "404", value: nf.format(r.notFound?.total ?? 0), tone: (r.notFound?.total ?? 0) > 0 ? "warn" : "ok" },
    ],
    blocks,
  };
}
