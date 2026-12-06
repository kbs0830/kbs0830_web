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
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { setTimeout: sleep } = require("node:timers/promises");

const HEARTBEAT_MS = 10_000;
const STALE_MS = 2 * 60_000;
const DEFAULT_MIN = { build: 3, e2e: 5 }; // 沒有歷史時的預估（分鐘）：build 平常 2 分多鐘，E2E 全跑約 5 分鐘
const HISTORY_KEEP = 10;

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
 * @param {object} o
 * @param {string} o.dir        排隊資料夾（底下每種步驟一個子資料夾，加上 history.json）
 * @param {Record<string, number>} [o.slots]  每種步驟的名額，預設 build 2、e2e 2
 * @param {() => boolean} [o.deploying]       正在部署嗎（部署時不開始新的）
 * @param {(pid: number) => boolean} [o.isAlive]
 * @param {() => number} [o.now]
 */
function createQueue({ dir, slots = {}, deploying = () => false, isAlive = pidAlive, now = Date.now }) {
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
    const running = list.slice(0, n).filter((t) => t.startedAt);
    const waiting = list.filter((t) => !running.includes(t));
    const ahead = waiting.filter((t) => t.seq < mySeq);
    const typ = typicalMs(kind);
    const free = list.slice(0, n).map((t) => (t.startedAt ? Math.max(30_000, typ - (now() - t.startedAt)) : 0));
    while (free.length < n) free.push(0);
    for (let i = 0; i < ahead.length; i++) {
      free.sort((a, b) => a - b);
      free[0] += typ;
    }
    free.sort((a, b) => a - b);
    // 前 n 張裡還沒開始的（例如等部署）不算「在我前面排隊」，但我也還沒輪到：等時間照上面算
    return { kind, slots: n, running, waiting, ahead: ahead.length, etaMs: list.findIndex((t) => t.seq === mySeq) < n ? 0 : free[0], typicalMs: typ };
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
    try {
      for (;;) {
        if (!fs.existsSync(me.file)) {
          // 被別人當死掉刪了：用原本的時間重新拿一張（會排到最後，但不會卡死）
          const again = enqueue(kind, info);
          me.seq = again.seq;
          me.file = again.file;
        }
        const list = tickets(kind);
        const idx = list.findIndex((t) => t.seq === me.seq);
        const dep = deploying();
        if (idx >= 0 && idx < slotsOf(kind) && !dep) {
          const startedAt = now();
          let cur = { kind, pid: process.pid, enqueuedAt: me.enqueuedAt, ...info, startedAt };
          fs.writeFileSync(me.file, JSON.stringify(cur));
          /**
           * 在牌子上多寫幾個欄位（2026-12-07：E2E 進度 progress: { done, total, at }，看板讀）。
           * 先寫暫存檔再改名：別的行程讀到的一定是完整的 JSON（讀到一半會被當成「剛建好還沒寫內容」）。
           * 已經 release、或牌子不在了就不寫（不然會把刪掉的牌子又建回來）；寫不進去（例如被鎖）回 false，下一次再寫
           */
          const update = (patch) => {
            if (released || !fs.existsSync(me.file)) return false;
            cur = { ...cur, ...patch };
            const tmp = `${me.file}.${process.pid}.tmp`;
            try {
              fs.writeFileSync(tmp, JSON.stringify(cur));
              fs.renameSync(tmp, me.file);
              return true;
            } catch {
              fs.rmSync(tmp, { force: true });
              return false;
            }
          };
          return { release, update, waitedMs: startedAt - t0, startedAt };
        }
        if (now() - t0 >= timeoutMs) {
          const s = status(kind, me.seq);
          throw new Error(timeoutMessage(s, timeoutMs, dep, now()));
        }
        if (now() - lastReport >= reportMs) {
          lastReport = now();
          onWait({ ...status(kind, me.seq), deploying: dep, waitedMs: now() - t0 });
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

const minutes = (ms) => (ms < 60_000 ? "不到 1" : String(Math.round(ms / 60_000)));
const etaMinutes = (ms) => (ms < 60_000 ? "不到 1" : String(Math.ceil(ms / 60_000))); // 估計寧可多報
const label = { build: "build", e2e: "E2E" };

function describeWait(s) {
  const head = `排隊等 ${label[s.kind] ?? s.kind}（同時 ${s.slots} 台，已等 ${minutes(s.waitedMs)} 分鐘）`;
  if (s.deploying) return `${head}：正式站正在部署，部署優先，做完才開始`;
  const who = s.running.map((t) => `:${t.port ?? "?"}`).join("、") || "無";
  return `${head}：前面還有 ${s.ahead} 個，在跑的 ${who}，大約再等 ${etaMinutes(s.etaMs)} 分鐘`;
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

module.exports = { createQueue, pidAlive, describeWait, HEARTBEAT_MS, STALE_MS };
