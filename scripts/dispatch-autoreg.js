// 工人看板自動登記（2026-12-07）。CommonJS。Claude Code 的 PostToolUse hook（.claude/settings.json）呼叫，stdin 是 hook 的 JSON。
//
// 為什麼：看板的登記（data/dispatch.json）原本靠總機每次派工／換狀態時手動跑 dispatch-status.js，
// 12/07 總機 03:09 之後就沒再寫，使用者看到的看板落後兩個多小時；還有一個做完的工人（freeway-archive）被封存、commit 沒合併，看板上一直是「工作中」。
// 現在：
//   - mcp__ccd_session__start_session 成功 → 用回傳的 name／session id、輸入的 title／model／effort 登記成「工作中」
//   - mcp__ccd_session_mgmt__archive_session 成功 → 找到 session 相同的那筆：已合併的只補備註；
//     其他狀態改成「做完等合併」並註明「封存時還沒標合併，確認有沒有漏合」（避免 freeway-archive 那種漏合）
// 狀態的其他變化（等合併、卡住、已合併）照舊由總機用 dispatch-status.js 寫。
// 任何錯誤都吞掉、exit 0：hook 不能擋住總機的工作。

const { readWorkers, applySet, update } = require("./lib/dispatch");
const { twStamp } = require("./lib/tw-time");

const MODEL = [
  [/fable/i, "Fable"],
  [/opus/i, "Opus"],
  [/sonnet/i, "Sonnet"],
  [/haiku/i, "Haiku"],
];

/** claude-sonnet-5-5 ＋ medium → "Sonnet 5.5 / medium" */
function modelLabel(model, effort) {
  let m = "";
  if (typeof model === "string" && model) {
    const hit = MODEL.find(([re]) => re.test(model));
    const ver = /(\d+)[-.](\d+)/.exec(model);
    m = hit ? `${hit[1]}${ver ? ` ${ver[1]}.${ver[2]}` : ""}` : model;
  }
  if (typeof effort === "string" && effort) m = m ? `${m} / ${effort}` : `（同總機）/ ${effort}`;
  return m;
}

function responseText(r) {
  if (typeof r === "string") return r;
  if (Array.isArray(r)) return r.map(responseText).join("\n");
  if (r && typeof r === "object") {
    if (typeof r.text === "string") return r.text;
    if (r.content) return responseText(r.content);
    return JSON.stringify(r);
  }
  return "";
}

/** 從 hook 輸入算出要做的登記；回傳 null＝不用動。拆出來給單元測試 */
function plan(input, workers, now = Date.now()) {
  const tool = input?.tool_name ?? "";
  const ti = input?.tool_input ?? {};
  const text = responseText(input?.tool_response);
  if (tool.endsWith("__start_session")) {
    const m = /session_id:\s*(local_[\w-]+)(?:,\s*name:\s*([\w.-]+))?/.exec(text);
    if (!m || !/^Started session/m.test(text)) return null; // 只是提議卡、或被拒絕：還沒開始
    const name = m[2] || m[1].slice(6, 14);
    const fields = { state: "working", session: m[1] };
    if (typeof ti.title === "string" && ti.title) fields.task = ti.title;
    const model = modelLabel(ti.model, ti.effort);
    if (model) fields.model = model;
    return { name, fields };
  }
  if (tool.endsWith("__archive_session")) {
    if (!/^Archived session/m.test(text)) return null;
    const id = typeof ti.session_id === "string" ? ti.session_id : "";
    const w = workers.find((x) => x.session === id);
    if (!w) return null;
    const stamp = `${twStamp(now)} session 已封存`;
    if (w.state === "merged") return { name: w.name, fields: { note: w.note ? `${w.note}；${stamp}` : stamp } };
    return { name: w.name, fields: { state: "review", note: `⚠ 封存時還沒標合併，確認有沒有漏合（${stamp}）${w.note ? `；原備註：${w.note}` : ""}` } };
  }
  return null;
}

async function main() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  const p = plan(JSON.parse(raw), readWorkers());
  if (p) await update((ws) => applySet(ws, p.name, p.fields));
}

if (require.main === module) {
  main().catch(() => {}).finally(() => process.exit(0));
}

module.exports = { plan, modelLabel };
