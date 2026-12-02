// 總機的「工人看板」命令列工具（2026-12-02）。CommonJS。資料檔 data/dispatch.json，後台 /admin/workers 每 15 秒讀一次，使用者在手機上看。
// 總機（kbs-dispatch）派工、工人換狀態、合併完時各呼叫一次；工人自己的 git 進度、測試排隊、部署網頁會自己即時讀，不用在這裡寫。
//
// 用法：
//   node scripts/dispatch-status.js set <名字> --task "一句話任務" --state working|queued|review|blocked|merged
//        [--model sonnet] [--note "總機的備註"] [--session local_xxx] [--branch claude/xxx]
//        新的名字＝新增（沒給 --state 當 working）；已有的名字只改有給的欄位；--note "" 可以清掉備註
//   node scripts/dispatch-status.js remove <名字>     移除（通常合併、收完 worktree 後）
//   node scripts/dispatch-status.js list [--json]      列出現在登記的工人
//
// state：working 工作中｜queued 排隊等測試｜review 做完等合併｜blocked 卡住要你決定｜merged 已合併
// 名字：英數、底線、點、連字號、中文。建議跟 worktree 資料夾名一樣（網頁用名字或 branch 對應到 worktree 顯示 git 進度）。
// DISPATCH_FILE 可以換檔案（測試用）。在 worktree 裡跑也是寫正式站資料夾的 data/（worktree 沒有 data/）。
const { STATES, STATE_LABEL, dispatchFile, readWorkers, applySet, applyRemove, update } = require("./lib/dispatch");
const { twStamp } = require("./lib/tw-time");

function parseArgs(args) {
  const out = { _: [] };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith("--")) { out._.push(a); continue; }
    const key = a.slice(2);
    const next = args[i + 1];
    if (next === undefined || (next.startsWith("--") && next.length > 2)) out[key] = true;
    else { out[key] = next; i++; }
  }
  return out;
}

const fail = (msg) => { console.error(msg); process.exit(1); };

async function main() {
  const [cmd = "list", ...rest] = process.argv.slice(2);
  const a = parseArgs(rest);
  if (cmd === "set") {
    const name = a._[0];
    if (!name) fail("用法：node scripts/dispatch-status.js set <名字> --task … --state …");
    const fields = {};
    for (const k of ["task", "state", "model", "note", "session", "branch"]) {
      if (a[k] === true) fail(`--${k} 後面要接內容`);
      if (typeof a[k] === "string") fields[k] = a[k];
    }
    try {
      const next = await update((ws) => applySet(ws, name, fields));
      const w = next.find((x) => x.name === name);
      console.log(`已登記 ${w.name}：${STATE_LABEL[w.state]}｜${w.task || "（沒寫任務）"}`);
    } catch (e) {
      fail(e.message);
    }
  } else if (cmd === "remove") {
    if (!a._[0]) fail("用法：node scripts/dispatch-status.js remove <名字>");
    try {
      await update((ws) => applyRemove(ws, a._[0]));
      console.log(`已移除 ${a._[0]}`);
    } catch (e) {
      fail(e.message);
    }
  } else if (cmd === "list") {
    const ws = readWorkers();
    if (a.json) return console.log(JSON.stringify(ws, null, 2));
    if (ws.length === 0) return console.log(`沒有登記的工人（${dispatchFile()}）`);
    for (const w of ws) {
      console.log(`${w.name}  [${STATE_LABEL[w.state]}]  ${w.model || "-"}  ${w.updatedAt ? twStamp(w.updatedAt) : "-"}`);
      if (w.task) console.log(`    ${w.task}`);
      if (w.note) console.log(`    備註：${w.note}`);
      if (w.branch) console.log(`    branch：${w.branch}`);
    }
  } else {
    fail(`不認得的指令 ${cmd}。可用：set｜remove｜list（狀態：${STATES.join("｜")}）`);
  }
}

void main();
