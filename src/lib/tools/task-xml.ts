// Windows 工作排程器的工作 XML 解讀（2026-11-30）：貼上 `schtasks /query /xml` 或「匯出」的 XML，翻成白話、標出容易踩的設定。
// 依據：Microsoft Learn「Task Scheduler Schema Elements」。有查證的數字：
//   - ExecutionTimeLimit 沒設的預設是 72 小時，到了就會被停止（手動「執行」不受這個限制）；PT0S 是不限時間
//   - RestartOnFailure：Interval 1 分鐘～31 天、Count 1～255
// 沒查證的不寫成確定：MultipleInstancesPolicy 的預設值、Repetition 沒寫 Duration 時的行為（只照實描述「沒有寫」）。
// 自己寫一個很小的 XML 解析器（排程 XML 很單純：元素、屬性、文字、註解），不裝套件、也不用瀏覽器的 DOMParser，所以能在單元測試裡跑。

export type Lang = "zh" | "en";
/** 中英文二選一（2026-12-02 英文版：輸出的白話文字依語言切換，判斷邏輯只有一份） */
const L = (lang: Lang, zh: string, en: string) => (lang === "en" ? en : zh);

export interface XNode {
  name: string;
  attrs: Record<string, string>;
  children: XNode[];
  text: string;
}

const ENT: Record<string, string> = { "&lt;": "<", "&gt;": ">", "&amp;": "&", "&quot;": '"', "&apos;": "'" };
const decode = (s: string) => s.replace(/&(lt|gt|amp|quot|apos);|&#(\d+);|&#x([0-9a-f]+);/gi, (m, _n, d, h) => (d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : (ENT[m.toLowerCase()] ?? m)));

export function parseXml(src: string, lang: Lang = "zh"): { ok: true; root: XNode } | { ok: false; error: string } {
  let s = src.replace(/^\uFEFF/, "").trim();
  s = s.replace(/<\?[\s\S]*?\?>/g, "").replace(/<!--[\s\S]*?-->/g, "").replace(/<!DOCTYPE[^>]*>/gi, "");
  const stack: XNode[] = [];
  let root: XNode | null = null;
  const re = /<(\/?)([A-Za-z_][\w:.-]*)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<!\[CDATA\[([\s\S]*?)\]\]>|([^<]+)/g;
  let m: RegExpExecArray | null;
  let last = 0;
  while ((m = re.exec(s))) {
    if (m.index !== last) return { ok: false, error: L(lang, `第 ${s.slice(0, last).split("\n").length} 行附近看不懂，可能不是 XML`, `Can't make sense of the text near line ${s.slice(0, last).split("\n").length}; this may not be XML`) };
    last = re.lastIndex;
    if (m[5] !== undefined) {
      if (stack.length) stack[stack.length - 1].text += m[5];
    } else if (m[6] !== undefined) {
      if (stack.length) stack[stack.length - 1].text += decode(m[6]);
      else if (m[6].trim()) return { ok: false, error: L(lang, "XML 最外層之外有多餘的文字", "There is extra text outside the root element") };
    } else if (m[1]) {
      const top = stack.pop();
      if (!top || top.name !== m[2]) return { ok: false, error: L(lang, `結束標籤 </${m[2]}> 對不上${top ? `（前面開的是 <${top.name}>）` : ""}`, `The closing tag </${m[2]}> doesn't match${top ? ` (the open tag is <${top.name}>)` : ""}`) };
    } else {
      const attrs: Record<string, string> = {};
      for (const a of m[3].matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) attrs[a[1]] = decode(a[2] ?? a[3] ?? "");
      const node: XNode = { name: m[2], attrs, children: [], text: "" };
      if (stack.length) stack[stack.length - 1].children.push(node);
      else if (root) return { ok: false, error: L(lang, "有兩個最外層元素", "There are two root elements") };
      else root = node;
      if (!m[4]) stack.push(node);
    }
  }
  if (last !== s.length) return { ok: false, error: L(lang, "後面有看不懂的內容", "Unreadable content at the end") };
  if (stack.length) return { ok: false, error: L(lang, `<${stack[stack.length - 1].name}> 沒有結束（XML 被截斷了？）`, `<${stack[stack.length - 1].name}> is never closed (was the XML cut off?)`) };
  if (!root) return { ok: false, error: L(lang, "沒有找到 XML 元素", "No XML element found") };
  return { ok: true, root };
}

const kid = (n: XNode | undefined, name: string) => n?.children.find((c) => c.name === name);
const txt = (n: XNode | undefined, name: string) => kid(n, name)?.text.trim();
const isTrue = (v: string | undefined) => v?.toLowerCase() === "true";

/** ISO 8601 時間長度（PnYnMnDTnHnMnS）→ 白話。解析不了回 null */
export function describeDuration(v: string, lang: Lang = "zh"): string | null {
  const m = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(v.trim());
  if (!m || v.trim() === "P" || v.trim().endsWith("T")) return null;
  const [, y, mo, w, d, h, mi, sec] = m;
  const parts: string[] = [];
  const pl = (n: string, one: string) => `${n} ${one}${+n === 1 ? "" : "s"}`;
  if (y) parts.push(L(lang, `${y} 年`, pl(y, "year")));
  if (mo) parts.push(L(lang, `${mo} 個月`, pl(mo, "month")));
  if (w) parts.push(L(lang, `${w} 週`, pl(w, "week")));
  if (d) parts.push(L(lang, `${d} 天`, pl(d, "day")));
  if (h) parts.push(L(lang, `${h} 小時`, pl(h, "hour")));
  if (mi) parts.push(L(lang, `${mi} 分鐘`, pl(mi, "minute")));
  if (sec) parts.push(L(lang, `${sec} 秒`, pl(sec, "second")));
  return parts.length ? parts.join(" ") : L(lang, "0 秒", "0 seconds");
}

/** 總秒數（只在天以下的單位用；年、月回 null）。拿來比大小 */
export function durationSeconds(v: string): number | null {
  const m = /^P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/.exec(v.trim());
  if (!m || m[1] || m[2]) return null;
  return +(m[3] ?? 0) * 604800 + +(m[4] ?? 0) * 86400 + +(m[5] ?? 0) * 3600 + +(m[6] ?? 0) * 60 + +(m[7] ?? 0);
}

const DAYS: Record<string, string> = { Monday: "一", Tuesday: "二", Wednesday: "三", Thursday: "四", Friday: "五", Saturday: "六", Sunday: "日" };
const MONTHS: Record<string, string> = { January: "1", February: "2", March: "3", April: "4", May: "5", June: "6", July: "7", August: "8", September: "9", October: "10", November: "11", December: "12" };
const names = (n: XNode | undefined, map: Record<string, string>, lang: Lang = "zh") => (n ? n.children.map((c) => (lang === "en" ? c.name.slice(0, 3) : (map[c.name] ?? c.name))) : []);
const when = (sb: string | undefined) => {
  if (!sb) return "";
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})(?::\d{2})?(.*)$/.exec(sb);
  return m ? `${m[1]} ${m[2]}${m[3] ? `（${m[3]}）` : ""}` : sb;
};
const timeOnly = (sb: string | undefined) => /T(\d{2}:\d{2})/.exec(sb ?? "")?.[1] ?? "";

export type Level = "info" | "warn" | "no";
export interface TaskFlag {
  level: Level;
  text: string;
}
export interface TaskItem {
  title: string;
  lines: string[];
  disabled?: boolean;
}
export interface TaskReport {
  name: string;
  description: string;
  author: string;
  /** 以誰的身分跑 */
  runAs: string[];
  triggers: TaskItem[];
  actions: TaskItem[];
  settings: string[];
  flags: TaskFlag[];
}

function describeRepetition(rep: XNode | undefined, lang: Lang): string | null {
  if (!rep) return null;
  const iv = txt(rep, "Interval");
  const du = txt(rep, "Duration");
  const ivs = iv ? (describeDuration(iv, lang) ?? iv) : "?";
  const dus = du ? (describeDuration(du, lang) ?? du) : null;
  const stop = isTrue(txt(rep, "StopAtDurationEnd"));
  return L(
    lang,
    `之後每 ${ivs} 重複${dus ? `，持續 ${dus}` : "，沒有寫持續多久（Duration）"}${stop ? "，時間到會把還在跑的停掉" : ""}`,
    `Then repeats every ${ivs}${dus ? ` for ${dus}` : ", with no duration given (Duration)"}${stop ? "; anything still running is stopped when time is up" : ""}`,
  );
}

function describeTrigger(t: XNode, flags: TaskFlag[], lang: Lang): TaskItem {
  const lines: string[] = [];
  const sb = txt(t, "StartBoundary");
  const eb = txt(t, "EndBoundary");
  let title = t.name;
  const delay = txt(t, "Delay");
  switch (t.name) {
    case "TimeTrigger":
      title = L(lang, "指定時間，執行一次", "Once, at a set time");
      if (sb) lines.push(L(lang, `時間：${when(sb)}`, `Time: ${when(sb)}`));
      break;
    case "CalendarTrigger": {
      const day = kid(t, "ScheduleByDay");
      const week = kid(t, "ScheduleByWeek");
      const month = kid(t, "ScheduleByMonth");
      const mdw = kid(t, "ScheduleByMonthDayOfWeek");
      const at = timeOnly(sb);
      if (day) {
        const n = +(txt(day, "DaysInterval") ?? 1);
        title = lang === "en" ? (n === 1 ? `Every day at ${at}` : `Every ${n} days at ${at}`) : n === 1 ? `每天 ${at}` : `每 ${n} 天 ${at}`;
      } else if (week) {
        const n = +(txt(week, "WeeksInterval") ?? 1);
        const d = names(kid(week, "DaysOfWeek"), DAYS, lang).join(lang === "en" ? ", " : "、");
        title = lang === "en" ? `${n === 1 ? "Every week" : `Every ${n} weeks`}${d ? ` on ${d}` : ""} at ${at}` : `${n === 1 ? "每週" : `每 ${n} 週`}${d ? `的週${d}` : ""} ${at}`;
      } else if (month) {
        const dom = kid(month, "DaysOfMonth")?.children.map((c) => (c.text.trim() === "Last" ? L(lang, "最後一天", "the last day") : L(lang, `${c.text.trim()} 日`, `day ${c.text.trim()}`))).join(lang === "en" ? ", " : "、");
        const mo = names(kid(month, "Months"), MONTHS, lang);
        title =
          lang === "en"
            ? `Monthly${mo.length && mo.length < 12 ? ` (${mo.join(", ")})` : ""}${dom ? `, ${dom}` : ""} at ${at}`
            : `每月${mo.length && mo.length < 12 ? `（${mo.join("、")} 月）` : ""}${dom ? ` ${dom}` : ""} ${at}`;
      } else if (mdw) {
        const wk = kid(mdw, "Weeks")?.children.map((c) => (c.text.trim() === "Last" ? L(lang, "最後一週", "the last week") : L(lang, `第 ${c.text.trim()} 週`, `week ${c.text.trim()}`))).join(lang === "en" ? ", " : "、");
        const d = names(kid(mdw, "DaysOfWeek"), DAYS, lang).join(lang === "en" ? ", " : "、");
        title = lang === "en" ? `Monthly${wk ? `, ${wk}` : ""}${d ? ` on ${d}` : ""} at ${at}` : `每月${wk ? ` ${wk}` : ""}${d ? `的週${d}` : ""} ${at}`;
      } else title = L(lang, "行事曆排程", "Calendar schedule");
      if (sb) lines.push(L(lang, `從 ${when(sb)} 開始生效`, `Takes effect from ${when(sb)}`));
      break;
    }
    case "LogonTrigger": {
      const u = txt(t, "UserId");
      title = u ? L(lang, `使用者 ${u} 登入時`, `When ${u} logs on`) : L(lang, "任何使用者登入時", "When any user logs on");
      break;
    }
    case "BootTrigger":
      title = L(lang, "電腦開機時（還沒登入也會跑）", "At startup (runs before anyone logs on)");
      break;
    case "RegistrationTrigger":
      title = L(lang, "工作建立或更新時", "When the task is created or updated");
      break;
    case "IdleTrigger":
      title = L(lang, "電腦閒置時", "When the computer is idle");
      break;
    case "SessionStateChangeTrigger":
      title = L(lang, `工作階段狀態變化：${txt(t, "StateChange") ?? "?"}`, `On session state change: ${txt(t, "StateChange") ?? "?"}`);
      break;
    case "EventTrigger":
      title = L(lang, "收到符合條件的事件記錄時", "When a matching event is logged");
      lines.push(L(lang, "訂閱條件：", "Subscription: ") + (txt(t, "Subscription") ?? L(lang, "（沒寫）", "(not given)")).replace(/\s+/g, " ").slice(0, 300));
      break;
    default:
      title = L(lang, `其他觸發條件（${t.name}）`, `Other trigger (${t.name})`);
  }
  if (delay) lines.push(L(lang, `延遲 ${describeDuration(delay, lang) ?? delay} 才執行`, `Waits ${describeDuration(delay, lang) ?? delay} before running`));
  const rep = describeRepetition(kid(t, "Repetition"), lang);
  if (rep) lines.push(rep);
  if (eb) lines.push(L(lang, `到 ${when(eb)} 為止`, `Ends at ${when(eb)}`));
  const lim = txt(t, "ExecutionTimeLimit");
  if (lim) lines.push(L(lang, `這個觸發自己的時間上限：${describeDuration(lim, lang) ?? lim}`, `This trigger's own time limit: ${describeDuration(lim, lang) ?? lim}`));
  const disabled = txt(t, "Enabled")?.toLowerCase() === "false";
  if (disabled) lines.push(L(lang, "已停用（Enabled=false），不會觸發", "Disabled (Enabled=false), will not fire"));
  // 重複間隔比持續時間長：重複不會發生
  const iv = txt(kid(t, "Repetition"), "Interval");
  const du = txt(kid(t, "Repetition"), "Duration");
  if (iv && du) {
    const a = durationSeconds(iv);
    const b = durationSeconds(du);
    if (a !== null && b !== null && a > b) flags.push({ level: "warn", text: L(lang, `重複間隔（${describeDuration(iv, lang)}）比持續時間（${describeDuration(du, lang)}）還長，重複不會真的發生。`, `The repeat interval (${describeDuration(iv, lang)}) is longer than the duration (${describeDuration(du, lang)}), so it will never actually repeat.`) });
  }
  return { title, lines, disabled };
}

export function readTask(xml: string, lang: Lang = "zh"): { ok: true; report: TaskReport } | { ok: false; error: string } {
  const p = parseXml(xml, lang);
  if (!p.ok) return p;
  const root = p.root;
  if (root.name !== "Task") return { ok: false, error: L(lang, `最外層應該是 <Task>，這份是 <${root.name}>。要貼用工作排程器「匯出」或 schtasks /query /xml 輸出的內容。`, `The root element should be <Task>, but this one is <${root.name}>. Paste what the Task Scheduler Export command or schtasks /query /xml produces.`) };
  const flags: TaskFlag[] = [];
  const reg = kid(root, "RegistrationInfo");
  const settings = kid(root, "Settings");
  const principal = kid(kid(root, "Principals"), "Principal");

  // 身分
  const runAs: string[] = [];
  const uid = txt(principal, "UserId") ?? txt(principal, "GroupId");
  if (uid) runAs.push(uid === "S-1-5-18" ? L(lang, "SYSTEM（本機系統帳戶，S-1-5-18）", "SYSTEM (local system account, S-1-5-18)") : uid);
  const logon = txt(principal, "LogonType");
  if (logon) {
    const map: Record<string, string> = {
      InteractiveToken: L(lang, "只在這個使用者登入時才會執行（InteractiveToken）", "Runs only while this user is logged on (InteractiveToken)"),
      Password: L(lang, "不論有沒有登入都執行，用已存的密碼（Password）", "Runs whether or not the user is logged on, using a stored password (Password)"),
      S4U: L(lang, "不論有沒有登入都執行，不存密碼，存取網路資源有限制（S4U）", "Runs whether or not the user is logged on, without a stored password; access to network resources is limited (S4U)"),
      ServiceAccount: L(lang, "以服務帳戶執行（ServiceAccount）", "Runs as a service account (ServiceAccount)"),
      InteractiveTokenOrPassword: L(lang, "登入時用目前登入的，沒登入就用密碼（InteractiveTokenOrPassword）", "Uses the logged-on session if there is one, otherwise the stored password (InteractiveTokenOrPassword)"),
    };
    runAs.push(map[logon] ?? logon);
  }
  if (txt(principal, "RunLevel") === "HighestAvailable") runAs.push(L(lang, "以最高權限執行（RunLevel=HighestAvailable）", "Runs with highest privileges (RunLevel=HighestAvailable)"));
  if (logon === "InteractiveToken") flags.push({ level: "info", text: L(lang, "LogonType=InteractiveToken：使用者沒登入的時候這個工作不會跑。伺服器、不看螢幕的常駐工作通常要改成「不論使用者是否登入都執行」。", "LogonType=InteractiveToken: the task does not run while the user is logged off. For servers and unattended jobs, switch to \"Run whether user is logged on or not\".") });

  // 觸發
  const trigNode = kid(root, "Triggers");
  const triggers = (trigNode?.children ?? []).map((t) => describeTrigger(t, flags, lang));
  if (!triggers.length) flags.push({ level: "info", text: L(lang, "沒有任何觸發條件：這個工作只能手動執行。", "No triggers: this task can only be run manually.") });
  else if (triggers.every((t) => t.disabled)) flags.push({ level: "warn", text: L(lang, "所有觸發條件都停用了，這個工作不會自己跑。", "Every trigger is disabled, so this task will never start by itself.") });

  // 動作
  const actions: TaskItem[] = [];
  for (const a of kid(root, "Actions")?.children ?? []) {
    if (a.name === "Exec") {
      const cmd = txt(a, "Command") ?? "";
      const args = txt(a, "Arguments");
      const wd = txt(a, "WorkingDirectory");
      const lines = [L(lang, `程式：${cmd || "（沒寫）"}`, `Program: ${cmd || "(not given)"}`)];
      if (args) lines.push(L(lang, `參數：${args}`, `Arguments: ${args}`));
      lines.push(
        wd
          ? L(lang, `起始位置：${wd}`, `Start in: ${wd}`)
          : L(lang, "起始位置：沒寫（通常會是 C:\\Windows\\System32，腳本裡用相對路徑要小心）", "Start in: not given (usually C:\\Windows\\System32, so be careful with relative paths in scripts)"),
      );
      actions.push({ title: L(lang, "執行程式", "Run a program"), lines });
      if (cmd && !/^("?[A-Za-z]:\\|"?\\\\|"?%)/.test(cmd)) flags.push({ level: "warn", text: L(lang, `Command「${cmd}」不是絕對路徑：會依 PATH 去找，帳戶換了、PATH 不同就可能找不到。建議寫完整路徑。`, `Command "${cmd}" is not an absolute path: it is looked up on PATH, which can differ per account and then fail to find it. Use the full path.`) });
      if (/\.ps1/i.test(`${cmd} ${args ?? ""}`) && !/-ExecutionPolicy/i.test(args ?? "")) flags.push({ level: "info", text: L(lang, "執行 .ps1 時沒有 -ExecutionPolicy：會依這台電腦的執行原則決定能不能跑；排程用的 PowerShell 也可能是 5.1（powershell.exe）而不是 7（pwsh）。", "Running a .ps1 without -ExecutionPolicy: whether it runs depends on this machine's execution policy, and the PowerShell used may be 5.1 (powershell.exe) rather than 7 (pwsh).") });
    } else actions.push({ title: L(lang, `其他動作（${a.name}）`, `Other action (${a.name})`), lines: [] });
  }
  if (!actions.length) flags.push({ level: "warn", text: L(lang, "沒有任何動作。", "No actions.") });

  // 設定
  const st: string[] = [];
  const limit = txt(settings, "ExecutionTimeLimit");
  if (limit === undefined) {
    st.push(L(lang, "執行時間上限：沒寫 → 預設 72 小時，超過會被停止", "Time limit: not set, so the default of 72 hours applies and the task is stopped after that"));
    flags.push({ level: "warn", text: L(lang, "沒有寫 ExecutionTimeLimit：預設 72 小時，跑超過就被停止。常駐程式（伺服器、監控）要設成 PT0S（不限時間）。手動「執行」不受這個限制，所以手動測試看不出來。", "ExecutionTimeLimit is not set: the default is 72 hours, and a task running longer is stopped. Long-running programs (servers, monitors) need PT0S (no limit). Running it manually is not subject to the limit, so a manual test will not show the problem.") });
  } else {
    const secs = durationSeconds(limit);
    st.push(L(lang, `執行時間上限：${describeDuration(limit, lang) ?? limit}`, `Time limit: ${describeDuration(limit, lang) ?? limit}`));
    if (secs === 72 * 3600) flags.push({ level: "warn", text: L(lang, "ExecutionTimeLimit 是 PT72H（72 小時）：跑超過 3 天就被停止。這是介面預設值；常駐程式（伺服器、監控）要改成 PT0S（不限時間）。手動「執行」不受這個限制，所以手動測試看不出來。", "ExecutionTimeLimit is PT72H (72 hours): a task running longer than 3 days is stopped. This is the default in the UI; long-running programs (servers, monitors) need PT0S (no limit). Running it manually is not subject to the limit, so a manual test will not show the problem.") });
    else if (secs === 0) flags.push({ level: "info", text: L(lang, "ExecutionTimeLimit 是 0：不限時間。", "ExecutionTimeLimit is 0: no time limit.") });
  }
  const mip = txt(settings, "MultipleInstancesPolicy");
  if (mip) {
    const map: Record<string, string> = {
      IgnoreNew: L(lang, "已經在跑就忽略新的（IgnoreNew）", "Ignore the new one if already running (IgnoreNew)"),
      Parallel: L(lang, "同時跑多個（Parallel）", "Run several at once (Parallel)"),
      Queue: L(lang, "排隊等前一個跑完（Queue）", "Queue behind the running one (Queue)"),
      StopExisting: L(lang, "停掉舊的、開新的（StopExisting）", "Stop the old one and start a new one (StopExisting)"),
    };
    st.push(L(lang, `同時執行多個：${map[mip] ?? mip}`, `If it is already running: ${map[mip] ?? mip}`));
  }
  const bool = (k: string, yes: string, no?: string) => {
    const v = txt(settings, k);
    if (v === undefined) return;
    if (isTrue(v)) st.push(yes);
    else if (no) st.push(no);
  };
  bool("Enabled", L(lang, "已啟用", "Enabled"), L(lang, "⚠ 工作整個停用（Enabled=false）", "⚠ The whole task is disabled (Enabled=false)"));
  if (txt(settings, "Enabled")?.toLowerCase() === "false") flags.push({ level: "warn", text: L(lang, "這個工作被停用（Settings 的 Enabled=false），不會自己跑。", "This task is disabled (Enabled=false in Settings) and will not run by itself.") });
  bool("StartWhenAvailable", L(lang, "錯過排程時間，之後有機會就補跑（StartWhenAvailable）", "If a scheduled start is missed, runs as soon as possible afterwards (StartWhenAvailable)"));
  bool("DisallowStartIfOnBatteries", L(lang, "電池供電時不啟動（DisallowStartIfOnBatteries）", "Does not start on battery power (DisallowStartIfOnBatteries)"));
  bool("StopIfGoingOnBatteries", L(lang, "改用電池時會被停止（StopIfGoingOnBatteries）", "Stopped when switching to battery (StopIfGoingOnBatteries)"));
  if (isTrue(txt(settings, "DisallowStartIfOnBatteries")) || isTrue(txt(settings, "StopIfGoingOnBatteries"))) flags.push({ level: "warn", text: L(lang, "設了電池相關限制：筆電拔掉電源時這個工作不會啟動、或跑到一半被停。桌機沒影響。", "A battery restriction is set: on a laptop, unplugging it stops the task from starting or kills it midway. Desktops are unaffected.") });
  bool("WakeToRun", L(lang, "會把電腦從睡眠喚醒來執行（WakeToRun）", "Wakes the computer from sleep to run (WakeToRun)"));
  bool("RunOnlyIfNetworkAvailable", L(lang, "要有網路才執行（RunOnlyIfNetworkAvailable）", "Runs only if a network is available (RunOnlyIfNetworkAvailable)"));
  bool("RunOnlyIfIdle", L(lang, "電腦閒置才執行（RunOnlyIfIdle）", "Runs only when the computer is idle (RunOnlyIfIdle)"));
  bool("AllowStartOnDemand", "", L(lang, "不允許手動執行（AllowStartOnDemand=false）", "Cannot be run manually (AllowStartOnDemand=false)"));
  bool("AllowHardTerminate", "", L(lang, "不能被強制結束（AllowHardTerminate=false）", "Cannot be force-stopped (AllowHardTerminate=false)"));
  bool("Hidden", L(lang, "隱藏工作（Hidden）", "Hidden task (Hidden)"));
  const dl = txt(settings, "DeleteExpiredTaskAfter");
  if (dl) st.push(L(lang, `過期後 ${describeDuration(dl, lang) ?? dl} 自動刪除工作`, `Deleted automatically ${describeDuration(dl, lang) ?? dl} after it expires`));
  const rf = kid(settings, "RestartOnFailure");
  if (rf) {
    const iv = txt(rf, "Interval") ?? "";
    const cnt = Number(txt(rf, "Count"));
    st.push(L(lang, `失敗時重試：每 ${describeDuration(iv, lang) ?? iv}，最多 ${txt(rf, "Count") ?? "?"} 次`, `On failure, retries every ${describeDuration(iv, lang) ?? iv}, up to ${txt(rf, "Count") ?? "?"} times`));
    const secs = durationSeconds(iv);
    if (secs !== null && (secs < 60 || secs > 31 * 86400)) flags.push({ level: "no", text: L(lang, `RestartOnFailure 的 Interval 要在 1 分鐘到 31 天之間（微軟文件），這份是 ${describeDuration(iv, lang)}。`, `RestartOnFailure Interval must be between 1 minute and 31 days (Microsoft docs); this one is ${describeDuration(iv, lang)}.`) });
    if (!Number.isInteger(cnt) || cnt < 1 || cnt > 255) flags.push({ level: "no", text: L(lang, `RestartOnFailure 的 Count 要是 1～255 的整數（微軟文件），這份寫 ${txt(rf, "Count") ?? "（沒寫）"}。`, `RestartOnFailure Count must be an integer from 1 to 255 (Microsoft docs); this one says ${txt(rf, "Count") ?? "(missing)"}.`) });
  } else flags.push({ level: "info", text: L(lang, "沒有設 RestartOnFailure：程式失敗或當掉時，工作排程器不會自動重跑（要靠下一次觸發，或另外的監控）。", "RestartOnFailure is not set: if the program fails or crashes, Task Scheduler won't restart it (it waits for the next trigger, or for separate monitoring).") });
  const idle = kid(settings, "IdleSettings");
  if (idle && isTrue(txt(settings, "RunOnlyIfIdle"))) st.push(L(lang, "（有閒置條件，細節看 IdleSettings）", "(There are idle conditions; see IdleSettings for details)"));

  return {
    ok: true,
    report: {
      name: txt(reg, "URI") ?? "",
      description: txt(reg, "Description") ?? "",
      author: txt(reg, "Author") ?? "",
      runAs,
      triggers,
      actions,
      settings: st,
      flags,
    },
  };
}

/** 範例：常駐網站伺服器，故意留幾個常見的設定，貼上就能看到解讀 */
const SAMPLE = (desc: string) => `<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.4" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <RegistrationInfo>
    <URI>\\MyWebServer</URI>
    <Description>${desc}</Description>
  </RegistrationInfo>
  <Triggers>
    <BootTrigger>
      <Delay>PT30S</Delay>
    </BootTrigger>
    <CalendarTrigger>
      <StartBoundary>2026-01-01T03:00:00</StartBoundary>
      <ScheduleByDay>
        <DaysInterval>1</DaysInterval>
      </ScheduleByDay>
    </CalendarTrigger>
  </Triggers>
  <Principals>
    <Principal id="Author">
      <UserId>S-1-5-18</UserId>
      <RunLevel>HighestAvailable</RunLevel>
    </Principal>
  </Principals>
  <Settings>
    <MultipleInstancesPolicy>IgnoreNew</MultipleInstancesPolicy>
    <DisallowStartIfOnBatteries>true</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>true</StopIfGoingOnBatteries>
    <ExecutionTimeLimit>PT72H</ExecutionTimeLimit>
    <RestartOnFailure>
      <Interval>PT1M</Interval>
      <Count>3</Count>
    </RestartOnFailure>
  </Settings>
  <Actions Context="Author">
    <Exec>
      <Command>node</Command>
      <Arguments>server.js</Arguments>
    </Exec>
  </Actions>
</Task>`;
export const SAMPLE_TASK_XML = SAMPLE("常駐的網站伺服器");
export const SAMPLE_TASK_XML_EN = SAMPLE("Always-on web server");
