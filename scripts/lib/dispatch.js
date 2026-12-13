// 總機的「工人看板」資料（data/dispatch.json）讀寫：scripts/dispatch-status.js（命令列）跟後台 /admin/workers（網頁）共用。CommonJS。
// 2026-12-02：使用者在外面用手機想看總機派出去的工人做到哪（「寫一個什麼 html 讓我即時監看」）。
//
// 檔案格式：{ "version": 1, "workers": [ { name, task, state, model, note, session, branch, updatedAt(ms) } ] }
// 寫入：先拿鎖（<檔案>.lock，獨佔建檔）→ 讀 → 改 → 寫 .tmp 再改名；好幾個行程同時寫不會蓋掉彼此。
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");

/** 狀態：工作中／排隊等測試／做完等合併／卡住要你決定／已合併 */
const STATES = ["working", "queued", "review", "blocked", "merged"];
const STATE_LABEL = { working: "工作中", queued: "排隊等測試", review: "做完等合併", blocked: "卡住要你決定", merged: "已合併" };
const MAX = { name: 60, task: 300, model: 40, note: 600, session: 80, branch: 200 };
const NAME_RE = /^[\w.\-一-鿿]+$/; // 英數、底線、點、連字號、中文；不放空白跟路徑符號

/** 正式站資料夾：在 .claude/worktrees/<名字> 裡跑時往上三層（worktree 沒有 data/） */
function mainRoot(repo = path.join(/*turbopackIgnore: true*/ __dirname, "..", "..")) {
  return /[\\/]\.claude[\\/]worktrees[\\/][^\\/]+$/.test(repo) ? path.resolve(repo, "../../..") : repo;
}

/** DISPATCH_FILE 可以換檔案（測試用）；沒設就是正式站資料夾的 data/dispatch.json */
function dispatchFile() {
  return process.env.DISPATCH_FILE || path.join(process.env.DATA_DIR || path.join(mainRoot(), "data"), "dispatch.json");
}

/** 把讀到的內容整理成合法的清單：壞掉的項目丟掉、欄位截長度、狀態不認得就當 working（網頁不能因為一筆壞資料整頁掛） */
function normalize(raw) {
  const list = raw && Array.isArray(raw.workers) ? raw.workers : [];
  const out = [];
  for (const w of list) {
    if (!w || typeof w.name !== "string" || !w.name) continue;
    const str = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");
    out.push({
      name: w.name.slice(0, MAX.name),
      task: str(w.task, MAX.task),
      state: STATES.includes(w.state) ? w.state : "working",
      model: str(w.model, MAX.model),
      note: str(w.note, MAX.note),
      session: str(w.session, MAX.session),
      branch: str(w.branch, MAX.branch),
      updatedAt: Number.isFinite(w.updatedAt) ? w.updatedAt : 0,
    });
  }
  return out;
}

function readWorkers(file = dispatchFile()) {
  try {
    return normalize(JSON.parse(fs.readFileSync(/* turbopackIgnore: true */ file, "utf8")));
  } catch {
    return [];
  }
}

/**
 * 新增或更新一個工人：只改有給的欄位，其他保留；新的工人預設 state=working。
 * fields 的值是 undefined 就不動；給空字串＝清掉。回傳新的清單。
 * @param {ReturnType<typeof normalize>} workers
 * @param {string} name
 * @param {Partial<Record<"task"|"state"|"model"|"note"|"session"|"branch", string|undefined>>} fields
 * @param {number} [now]
 */
function applySet(workers, name, fields, now = Date.now()) {
  if (typeof name !== "string" || !name || name.length > MAX.name || !NAME_RE.test(name)) {
    throw new Error(`名字只能是英數、底線、點、連字號、中文（最長 ${MAX.name} 字）：${JSON.stringify(name)}`);
  }
  if (fields.state !== undefined && !STATES.includes(fields.state)) {
    throw new Error(`--state 只能是 ${STATES.join("｜")}（拿到 ${JSON.stringify(fields.state)}）`);
  }
  for (const k of Object.keys(MAX)) {
    if (k !== "name" && typeof fields[k] === "string" && fields[k].length > MAX[k]) throw new Error(`--${k} 太長（最多 ${MAX[k]} 字）`);
  }
  const next = workers.map((w) => ({ ...w }));
  let w = next.find((x) => x.name === name);
  if (!w) {
    w = { name, task: "", state: "working", model: "", note: "", session: "", branch: "", updatedAt: now };
    next.push(w);
  }
  for (const k of ["task", "state", "model", "note", "session", "branch"]) if (fields[k] !== undefined) w[k] = fields[k];
  w.updatedAt = now;
  return next;
}

/** 移除一個工人；沒有這個名字就丟例外（打錯字要看得到） */
function applyRemove(workers, name) {
  if (!workers.some((w) => w.name === name)) throw new Error(`沒有這個工人：${name}`);
  return workers.filter((w) => w.name !== name);
}

/** 拿鎖 → 讀 → fn 改 → 原子寫入。鎖超過 10 秒當成上一個行程當掉留下的 */
async function update(fn, file = dispatchFile()) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const lock = `${file}.lock`;
  const t0 = Date.now();
  for (;;) {
    try {
      fs.closeSync(fs.openSync(lock, "wx"));
      break;
    } catch (e) {
      if (e.code !== "EEXIST") throw e;
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > 10_000) fs.rmSync(lock, { force: true });
      } catch {
        // 剛被別人刪掉
      }
      if (Date.now() - t0 > 5000) throw new Error(`dispatch.json 被鎖住（${lock}），5 秒內拿不到`);
      await sleep(50);
    }
  }
  try {
    const next = fn(readWorkers(file));
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ version: 1, workers: next }, null, 2));
    fs.renameSync(tmp, file);
    return next;
  } finally {
    fs.rmSync(lock, { force: true });
  }
}

module.exports = { STATES, STATE_LABEL, MAX, dispatchFile, normalize, readWorkers, applySet, applyRemove, update, mainRoot };
