// CSP 標頭解讀的邏輯（TODO J16，2026-11-26，畫面在 features/csp/components/CspAnalyzer.tsx）。
// 貼上 Content-Security-Policy（可以連 header 名稱一起貼）→ 拆成逐條指令、每條講人話、標出常見風險、給修改建議。
// 全部在瀏覽器裡跑，不送出去。風險判斷只看寫法，不會真的去驗證網址存不存在。

export type Severity = "high" | "medium" | "low" | "info" | "good";
export type Finding = { severity: Severity; directive?: string; text: string; fix?: string };
type Directive = { name: string; values: string[]; explain: string; duplicate: boolean };
export type CspLang = "zh" | "en";
type CspResult = { directives: Directive[]; findings: Finding[]; reportOnly: boolean; empty: boolean };

const EXPLAIN: Record<string, string> = {
  "default-src": "其他「-src」指令沒寫時的預設來源（fallback）",
  "script-src": "JavaScript 可以從哪裡載入、能不能執行行內腳本",
  "script-src-elem": "<script> 標籤的來源（比 script-src 更細）",
  "script-src-attr": "onclick 這類行內事件處理器",
  "style-src": "CSS 可以從哪裡載入、能不能用行內 <style>",
  "style-src-elem": "<style>、<link rel=stylesheet> 的來源",
  "style-src-attr": "style=\"…\" 行內樣式屬性",
  "img-src": "圖片來源",
  "font-src": "字型來源",
  "connect-src": "fetch、XHR、WebSocket、EventSource 能連去哪裡",
  "media-src": "<audio>、<video> 來源",
  "object-src": "<object>、<embed>、<applet>（Flash 時代的外掛）來源",
  "frame-src": "<iframe> 能嵌入哪些網址",
  "child-src": "iframe 與 Web Worker 的來源（舊式 fallback）",
  "worker-src": "Worker、SharedWorker、ServiceWorker 的來源",
  "manifest-src": "Web App Manifest 來源",
  "prefetch-src": "預先抓取的來源（已被棄用，瀏覽器多半不支援）",
  "base-uri": "<base> 標籤能設定的基底網址（防止被改寫相對路徑）",
  "form-action": "表單能送出到哪裡",
  "frame-ancestors": "誰可以把這個頁面放進 iframe（防點擊劫持，取代 X-Frame-Options）",
  sandbox: "把頁面關進沙箱，限制表單、腳本、彈窗等",
  "report-uri": "違規報告送到哪個網址（舊寫法，仍被廣泛使用）",
  "report-to": "違規報告送到哪個 Reporting-Endpoints 群組（新寫法）",
  "upgrade-insecure-requests": "把頁面裡的 http:// 資源自動升級成 https://",
  "block-all-mixed-content": "擋掉混合內容（已棄用，upgrade-insecure-requests 就夠）",
  "require-trusted-types-for": "要求把資料寫進危險的 DOM API 前必須經過 Trusted Types",
  "trusted-types": "允許哪些 Trusted Types 政策名稱",
  "plugin-types": "允許哪些外掛 MIME（已移除）",
  "navigate-to": "頁面能導向哪裡（已移除，沒有瀏覽器實作）",
  referrer: "舊的 Referrer 設定（已移除，改用 Referrer-Policy 標頭）",
};

const FETCH = new Set([
  "default-src", "script-src", "script-src-elem", "script-src-attr", "style-src", "style-src-elem", "style-src-attr",
  "img-src", "font-src", "connect-src", "media-src", "object-src", "frame-src", "child-src", "worker-src", "manifest-src", "prefetch-src",
]);
const SCRIPT = new Set(["default-src", "script-src", "script-src-elem"]);
const DEPRECATED: Record<string, string> = {
  "block-all-mixed-content": "已棄用：用 upgrade-insecure-requests 就夠了",
  "plugin-types": "已從規格移除，瀏覽器會忽略",
  "navigate-to": "已從規格移除，沒有瀏覽器支援",
  referrer: "已移除：改用 Referrer-Policy 標頭",
  "prefetch-src": "已棄用，瀏覽器多半忽略",
};

const has = (values: string[], kw: string) => values.some((v) => v.toLowerCase() === `'${kw}'`);
const hasNonceOrHash = (values: string[]) => values.some((v) => /^'(nonce-|sha(256|384|512)-)/i.test(v));

const SCHEME_NOTE: Record<string, string> = {
  "https:": "任何 HTTPS 網站的腳本都能載入，包括攻擊者的網站",
  "http:": "未加密的 http 來源，可以被中間人換掉內容",
  "data:": "data: 網址可以內嵌任意腳本，是常見的 XSS 繞過",
  "blob:": "blob: 網址可以由頁面裡的程式產生，注入的程式碼能借它執行",
  "filesystem:": "filesystem: 網址可以被注入的程式碼寫入內容再執行",
};

// 英文版（2026-12-02）：analyzeCsp 多一個 lang 參數（預設中文）；指令說明、棄用說明、協定說明的英文放在下面三張表，
// 其餘每句話在函式裡用 t(中文, 英文) 並排寫，兩種語言的判斷邏輯是同一份
const EXPLAIN_EN: Record<string, string> = {
  "default-src": "Default source when a more specific -src directive is missing (fallback)",
  "script-src": "Where JavaScript may load from, and whether inline scripts may run",
  "script-src-elem": "Sources for <script> elements (finer-grained than script-src)",
  "script-src-attr": "Inline event handlers such as onclick",
  "style-src": "Where CSS may load from, and whether inline <style> is allowed",
  "style-src-elem": "Sources for <style> and <link rel=stylesheet>",
  "style-src-attr": "Inline style=\"…\" attributes",
  "img-src": "Image sources",
  "font-src": "Font sources",
  "connect-src": "Where fetch, XHR, WebSocket and EventSource may connect",
  "media-src": "<audio> and <video> sources",
  "object-src": "Sources for <object>, <embed> and <applet> (the plugin era)",
  "frame-src": "Which URLs may be embedded in an <iframe>",
  "child-src": "Sources for iframes and Web Workers (legacy fallback)",
  "worker-src": "Sources for Worker, SharedWorker and ServiceWorker",
  "manifest-src": "Web App Manifest source",
  "prefetch-src": "Prefetch sources (deprecated, mostly unsupported)",
  "base-uri": "Which URLs a <base> element may set (protects relative paths from being rewritten)",
  "form-action": "Where forms may submit to",
  "frame-ancestors": "Who may embed this page in an iframe (clickjacking protection, replaces X-Frame-Options)",
  sandbox: "Puts the page in a sandbox, restricting forms, scripts, popups and more",
  "report-uri": "URL that violation reports are sent to (legacy, still widely used)",
  "report-to": "Reporting-Endpoints group that violation reports are sent to (the newer way)",
  "upgrade-insecure-requests": "Automatically upgrades http:// resources on the page to https://",
  "block-all-mixed-content": "Blocks mixed content (deprecated; upgrade-insecure-requests is enough)",
  "require-trusted-types-for": "Requires Trusted Types before data reaches dangerous DOM APIs",
  "trusted-types": "Which Trusted Types policy names are allowed",
  "plugin-types": "Which plugin MIME types are allowed (removed)",
  "navigate-to": "Where the page may navigate to (removed, no browser implemented it)",
  referrer: "Old Referrer setting (removed; use the Referrer-Policy header)",
};
const DEPRECATED_EN: Record<string, string> = {
  "block-all-mixed-content": "Deprecated: upgrade-insecure-requests is enough",
  "plugin-types": "Removed from the spec; browsers ignore it",
  "navigate-to": "Removed from the spec; no browser supports it",
  referrer: "Removed: use the Referrer-Policy header instead",
  "prefetch-src": "Deprecated; most browsers ignore it",
};
const SCHEME_NOTE_EN: Record<string, string> = {
  "https:": "scripts from any HTTPS site can load, including an attacker's",
  "http:": "unencrypted http sources can be swapped out by a man in the middle",
  "data:": "data: URLs can embed arbitrary script, a common XSS bypass",
  "blob:": "blob: URLs can be created by code on the page, so injected code can run through them",
  "filesystem:": "filesystem: URLs can be written to by injected code and then executed",
};

export function analyzeCsp(input: string, lang: CspLang = "zh"): CspResult {
  const en = lang === "en";
  const t = (zh: string, e: string) => (en ? e : zh);
  let text = input.trim();
  // 連 header 名稱一起貼：Content-Security-Policy: …／Content-Security-Policy-Report-Only: …／<meta … content="…">
  const headerMatch = /^content-security-policy(-report-only)?\s*:\s*/i.exec(text);
  let reportOnly = false;
  if (headerMatch) {
    reportOnly = !!headerMatch[1];
    text = text.slice(headerMatch[0].length);
  }
  const meta = /content\s*=\s*(["'])([\s\S]*?)\1/i.exec(text);
  if (meta && /<meta/i.test(text)) text = meta[2];

  const seen = new Set<string>();
  const directives: Directive[] = [];
  for (const part of text.split(";")) {
    const tokens = part.trim().split(/\s+/).filter(Boolean);
    if (tokens.length === 0) continue;
    const name = tokens[0].toLowerCase();
    const duplicate = seen.has(name);
    seen.add(name);
    directives.push({ name, values: tokens.slice(1), explain: (en ? EXPLAIN_EN : EXPLAIN)[name] ?? t("不認得這條指令（拼錯了，或是太新／實驗中的指令）", "Unrecognized directive (misspelled, or too new or experimental)"), duplicate });
  }

  const findings: Finding[] = [];
  if (directives.length === 0) return { directives, findings, reportOnly, empty: true };
  const first = new Map<string, Directive>();
  for (const d of directives) if (!first.has(d.name)) first.set(d.name, d);
  const effective = (name: string) => first.get(name) ?? (FETCH.has(name) ? first.get("default-src") : undefined);

  if (reportOnly) {
    findings.push({ severity: "info", text: t("這是 Report-Only：只會回報違規，不會真的擋。調到不再有報告之後，改成正式的 Content-Security-Policy。", "This is Report-Only: violations are reported but nothing is blocked. Once the reports stop, switch to a real Content-Security-Policy.") });
  }

  for (const d of directives) {
    if (d.duplicate) findings.push({ severity: "medium", directive: d.name, text: t(`${d.name} 寫了不只一次：瀏覽器只認第一個，後面的會被忽略。`, `${d.name} appears more than once: browsers only use the first one and ignore the rest.`), fix: t("合併成一條。", "Merge them into one.") });
    if (!(d.name in EXPLAIN)) findings.push({ severity: "low", directive: d.name, text: t(`不認得的指令「${d.name}」，瀏覽器會直接略過。`, `Unrecognized directive "${d.name}"; browsers skip it.`), fix: t("檢查拼字（常見：把 script-src 寫成 scripts-src）。", "Check the spelling (a common slip: scripts-src instead of script-src).") });
    if (DEPRECATED[d.name]) findings.push({ severity: "low", directive: d.name, text: (en ? DEPRECATED_EN : DEPRECATED)[d.name] });
    if ((d.name === "frame-ancestors" || d.name === "sandbox") && reportOnly) {
      findings.push({ severity: "info", directive: d.name, text: t(`${d.name} 在 Report-Only 或 <meta> 裡不會生效，要放在正式的 HTTP 標頭。`, `${d.name} has no effect in Report-Only or a <meta> tag; it must be in a real HTTP header.`) });
    }
  }

  for (const [name, d] of first) {
    if (!FETCH.has(name)) continue;
    const v = d.values;
    const inScript = SCRIPT.has(name);
    const strict = has(v, "strict-dynamic");
    const protectedByNonce = hasNonceOrHash(v);

    if (has(v, "unsafe-inline")) {
      if (inScript && protectedByNonce) {
        findings.push({ severity: "info", directive: name, text: t("'unsafe-inline' 跟 nonce／hash 同時出現：支援 nonce 的瀏覽器會忽略 'unsafe-inline'，只留給舊瀏覽器當退路。", "'unsafe-inline' appears together with a nonce/hash: browsers that support nonces ignore 'unsafe-inline', leaving it only as a fallback for old browsers.") });
      } else if (inScript) {
        findings.push({ severity: "high", directive: name, text: t("'unsafe-inline' 允許任何行內腳本執行，XSS 注入的 <script> 也會被放行，等於 script-src 形同虛設。", "'unsafe-inline' lets any inline script run, including a <script> injected through XSS, which makes script-src practically useless."), fix: t("改用 nonce（每次請求產生一個隨機值，寫在 <script nonce=…> 與標頭裡）或 hash，並加上 'strict-dynamic'。", "Use a nonce (a random value generated per request, set in <script nonce=…> and in the header) or a hash, and add 'strict-dynamic'.") });
      } else if (name.startsWith("style-src")) {
        findings.push({ severity: "low", directive: name, text: t("'unsafe-inline' 讓行內樣式都能用。風險比腳本小（主要是被拿來洩漏資料或假造畫面），很多框架暫時拿不掉。", "'unsafe-inline' allows all inline styles. It is less dangerous than for scripts (mostly used to leak data or spoof the UI), and many frameworks can't drop it yet."), fix: t("能的話改用 nonce／hash；Next.js、CSS-in-JS 常需要先接受它。", "Use a nonce/hash if you can; Next.js and CSS-in-JS often need it for now.") });
      } else {
        findings.push({ severity: "medium", directive: name, text: t(`${name} 用了 'unsafe-inline'，通常不需要。`, `${name} uses 'unsafe-inline', which is usually unnecessary.`) });
      }
    }
    if (inScript && has(v, "unsafe-eval")) {
      findings.push({ severity: "high", directive: name, text: t("'unsafe-eval' 允許 eval()、new Function()、字串形式的 setTimeout，注入的字串也能被當程式執行。", "'unsafe-eval' allows eval(), new Function() and string-form setTimeout, so an injected string can be run as code."), fix: t("找出誰在用 eval（有些函式庫的 build 版本會），換成不用 eval 的版本；WebAssembly 改用 'wasm-unsafe-eval'。", "Find what calls eval (some library builds do) and switch to a build that doesn't; for WebAssembly use 'wasm-unsafe-eval' instead.") });
    }
    if (has(v, "unsafe-hashes")) findings.push({ severity: "low", directive: name, text: t("'unsafe-hashes' 讓特定 hash 的行內事件處理器（onclick）能執行，範圍比 'unsafe-inline' 小，但仍是弱點。", "'unsafe-hashes' lets inline event handlers (onclick) with a specific hash run. It is narrower than 'unsafe-inline' but still a weak spot.") });
    if (v.includes("*")) {
      const bad = inScript || name === "object-src";
      findings.push({ severity: bad ? "high" : "low", directive: name, text: t(`${name} 用了「*」：幾乎任何網址都能載入${inScript ? "，攻擊者放在別處的腳本也行" : ""}。`, `${name} uses "*": almost any URL can load${inScript ? ", including an attacker's script hosted elsewhere" : ""}.`), fix: t("列出真正會用到的網域。", "List only the domains you actually use.") });
    }
    for (const scheme of ["https:", "http:", "data:", "blob:", "filesystem:"]) {
      if (!v.some((x) => x.toLowerCase() === scheme)) continue;
      if (inScript || name === "object-src") {
        findings.push({ severity: "high", directive: name, text: t(`${name} 允許整個「${scheme}」協定：${SCHEME_NOTE[scheme]}。`, `${name} allows the whole "${scheme}" scheme: ${SCHEME_NOTE_EN[scheme]}.`), fix: t("改成明確的網域，或用 nonce／hash 搭配 'strict-dynamic'。", "Use explicit domains, or a nonce/hash with 'strict-dynamic'.") });
      } else if (scheme === "http:") {
        findings.push({ severity: "medium", directive: name, text: t(`${name} 允許 http:（未加密），會造成混合內容、可被竄改。`, `${name} allows http: (unencrypted), which causes mixed content and can be tampered with.`), fix: t("改成 https:，並考慮加 upgrade-insecure-requests。", "Switch to https: and consider adding upgrade-insecure-requests.") });
      }
    }
    if (inScript) {
      for (const x of v) {
        if (/^(https?:\/\/)?\*\./i.test(x)) {
          findings.push({ severity: "medium", directive: name, text: t(`${x} 是萬用子網域：該網域下任何子網域（含可被別人註冊或接管的）都能提供腳本。`, `${x} is a wildcard subdomain: any subdomain of that domain (including ones others can register or take over) can serve scripts.`), fix: t("改成具體的主機名稱。", "Use specific hostnames.") });
        }
        if (/^https?:\/\/(cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com|ajax\.googleapis\.com)\/?$/i.test(x)) {
          findings.push({ severity: "medium", directive: name, text: t(`${x} 是公共 CDN：任何人上傳到上面的腳本都能被你的頁面載入（有已知的 CSP 繞過）。`, `${x} is a public CDN: any script anyone uploads there can be loaded by your page (known CSP bypasses exist).`), fix: t("加上路徑（https://cdn.example/你的套件/），或用 hash（SRI）鎖定檔案。", "Add a path (https://cdn.example/your-package/) or pin the file with a hash (SRI).") });
        }
      }
      if (strict && !protectedByNonce) {
        findings.push({ severity: "medium", directive: name, text: t("'strict-dynamic' 沒有搭配 nonce 或 hash：它會讓「來源白名單」失效，沒有 nonce／hash 就沒有任何腳本被信任。", "'strict-dynamic' without a nonce or hash: it disables the source allowlist, so with no nonce/hash no script is trusted at all."), fix: t("補上 'nonce-…' 或 'sha256-…'。", "Add 'nonce-…' or 'sha256-…'.") });
      }
    }
  }

  // 缺少的指令
  const scriptEff = effective("script-src");
  if (!first.has("default-src") && !first.has("script-src")) {
    findings.push({ severity: "high", text: t("沒有 default-src 也沒有 script-src：腳本來源完全不受限，CSP 對 XSS 幾乎沒保護。", "Neither default-src nor script-src: script sources are completely unrestricted, so the CSP barely protects against XSS."), fix: t("至少加 default-src 'self'，再為 script-src 設 nonce／hash。", "At least add default-src 'self', then set a nonce/hash for script-src.") });
  } else if (!first.has("script-src")) {
    findings.push({ severity: "info", directive: "script-src", text: t("沒有單獨寫 script-src，腳本沿用 default-src 的規則。", "No separate script-src: scripts follow the default-src rules.") });
  }
  const objectEff = effective("object-src");
  if (objectEff && has(objectEff.values, "none")) {
    findings.push({ severity: "good", directive: "object-src", text: t("object-src 'none'（或由 default-src 'none' 涵蓋）：不允許外掛內容，很好。", "object-src 'none' (or covered by default-src 'none'): plugin content is not allowed. Good.") });
  } else {
    findings.push({ severity: "medium", directive: "object-src", text: t("沒有擋掉 object-src：外掛內容（<object>、<embed>）會沿用 default-src，通常比需要的寬。", "object-src isn't blocked: plugin content (<object>, <embed>) falls back to default-src, which is usually wider than needed."), fix: t("加上 object-src 'none'。", "Add object-src 'none'.") });
  }
  if (!first.has("base-uri")) findings.push({ severity: "medium", directive: "base-uri", text: t("沒有 base-uri：注入一個 <base href> 就能把頁面裡所有相對路徑的腳本改去攻擊者的網站（base-uri 不會沿用 default-src）。", "No base-uri: an injected <base href> can redirect every relative script path on the page to an attacker's site (base-uri does not fall back to default-src)."), fix: t("加上 base-uri 'self'（或 'none'）。", "Add base-uri 'self' (or 'none').") });
  if (!first.has("frame-ancestors") && !reportOnly) findings.push({ severity: "low", directive: "frame-ancestors", text: t("沒有 frame-ancestors：任何網站都能把你的頁面放進 iframe（點擊劫持）。frame-ancestors 不會沿用 default-src。", "No frame-ancestors: any site can put your page in an iframe (clickjacking). frame-ancestors does not fall back to default-src."), fix: t("不需要被嵌入就寫 frame-ancestors 'none'；只給自己用寫 'self'。", "If it never needs embedding, use frame-ancestors 'none'; for your own site only, use 'self'.") });
  if (!first.has("form-action")) findings.push({ severity: "low", directive: "form-action", text: t("沒有 form-action：被注入的表單可以把資料送去任何網址（form-action 不會沿用 default-src）。", "No form-action: an injected form can submit data to any URL (form-action does not fall back to default-src)."), fix: t("加上 form-action 'self'。", "Add form-action 'self'.") });
  if (!first.has("upgrade-insecure-requests") && !first.has("block-all-mixed-content")) {
    findings.push({ severity: "info", text: t("沒有 upgrade-insecure-requests：頁面裡殘留的 http:// 資源不會自動升級成 https://。", "No upgrade-insecure-requests: leftover http:// resources on the page won't be upgraded to https://.") });
  }
  if (!first.has("report-uri") && !first.has("report-to")) {
    findings.push({ severity: "info", text: t("沒有 report-uri／report-to：瀏覽器擋到東西不會通知你。調整政策的時候建議先開 Report-Only 並接收報告。", "No report-uri / report-to: you won't be told when the browser blocks something. While tuning a policy, start with Report-Only and collect the reports.") });
  }
  if (scriptEff && hasNonceOrHash(scriptEff.values) && has(scriptEff.values, "strict-dynamic") && !has(scriptEff.values, "unsafe-eval")) {
    findings.push({ severity: "good", directive: first.has("script-src") ? "script-src" : "default-src", text: t("nonce／hash 搭配 'strict-dynamic'：這是現在建議的「嚴格 CSP」寫法。", "A nonce/hash with 'strict-dynamic': this is the recommended \"strict CSP\" pattern.") });
  }

  const order: Severity[] = ["high", "medium", "low", "info", "good"];
  findings.sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
  return { directives, findings, reportOnly, empty: false };
}

export const EXAMPLE = [
  "default-src 'self';",
  "script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net;",
  "style-src 'self' 'unsafe-inline';",
  "img-src 'self' data: https:;",
  "connect-src 'self' https://api.example.com;",
  "frame-ancestors 'self'",
].join("\n");
