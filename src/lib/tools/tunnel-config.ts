// Cloudflare Tunnel config.yml 檢查（2026-11-30）。只看「本機管理」的設定檔（~/.cloudflared/config.yml）。
// 檢查規則只用 Cloudflare 官方「Configuration file」頁（2026-11-10 版）明確寫到的：
//   - 有 ingress 規則的設定檔「必須以 catch-all 規則收尾」（沒有 hostname 也沒有 path，例：- service: http_status:404）
//   - 萬用字元只支援開頭（*.example.com），不支援中間（test.*.example.com）
//   - 頂層 warp-routing：cloudflared 2023.9.0 起不再支援、會出設定警告
//   - 官方提供 `cloudflared tunnel ingress validate`（檢查規則合不合法）、`cloudflared tunnel ingress rule <URL>`（看網址會比對到第幾條）
// 官方頁沒有明說的（先符合者優先、缺 catch-all 的後果、service 一定要寫協定）只給「提醒」，不當成錯誤。
// 這裡不是完整的 YAML 解析：只認得 tunnel／credentials-file／ingress 清單這幾種常見寫法，其他縮排花樣可能被略過。

export interface IngressRule {
  hostname?: string;
  path?: string;
  service?: string;
  /** 1-based 行號 */
  line: number;
}
export interface ParsedConfig {
  top: Record<string, string>;
  hasIngress: boolean;
  rules: IngressRule[];
}
export type IssueLevel = "error" | "warn" | "info";
export interface Issue {
  level: IssueLevel;
  text: string;
  line?: number;
}

const unquote = (v: string) => v.trim().replace(/^(["'])(.*)\1$/, "$2");
const stripComment = (l: string) => l.replace(/\s+#.*$/, "").replace(/^\s*#.*$/, "");

export function parseTunnelConfig(text: string): ParsedConfig {
  const top: Record<string, string> = {};
  const rules: IngressRule[] = [];
  let hasIngress = false;
  let inIngress = false;
  let cur: IngressRule | null = null;
  const lines = text.split(/\r?\n/);
  lines.forEach((raw, i) => {
    const line = stripComment(raw);
    if (!line.trim()) return;
    const indent = line.length - line.trimStart().length;
    if (indent === 0 && !line.startsWith("-")) {
      const m = /^([\w-]+)\s*:\s*(.*)$/.exec(line);
      if (!m) return;
      inIngress = m[1] === "ingress";
      if (inIngress) hasIngress = true;
      else top[m[1]] = unquote(m[2]);
      cur = null;
      return;
    }
    if (!inIngress) return;
    const t = line.trim();
    if (t.startsWith("-")) {
      cur = { line: i + 1 };
      rules.push(cur);
      const rest = t.slice(1).trim();
      if (rest) assign(cur, rest);
    } else if (cur && indent > 0) {
      // 只認 hostname／path／service；originRequest 底下的其他設定不管（assign 對不認得的 key 什麼都不做）
      assign(cur, t);
    }
  });
  return { top, hasIngress, rules };
}

function assign(rule: IngressRule, kv: string) {
  const m = /^(hostname|path|service)\s*:\s*(.*)$/.exec(kv);
  if (m) rule[m[1] as "hostname" | "path" | "service"] = unquote(m[2]);
}

const isCatchAll = (r: IngressRule) => !r.hostname && !r.path;
/** "*.example.com" 會蓋到 "a.example.com"、"a.b.example.com"？官方範例只寫第一種，這裡只比一層 */
const wildcardCovers = (wild: string, host: string) => wild.startsWith("*.") && host.endsWith(wild.slice(1)) && host !== wild;

// lang：英文版（2026-12-02）的訊息語言，預設中文；兩種語言用 t(中文, 英文) 並排寫，判斷邏輯同一份
export function checkTunnelConfig(cfg: ParsedConfig, lang: "zh" | "en" = "zh"): Issue[] {
  const out: Issue[] = [];
  const t = (zh: string, en: string) => (lang === "en" ? en : zh);
  const add = (level: IssueLevel, text: string, line?: number) => out.push({ level, text, line });

  if (!cfg.hasIngress) {
    add("info", t("沒有 ingress：用 Cloudflare 儀表板（遠端管理）建的 tunnel，路由設定在雲端，不看這份檔案。", "No ingress: for a tunnel created in the Cloudflare dashboard (remotely managed) the routes live in the cloud and this file isn't used."));
  } else if (cfg.rules.length === 0) {
    add("error", t("ingress 底下沒有規則。至少要有一條 catch-all，例如「- service: http_status:404」。", "There are no rules under ingress. You need at least a catch-all, for example \"- service: http_status:404\"."));
  }

  if ("warp-routing" in cfg.top) add("warn", t("頂層的 warp-routing：官方說 cloudflared 2023.9.0 起不再支援，會出設定警告。", "Top-level warp-routing: per Cloudflare, cloudflared no longer supports it from 2023.9.0 and warns about it."));
  if (cfg.hasIngress && !cfg.top.tunnel) add("info", t("沒有 tunnel: 欄位（tunnel ID 或名稱）。用 `cloudflared tunnel run <名稱>` 帶名稱就不用寫。", "No tunnel: field (tunnel ID or name). You can omit it if you pass the name with `cloudflared tunnel run <name>`."));
  if (cfg.hasIngress && !cfg.top["credentials-file"]) add("info", t("沒有 credentials-file: 欄位。本機管理的 tunnel 通常要指到憑證 JSON；用 token 啟動的不用。", "No credentials-file: field. A locally managed tunnel normally points to its credentials JSON; one started with a token doesn't need it."));

  const { rules } = cfg;
  rules.forEach((r, i) => {
    if (!r.service) add("error", t(`第 ${i + 1} 條規則沒有 service。`, `Rule ${i + 1} has no service.`), r.line);
    if (r.hostname) {
      if (/:\/\//.test(r.hostname) || r.hostname.includes("/")) add("error", t(`hostname「${r.hostname}」只能寫網域（不要加 https:// 或路徑）；路徑請寫在 path。`, `hostname "${r.hostname}" must be a bare domain (no https:// or path); put the path in path.`), r.line);
      const star = r.hostname.indexOf("*");
      if (star > 0 || (star === 0 && !r.hostname.startsWith("*."))) add("error", t(`hostname「${r.hostname}」：萬用字元只支援開頭的 *.example.com，不支援寫在中間。`, `hostname "${r.hostname}": wildcards are only supported at the start (*.example.com), not in the middle.`), r.line);
      else if (r.hostname.lastIndexOf("*") > 0) add("error", t(`hostname「${r.hostname}」有多個 *，只支援開頭一個。`, `hostname "${r.hostname}" has more than one *; only a single leading one is supported.`), r.line);
    }
    if (r.service) {
      const hs = /^http_status:(.*)$/.exec(r.service);
      if (hs && !/^[1-5]\d\d$/.test(hs[1])) add("error", t(`service「${r.service}」：http_status 後面要是 3 位數的狀態碼（例如 http_status:404）。`, `service "${r.service}": http_status must be followed by a 3-digit status code (for example http_status:404).`), r.line);
      else if (!hs && r.service !== "hello_world" && !/^([a-z][a-z0-9+.-]*:\/\/|unix(\+tls)?:)/i.test(r.service))
        add("info", t(`service「${r.service}」沒有協定開頭。官方範例大多寫成 http://localhost:3000，寫清楚比較不會被誤會。`, `service "${r.service}" has no protocol prefix. Cloudflare's examples mostly use http://localhost:3000; being explicit avoids confusion.`), r.line);
    }
    if (isCatchAll(r) && i < rules.length - 1) add("error", t(`第 ${i + 1} 條是 catch-all（沒有 hostname 也沒有 path），但後面還有 ${rules.length - 1 - i} 條規則：catch-all 要放在最後。`, `Rule ${i + 1} is a catch-all (no hostname and no path) but ${rules.length - 1 - i} more rule${rules.length - 1 - i === 1 ? "" : "s"} follow${rules.length - 1 - i === 1 ? "s" : ""}: the catch-all must come last.`), r.line);
  });

  const last = rules.at(-1);
  if (last && !isCatchAll(last)) add("error", t("最後一條規則有 hostname 或 path，不是 catch-all。官方要求檔案以沒有 hostname、沒有 path 的規則收尾（例如 - service: http_status:404）。", "The last rule has a hostname or path, so it isn't a catch-all. Cloudflare requires the file to end with a rule that has neither (for example - service: http_status:404)."), last.line);

  // 重複與可能被蓋掉
  const seen = new Map<string, number>();
  rules.forEach((r, i) => {
    if (!r.hostname) return;
    const key = `${r.hostname}|${r.path ?? ""}`;
    if (seen.has(key)) add("warn", t(`第 ${i + 1} 條跟第 ${seen.get(key)! + 1} 條的 hostname${r.path ? "＋path" : ""} 一樣。`, `Rule ${i + 1} has the same hostname${r.path ? " and path" : ""} as rule ${seen.get(key)! + 1}.`), r.line);
    else seen.set(key, i);
  });
  rules.forEach((r, i) => {
    if (!r.hostname || r.hostname.startsWith("*")) return;
    const wi = rules.findIndex((w, j) => j < i && w.hostname && wildcardCovers(w.hostname, r.hostname!) && !w.path);
    if (wi >= 0)
      add("warn", t(`第 ${i + 1} 條「${r.hostname}」前面有第 ${wi + 1} 條萬用字元「${rules[wi].hostname}」，可能先被它接走。官方範例把具體的放前面；用 \`cloudflared tunnel ingress rule https://${r.hostname}\` 看實際比對到哪一條。`, `Rule ${i + 1} "${r.hostname}" comes after rule ${wi + 1}, the wildcard "${rules[wi].hostname}", which may catch it first. Cloudflare's examples put specific rules first; run \`cloudflared tunnel ingress rule https://${r.hostname}\` to see which rule really matches.`), r.line);
  });

  return out;
}

export const SAMPLE_CONFIG = `tunnel: 6ff42ae2-765d-4adf-8112-31c55c1551ef
credentials-file: /root/.cloudflared/6ff42ae2-765d-4adf-8112-31c55c1551ef.json

ingress:
  - hostname: "*.example.com"
    service: http://localhost:8080
  - hostname: blog.example.com
    service: http://localhost:3000
  - service: http_status:404
`;
