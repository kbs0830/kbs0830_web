import "server-only";
import { dataFile, readJsonFile } from "@/shared/server/data-file";

// /api/csp-report 收到的違規（data/csp-reports.json）：「指令 被擋的東西 @ 頁面 → 次數」。
// route 負責寫、後台 /admin/ops 讀 Trusted Types 那幾筆（2026-12-01，新技術第五輪 C4）。

export const cspReportFile = () => dataFile("CSP_REPORT_FILE", "csp-reports.json");

export type CspCounts = Record<string, number>;

export const readCspCounts = (): CspCounts => readJsonFile<CspCounts>(cspReportFile()) ?? {};

/** Trusted Types 的指令名（只放在 Content-Security-Policy-Report-Only，見 next.config.ts） */
export const TT_DIRECTIVE = "require-trusted-types-for";

/** blocked-uri 只留到網域（inline／eval／data 這種關鍵字原樣保留） */
function blockedSource(uri: string): string {
  if (!uri) return "(none)";
  try {
    const u = new URL(uri);
    return u.protocol === "http:" || u.protocol === "https:" ? u.origin : `${u.protocol}`;
  } catch {
    return uri.slice(0, 40);
  }
}

/**
 * 觸發違規的程式檔：同網域只留路徑（/_next/static/chunks/ 縮成 chunks/），外部只留網域。
 * chunk 檔名帶雜湊、換版就變——同一版裡對得回是哪個模組就好（對法見 kbs-integrations parts/04.md）
 */
function sourceFile(uri: string): string {
  if (!uri) return "(inline)";
  try {
    const u = new URL(uri);
    if (u.protocol !== "http:" && u.protocol !== "https:") return u.protocol;
    if (u.hostname !== "kbs0830.com" && u.hostname !== "www.kbs0830.com" && u.hostname !== "localhost" && u.hostname !== "127.0.0.1") {
      return u.origin;
    }
    return u.pathname.replace(/^\/_next\/static\/chunks\//, "chunks/").slice(0, 80);
  } catch {
    return uri.slice(0, 40);
  }
}

/**
 * Trusted Types 的 script-sample 長這樣：`Element innerHTML|<svg …`、`HTMLScriptElement src|https://…`、`eval|…`。
 * 「|」後面是被塞進去的內容（可能有頁面資料）：只留前面的 sink 名稱
 */
function ttSink(sample: string): string {
  const sink = sample.split("|")[0].trim();
  return sink ? sink.slice(0, 50) : "?";
}

export type ParsedReport = { directive: string; blocked: string; page: string };

/** 舊格式（report-uri：{"csp-report": {...}}）跟新格式（Reporting API：[{type, body}]）都收 */
export function parseCspReports(json: unknown): ParsedReport[] {
  const items = Array.isArray(json) ? json.map((r: { body?: unknown } | null) => r?.body) : [(json as { "csp-report"?: unknown })?.["csp-report"]];
  return items
    .filter((r): r is Record<string, string> => !!r && typeof r === "object")
    .map((r) => {
      const directive = String(r["effective-directive"] ?? r.effectiveDirective ?? r["violated-directive"] ?? "?").split(" ")[0].slice(0, 40);
      // Trusted Types：blocked-uri 一律是 "trusted-types-sink"，沒資訊 → 改記「哪個 sink ← 哪支程式」
      const blocked =
        directive === TT_DIRECTIVE
          ? `${ttSink(String(r["script-sample"] ?? r.sample ?? ""))} ← ${sourceFile(String(r["source-file"] ?? r.sourceFile ?? ""))}`
          : blockedSource(String(r["blocked-uri"] ?? r.blockedURL ?? ""));
      let page = "?";
      try {
        page = new URL(String(r["document-uri"] ?? r.documentURL ?? "")).pathname.replace(/^\/(en\/)?(projects|blog)\/[^/]+$/, "/$1$2/slug");
      } catch {}
      return { directive, blocked, page: page.slice(0, 60) };
    });
}

export const cspKey = (r: ParsedReport) => `${r.directive} ${r.blocked} @ ${r.page}`;

/** Trusted Types 違規照「sink ← 來源檔」加總（不分頁面），次數多的在前；也回傳各自出現在哪幾頁 */
export function trustedTypesSummary(counts: CspCounts) {
  const bySource = new Map<string, { count: number; pages: Set<string> }>();
  const prefix = `${TT_DIRECTIVE} `;
  for (const [key, n] of Object.entries(counts)) {
    if (!key.startsWith(prefix)) continue;
    const at = key.lastIndexOf(" @ ");
    const source = key.slice(prefix.length, at < 0 ? undefined : at);
    const page = at < 0 ? "?" : key.slice(at + 3);
    const row = bySource.get(source) ?? { count: 0, pages: new Set<string>() };
    row.count += n;
    row.pages.add(page);
    bySource.set(source, row);
  }
  const entries = [...bySource].toSorted((a, b) => b[1].count - a[1].count);
  return {
    total: entries.reduce((n, [, v]) => n + v.count, 0),
    entries: entries.map(([source, v]) => [source, v.count] as [string, number]),
    pages: Object.fromEntries(entries.map(([source, v]) => [source, [...v.pages].toSorted()])),
  };
}
