// test-server 的「重的步驟」排隊（2026-12-02）：build 跟 E2E 同時只能有幾台在跑，其他照順序等。
//
// 為什麼：總機同時派十個工人，每個都用 test-server.js build＋E2E。12/02 凌晨 7 台一起 build＋E2E，CPU 連續 100%、RAM 85%、
// 138 個 node 行程，同一段時間正式站部署的「產生靜態頁」從 7.6 秒變成 111 秒（next build 一台就開 19 個 worker 吃滿 i7-12700）。
// 使用者：「讓他們 10 個人跑程式，編譯少一點人排隊不錯！」——寫程式照樣平行，只有 build／E2E 排隊。
//
// 做法（跨行程、不會卡死）：
// - 每一種步驟一個資料夾（<dir>/build、<dir>/e2e），排隊＝在裡面建一張號碼牌 <序號>.json（pid、port、資料夾、開始排的時間）
// - 序號用「目前最大號＋1」配合 fs 的獨佔建檔（wx）拿，兩個行程同時拿不會拿到同一號；排在前面的永遠是先來的
// - 序號最小的 N 張（N＝名額）可以跑，其餘等；跑完刪牌子，後面的自動往前遞補
// - 心跳：持有者每 10 秒摸一下自己的牌子（mtime）。pid 不在了、或心跳超過 2 分鐘沒更新（pid 被別的程式重用）＝死掉的牌子，誰看到誰刪
// - 部署優先：data/deploying.lock 存在時，還沒開始的一律不開始（已經在跑的不打斷）
// - 等待時間用歷史（最近 10 次的中位數）估；每 30 秒印一次「前面還有 N 個，大約等 M 分鐘」；逾時放棄並說是誰擋著
// - E2E 依 CPU（2026-12-07，使用者：「一次只能跑一台 E2E 改成照 CPU 性能」）：名額由呼叫端算（test-server：floor(執行緒/6)，1～4），
//   輪到時（排在前 N 名）再問 gate 一次負載夠不夠（CPU、可用記憶體），不夠就下一輪再看；**目前沒有人在跑時一律放行**（不會餓死）。
//   build 不受影響（固定 1 台，next build 一台就吃滿 CPU）
// - 總機優先（exclusive，總機合併模式的完整 E2E）：2026-12-08 使用者「Build跟e2e下限兩台，避免一台卡住整個進度」——
//   以前是完全獨佔（等全部跑完才開始、跑的時候別人全等），一台卡住就全部卡住。現在改成「優先＋最多再陪 1 台」：
//   在跑的剩 ≤1 台它就開始；它在跑時旁邊最多再開 1 台；它在排時排在它後面的先不開始（讓在跑的數量降下來）。任何時候至少能有 2 台在跑
// - 等待的原因寫在自己的牌子上（wait），看板跟終端機講的是同一件事
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");

const HEARTBEAT_MS = 10_000;
const STALE_MS = 2 * 60_000;
const DEFAULT_MIN = { build: 3, e2e: 5 }; // 沒有歷史時的預估（分鐘）：build 平常 2 分多鐘，E2E 全跑約 5 分鐘
const HISTORY_KEEP = 10;
const MERGE_COMPANIONS = 1; // 總機的完整 E2E 在跑時，旁邊最多再開幾台工人的（2026-12-08：下限兩台）

/** pid 還活著嗎。EPERM＝活著但不是自己的（別的使用者），也算活著 */
function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e && e.code === "EPERM";
  }
}

const ticketName = (seq) => `${String(seq).padStart(8, "0")}.json`;
const seqOf = (name) => (/^\d{8}\.json$/.test(name) ? Number(name.slice(0, 8)) : null);

/**
 * 輪不輪得到（不含負載檢查）：純函式，給 acquire 跟測試用。
 * @param {{ seq: number, startedAt?: number, exclusive?: boolean }[]} list  照序號排好的牌子
 * @param {number} mySeq
 * @param {{ slots: number, deploying?: boolean }} o
 * contended＝有別人在跑、或排在我前面（同一刻一起輪到的）：這時才要量負載。
 *   只有「排第一、而且沒人在跑」的那一台免量直接開始（不會餓死）；同時排進來的第二台要等第一台真的開始、再量一次負載
 *   （2026-12-07 實測：兩台同一秒排隊，以前兩台都看到「沒人在跑」一起免量開始，CPU 衝到 100%）
 * @returns {{ ok: boolean, why: "deploying" | "exclusive-running" | "exclusive-ahead" | "exclusive-wait" | "slots" | "gone" | null, othersRunning: number, contended?: boolean }}
 */
function decide(list, mySeq, { slots, deploying = false }) {
  const idx = list.findIndex((t) => t.seq === mySeq);
  const others = list.filter((t) => t.seq !== mySeq);
  const othersRunning = others.filter((t) => t.startedAt).length;
  if (idx < 0) return { ok: false, why: "gone", othersRunning };
  if (deploying) return { ok: false, why: "deploying", othersRunning };
  const me = list[idx];
  const exRunning = others.some((t) => t.startedAt && t.exclusive);
  if (me.exclusive) {
    // 另一個總機的也在跑／排在前面：照順序
    if (exRunning || others.some((t) => t.exclusive && t.seq < mySeq)) return { ok: false, why: "exclusive-ahead", othersRunning };
    // 優先：不管排第幾，在跑的剩 MERGE_COMPANIONS 台以下就開始
    return othersRunning <= MERGE_COMPANIONS
      ? { ok: true, why: null, othersRunning, contended: othersRunning > 0 }
      : { ok: false, why: "exclusive-wait", othersRunning };
  }
  if (others.some((t) => t.exclusive && !t.startedAt && t.seq < mySeq)) return { ok: false, why: "exclusive-ahead", othersRunning };
  if (exRunning) {
    // 總機的在跑：旁邊最多再 MERGE_COMPANIONS 台，照工人自己的排隊順序
    const waitingAhead = others.filter((t) => !t.exclusive && !t.startedAt && t.seq < mySeq).length;
    const companions = others.filter((t) => t.startedAt && !t.exclusive).length;
    if (companions >= MERGE_COMPANIONS || waitingAhead >= MERGE_COMPANIONS - companions) return { ok: false, why: "exclusive-running", othersRunning };
    return { ok: true, why: null, othersRunning, contended: true };
  }
  if (idx >= slots || othersRunning >= slots) return { ok: false, why: "slots", othersRunning };
  return { ok: true, why: null, othersRunning, contended: othersRunning > 0 || idx > 0 };
}

/** 先寫暫存檔再改名：別的行程讀到的一定是完整的 JSON（讀到一半會被當成「剛建好還沒寫內容」）。成功回 true */
function writeTicket(file, obj) {
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    fs.writeFileSync(tmp, JSON.stringify(obj));
    fs.renameSync(tmp, file);
    return true;
  } catch {
    fs.rmSync(tmp, { force: true });
    return false;
  }
}

/**
 * @param {object} o
 * @param {string} o.dir        排隊資料夾（底下每種步驟一個子資料夾，加上 history.json）
 * @param {Record<string, number>} [o.slots]  每種步驟的名額，預設 build 2、e2e 2
 * @param {() => boolean} [o.deploying]       正在部署嗎（部署時不開始新的）
 * @param {(kind: string) => Promise<{ ok: boolean, reason?: string, cpuPct?: number, freeGb?: number }>} [o.gate]
 *        輪到時再看一次負載（有別人在跑才問；沒人在跑一律放行）。沒給＝不看負載
 * @param {Record<string, string>} [o.basis]  名額怎麼來的（e2e：「依 CPU：20 執行緒」），等待訊息、看板用
 * @param {() => { cpuPct: number | null, freeGb: number }} [o.current]  現在的負載（不阻塞的量法），有 basis 的步驟等待時一起印
 * @param {(pid: number) => boolean} [o.isAlive]
 * @param {() => number} [o.now]
 */
function createQueue({ dir, slots = {}, deploying = () => false, gate = null, basis = {}, current = null, isAlive = pidAlive, now = Date.now }) {
  const slotsOf = (kind) => Math.max(1, Math.floor(slots[kind] ?? 2));
  const kindDir = (kind) => path.join(dir, kind);
  const historyFile = path.join(dir, "history.json");

  /** 讀某種步驟的全部牌子（照序號排），順便刪掉死掉的 */
  function tickets(kind) {
    const d = kindDir(kind);
    let names;
    try {
      names = fs.readdirSync(d);
    } catch {
      return [];
    }
    const out = [];
    for (const name of names) {
      const seq = seqOf(name);
      if (seq === null) {
        // update() 寫到一半被硬砍留下的暫存檔：放超過 2 分鐘就清掉
        if (name.endsWith(".tmp")) {
          try {
            if (now() - fs.statSync(path.join(d, name)).mtimeMs > STALE_MS) fs.rmSync(path.join(d, name), { force: true });
          } catch {
            // 剛被刪
          }
        }
        continue;
      }
      const file = path.join(d, name);
      let st;
      try {
        st = fs.statSync(file);
      } catch {
        continue; // 剛被刪
      }
      let info = null;
      try {
        info = JSON.parse(fs.readFileSync(file, "utf8"));
      } catch {
        // 剛建好還沒寫進內容（獨佔建檔跟寫入之間）：10 秒內當它是活的，之後當垃圾
      }
      const fresh = now() - st.mtimeMs < STALE_MS;
      const dead = info ? !isAlive(info.pid) || !fresh : now() - st.mtimeMs > HEARTBEAT_MS;
      if (dead) {
        fs.rmSync(file, { force: true });
        continue;
      }
      out.push({ seq, file, ...(info ?? { pid: 0 }) });
    }
    return out.toSorted((x, y) => x.seq - y.seq);
  }

  /** 拿號碼牌：最大號＋1，獨佔建檔（同一號只有一個行程建得起來，建不起來就重讀再拿） */
  function enqueue(kind, info) {
    fs.mkdirSync(kindDir(kind), { recursive: true });
    for (let tries = 0; tries < 100; tries++) {
      const list = tickets(kind);
      const seq = (list.at(-1)?.seq ?? 0) + 1;
      const file = path.join(kindDir(kind), ticketName(seq));
      let fd;
      try {
        fd = fs.openSync(file, "wx");
      } catch (e) {
        if (e.code === "EEXIST") continue;
        throw e;
      }
      const ticket = { kind, pid: process.pid, enqueuedAt: now(), ...info };
      fs.writeSync(fd, JSON.stringify(ticket));
      fs.closeSync(fd);
      return { seq, file, ...ticket };
    }
    throw new Error(`排隊拿號碼牌失敗（${kindDir(kind)}）`);
  }

  function readHistory() {
    try {
      return JSON.parse(fs.readFileSync(historyFile, "utf8"));
    } catch {
      return {};
    }
  }

  /** 這種步驟平常要幾毫秒（最近 10 次的中位數，沒紀錄用預設值） */
  function typicalMs(kind) {
    const xs = (readHistory()[kind] ?? []).filter((x) => x > 0).toSorted((a, b) => a - b);
    if (xs.length === 0) return (DEFAULT_MIN[kind] ?? 3) * 60_000;
    return xs[Math.floor(xs.length / 2)];
  }

  /**
   * 這種步驟的歷史：ms＝最近 10 次花的毫秒（typicalMs 用這個）；runs＝同樣最近 10 次，多記這次跑了幾項（E2E 的測試數；沒記到是 null）。
   * 2026-12-07 起才記 runs：看板要說明「平常約 N 秒」是什麼樣本（只跑 1、2 支的小測試也平均進去會失真），並算每項平均幾秒
   */
  function history(kind) {
    const h = readHistory();
    const ms = (h[kind] ?? []).filter((x) => typeof x === "number" && x > 0);
    const runs = ((h.runs ?? {})[kind] ?? []).filter((r) => r && r.ms > 0).map((r) => ({ ms: r.ms, items: r.items > 0 ? r.items : null }));
    return { ms, runs };
  }

  /** @param {{ items?: number | null }} [extra]  這次跑了幾項（E2E 的測試數） */
  function record(kind, ms, extra = {}) {
    const h = readHistory();
    h[kind] = [...(h[kind] ?? []), Math.round(ms)].slice(-HISTORY_KEEP);
    h.runs = { ...(h.runs ?? {}) };
    h.runs[kind] = [...(h.runs[kind] ?? []), { ms: Math.round(ms), items: extra.items > 0 ? extra.items : null }].slice(-HISTORY_KEEP);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${historyFile}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(h));
    fs.renameSync(tmp, historyFile);
  }

  /**
   * 目前狀態：誰在跑、誰在排、我前面幾個、大約等多久。
   * 估法：在跑的各剩「平常時間－已跑時間」（至少 30 秒），排在我前面的依序接上最早空出來的名額，我等到下一個空出來的名額為止
   */
  function status(kind, mySeq = Infinity) {
    const list = tickets(kind);
    const n = slotsOf(kind);
    // 在跑＝有 startedAt 的（不看位置：名額依 CPU 算，各行程算出來的 N 可能不同）
    const running = list.filter((t) => t.startedAt);
    const waiting = list.filter((t) => !running.includes(t));
    const ahead = waiting.filter((t) => t.seq < mySeq);
    const typ = typicalMs(kind);
    const free = running.slice(0, n).map((t) => Math.max(30_000, typ - (now() - t.startedAt)));
    while (free.length < n) free.push(0);
    for (let i = 0; i < ahead.length; i++) {
      free.sort((a, b) => a - b);
      free[0] += typ;
    }
    free.sort((a, b) => a - b);
    // 前 n 張裡還沒開始的（例如等部署）不算「在我前面排隊」，但我也還沒輪到：等時間照上面算
    return { kind, slots: n, basis: basis[kind] ?? null, running, waiting, ahead: ahead.length, etaMs: list.findIndex((t) => t.seq === mySeq) < n ? 0 : free[0], typicalMs: typ };
  }

  /**
   * 排隊直到輪到自己。回傳 release()：做完一定要呼叫（行程結束時也會自動刪牌子）
   * @param {string} kind  "build" | "e2e"
   * @param {object} info  寫進牌子的資訊（port、root），list 會顯示
   * @param {object} [opt]
   * @param {number} [opt.timeoutMs]  預設 30 分鐘
   * @param {number} [opt.pollMs]     預設 2 秒
   * @param {number} [opt.reportMs]   多久印一次進度，預設 30 秒
   * @param {(s: object) => void} [opt.onWait]  進度回呼（預設 console.log）
   */
  async function acquire(kind, info = {}, opt = {}) {
    const { timeoutMs = 30 * 60_000, pollMs = 2000, reportMs = 30_000, onWait = (s) => console.log(describeWait(s)) } = opt;
    const me = enqueue(kind, info);
    let released = false;
    const touch = () => {
      try {
        const t = new Date();
        fs.utimesSync(me.file, t, t);
      } catch {
        // 牌子被當成死掉刪了（例如電腦睡著超過 2 分鐘）：下一輪檢查會發現、重拿
      }
    };
    const beat = setInterval(touch, HEARTBEAT_MS);
    beat.unref();
    const onExit = () => fs.rmSync(me.file, { force: true });
    process.on("exit", onExit);
    const release = () => {
      if (released) return;
      released = true;
      clearInterval(beat);
      process.off("exit", onExit);
      fs.rmSync(me.file, { force: true });
    };

    const t0 = now();
    let lastReport = -Infinity;
    let lastWait = "";
    /** 等待的原因寫在牌子上（看板讀）；原因沒變不重寫 */
    const noteWait = (reason) => {
      if (reason === lastWait) return;
      lastWait = reason;
      writeTicket(me.file, { kind, pid: process.pid, enqueuedAt: me.enqueuedAt, ...info, ...(reason ? { wait: reason } : {}) });
    };
    try {
      for (;;) {
        if (!fs.existsSync(me.file)) {
          // 被別人當死掉刪了：用原本的時間重新拿一張（會排到最後，但不會卡死）
          const again = enqueue(kind, info);
          me.seq = again.seq;
          me.file = again.file;
        }
        const dep = deploying();
        const d = decide(tickets(kind), me.seq, { slots: slotsOf(kind), deploying: dep });
        /** @type {{ ok: boolean, reason?: string, cpuPct?: number, freeGb?: number } | null} */
        let load = null;
        // 輪到了而且有別人在跑（或排在我前面、同一刻輪到）：再看一次負載（排第一又沒人在跑一律放行，不會餓死）
        if (d.ok && d.contended && gate) {
          load = await gate(kind);
          // 量負載要幾秒：量完再確認一次還輪得到（這段時間可能有總機的排進來、或名額被別人拿走）
          if (load.ok) Object.assign(d, decide(tickets(kind), me.seq, { slots: slotsOf(kind), deploying: deploying() }));
        }
        if (d.ok && (!load || load.ok)) {
          const startedAt = now();
          let cur = { kind, pid: process.pid, enqueuedAt: me.enqueuedAt, ...info, startedAt };
          fs.writeFileSync(me.file, JSON.stringify(cur));
          /**
           * 在牌子上多寫幾個欄位（2026-12-07：E2E 進度 progress: { done, total, at }，看板讀）。
           * 已經 release、或牌子不在了就不寫（不然會把刪掉的牌子又建回來）；寫不進去（例如被鎖）回 false，下一次再寫
           */
          const update = (patch) => {
            if (released || !fs.existsSync(me.file)) return false;
            cur = { ...cur, ...patch };
            return writeTicket(me.file, cur);
          };
          return { release, update, waitedMs: startedAt - t0, startedAt };
        }
        const why = d.ok ? "load" : d.why;
        noteWait(waitReason(why, load));
        if (now() - t0 >= timeoutMs) {
          const s = status(kind, me.seq);
          throw new Error(timeoutMessage(s, timeoutMs, dep, now()));
        }
        if (now() - lastReport >= reportMs) {
          lastReport = now();
          // 現在的負載：不阻塞的量法量不到（剛開始、區間太短）就用剛剛負載檢查量到的
          let cur = basis[kind] && current ? current() : null;
          if (cur && cur.cpuPct === null && load) cur = { cpuPct: load.cpuPct, freeGb: load.freeGb };
          onWait({ ...status(kind, me.seq), deploying: dep, waitedMs: now() - t0, why, load, reason: waitReason(why, load), current: cur });
        }
        touch();
        await sleep(pollMs);
      }
    } catch (e) {
      release();
      throw e;
    }
  }

  return { acquire, status, tickets, record, history, typicalMs, slotsOf };
}

/** 等的原因 → 一句話（寫在牌子上、終端機也印這句） */
function waitReason(why, load) {
  switch (why) {
    case "deploying":
      return "正式站正在部署，部署優先";
    case "exclusive-running":
      return "總機的完整 E2E 在跑，旁邊只再開 1 台：等那台空出來";
    case "exclusive-ahead":
      return "前面有總機的完整 E2E（優先），排在它後面";
    case "exclusive-wait":
      return "總機的完整 E2E 優先：等在跑的剩 1 台就開始";
    case "load":
      return load?.reason ?? "機器太忙，等負載降下來";
    case "slots":
      return "名額滿了";
    default:
      return "";
  }
}

const minutes = (ms) => (ms < 60_000 ? "不到 1" : String(Math.round(ms / 60_000)));
const etaMinutes = (ms) => (ms < 60_000 ? "不到 1" : String(Math.ceil(ms / 60_000))); // 估計寧可多報
const label = { build: "build", e2e: "E2E" };

/**
 * 排隊中每 30 秒印的那句。s.basis＝名額怎麼來的（「依 CPU：20 執行緒」）、s.current＝現在的負載（{ cpuPct, freeGb }），有給才印
 */
function describeWait(s) {
  const cap = s.basis ? `同時最多 ${s.slots} 台（${s.basis}）` : `同時 ${s.slots} 台`;
  // CPU 量不到（剛開始排、區間太短）就只印記憶體
  const cpu = s.current && s.current.cpuPct !== null && s.current.cpuPct !== undefined ? ` CPU ${s.current.cpuPct}%、` : "";
  const now = s.current ? `，現在${cpu}可用記憶體 ${s.current.freeGb} GB` : "";
  const head = `排隊等 ${label[s.kind] ?? s.kind}（${cap}${now}，已等 ${minutes(s.waitedMs)} 分鐘）`;
  if (s.deploying) return `${head}：正式站正在部署，部署優先，做完才開始`;
  const who = s.running.map((t) => `:${t.port ?? "?"}${t.exclusive ? "（總機優先）" : ""}`).join("、") || "無";
  const reason = s.reason && s.why !== "slots" ? `${s.reason}；` : "";
  return `${head}：${reason}前面還有 ${s.ahead} 個，在跑的 ${who}，大約再等 ${etaMinutes(s.etaMs)} 分鐘`;
}

function timeoutMessage(s, timeoutMs, dep, now) {
  const head = `排隊等 ${label[s.kind] ?? s.kind} 超過 ${Math.round(timeoutMs / 60_000)} 分鐘，放棄`;
  if (dep) return `${head}：正式站一直在部署（data/deploying.lock 還在）。等部署做完再跑一次`;
  const who = s.running
    .map((t) => `:${t.port ?? "?"}（pid ${t.pid}，${path.basename(t.root ?? "?")}，已跑 ${minutes(now - t.startedAt)} 分鐘）`)
    .join("、");
  return `${head}：在跑的 ${who || "無"}，前面還有 ${s.ahead} 個在排。有人卡住的話看 node scripts/test-server.js list；` +
    `急的話可以 TEST_QUEUE_TIMEOUT_MIN=60 再跑一次`;
}

module.exports = { createQueue, decide, waitReason, pidAlive, describeWait, HEARTBEAT_MS, STALE_MS };
