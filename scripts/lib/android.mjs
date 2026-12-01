// Android 實機（adb 無線偵錯）共用：找 adb、挑裝置、adb forward 到 Chrome 的 DevTools socket、adb reverse 讓手機打桌機的 localhost。
// tablet-check.mjs（Tab S9+）、phone-check.mjs（Galaxy A21s）共用。
//
// 為什麼一定要「挑裝置」再加 -s：同一支手機開無線偵錯會同時出現兩行（`IP:port` 跟 mDNS 名稱 `adb-<序號>-xxxx._adb-tls-connect._tcp`），
// 插著 USB 線但沒按「允許 USB 偵錯」還會多一行 unauthorized；這時 adb 不加 -s 一律報「more than one device/emulator」
// （2026-11-30 接上 A21s 後實際遇到：平板腳本原本只看 `adb devices` 第一行、指令也沒帶 -s）。
// 這裡用 ro.serialno 把同一支的多條連線併成一個，挑 USB > IP:port > mDNS（mDNS 名稱偶爾解析慢）。
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** adb 位置：環境變數 ADB > Android SDK 預設位置（%LOCALAPPDATA%\Android\Sdk\platform-tools，不在 PATH）> PATH */
export function findAdb() {
  const sdk = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, "Android", "Sdk", "platform-tools", "adb.exe") : "";
  return process.env.ADB || (sdk && fs.existsSync(sdk) ? sdk : "adb");
}

const ADB = findAdb();
const run = (args, timeout = 30_000) => execFileSync(ADB, args, { encoding: "utf8", windowsHide: true, timeout }).trim();

const rank = (id) => (/^adb-.*\._adb-tls-connect\._tcp/.test(id) ? 2 : /^[\d.]+:\d+$/.test(id) ? 1 : 0);

/** 連著而且已授權（狀態 device）的實體裝置，同一支只留一行。另外回傳沒授權的那些（USB 沒按允許），給錯誤訊息用 */
export function listDevices() {
  const lines = run(["devices", "-l"]).split(/\r?\n/).slice(1).filter(Boolean);
  const unauthorized = lines.filter((l) => /\sunauthorized\b/.test(l)).map((l) => l.split(/\s+/)[0]);
  const bySerial = new Map();
  for (const l of lines) {
    if (!/\sdevice\b/.test(l)) continue;
    const id = l.split(/\s+/)[0];
    const model = (/model:(\S+)/.exec(l)?.[1] ?? "?").replaceAll("_", "-");
    let serial;
    try {
      serial = run(["-s", id, "shell", "getprop", "ro.serialno"], 10_000) || id;
    } catch {
      continue; // 剛斷線的連線（例如換了 Wi-Fi 的舊 IP:port）
    }
    const prev = bySerial.get(serial);
    if (!prev || rank(id) < rank(prev.id)) bySerial.set(serial, { id, serial, model });
  }
  return { devices: [...bySerial.values()], unauthorized };
}

/**
 * 挑一台：給 serial（adb 的裝置 id 或序號）就用那台；不然照 model 前綴（例 "SM-X" 平板、"SM-A217F" A21s）；
 * 都沒給而且只連著一台就用那台。找不到或不只一台就丟出看得懂的錯誤（列出連著的裝置）。
 */
export function pickDevice({ serial, model } = {}) {
  const { devices, unauthorized } = listDevices();
  const list = devices.map((d) => `${d.model}（${d.serial}，${d.id}）`).join("、") || "（沒有）";
  const hint = unauthorized.length ? `\n另外 ${unauthorized.join("、")} 是 unauthorized：USB 線插著但手機上還沒按「允許 USB 偵錯」（用無線偵錯的話可以不管）。` : "";
  let found;
  if (serial) found = devices.filter((d) => d.id === serial || d.serial === serial);
  else if (model) found = devices.filter((d) => d.model.startsWith(model));
  else found = devices;
  if (found.length === 1) return device(found[0]);
  const want = serial ? `--serial ${serial}` : model ? `型號 ${model}…` : "裝置";
  throw new Error(
    found.length === 0
      ? `找不到${want}。現在連著：${list}。${hint}\n沒有的話：手機「開發人員選項 → 無線偵錯」打開、跟桌機同一個 Wi-Fi，再 \`adb devices\` 看看（已配對過的會自動連上）。`
      : `${want}不只一台：${list}。用 --serial 指定。${hint}`,
  );
}

/**
 * 測試期間讓螢幕一直亮著，結束就關掉（2026-12-01 使用者：「測試手機要關螢幕，不然烙印」）。
 * - 期間：stay_on_while_plugged_in=7（插著電不自己休眠）＋叫醒螢幕
 * - 結束（跑完、丟例外、process.exit、Ctrl+C）：stay_on 一律設回 0——就算原本開著「開發人員選項 → 保持喚醒」，
 *   測試機閒置時也不該一直亮——再送 KEYCODE_SLEEP 把螢幕關掉
 * - 被強制結束（taskkill /F、Claude 的 TaskStop）時 Node 的 exit handler 不會跑：之前平板腳本就可能這樣把 stay_on=7 留在平板上。
 *   所以另外在手機上放一個 maxMinutes 後自己關螢幕的計時（nohup，桌機那邊的程式死掉也照樣跑），正常結束時把它砍掉
 * - 開始時先砍掉上一次留下的計時（被強制結束、或 --stay-on），不然它會在這次測到一半時把螢幕關掉
 * - 連續跑好幾支（例：全站淺色→深色→按鈕）時，中間那幾支加 `--stay-on`（或環境變數 PHONE_STAY_ON=1）：結束時不關螢幕，
 *   只把計時換成 10 分鐘——A21s 有鎖定密碼，關了螢幕就鎖住，下一支接不上（2026-12-01 實際遇到）；10 分鐘內沒有下一支接手就自己關。
 *   最後一支不要加
 * 回傳 release()：要提早關可以自己呼叫，重複呼叫沒關係
 */
const OFF = "settings put global stay_on_while_plugged_in 0; input keyevent KEYCODE_SLEEP";
// 計時就是 `sh -c 'sleep N; <OFF>'`，用 pgrep -f 找得回來。[s] 讓 pgrep 不會配到「下這個 pgrep 的那行指令」自己（不加的話 adb shell 會把自己砍掉，exit 143）。
// 先記下 sh 底下的 sleep 再砍 sh：只砍 sh 的話 sleep 會變孤兒留著；先砍 sleep 不行——sh 會接著跑後面的關螢幕指令
const killTimers = (shell) =>
  quiet(() => shell(`for p in $(pgrep -f "^sh -c sleep [0-9]+; [s]ettings put global stay_on_while_plugged_in 0"); do c=$(pgrep -P $p); kill $p; [ -n "$c" ] && kill $c; done; true`));
// </dev/null >/dev/null：背景程式不能佔著 adb shell 的輸入輸出，不然 adb 會等它結束（三小時）才回來
const startTimer = (shell, minutes) => quiet(() => shell(`nohup sh -c 'sleep ${minutes * 60}; ${OFF}' </dev/null >/dev/null 2>&1 &`));

export function keepAwake(shell, { maxMinutes = 180, stayOn = process.argv.includes("--stay-on") || process.env.PHONE_STAY_ON === "1" } = {}) {
  killTimers(shell);
  startTimer(shell, maxMinutes);
  shell("settings put global stay_on_while_plugged_in 7");
  shell("input keyevent KEYCODE_WAKEUP");
  let released = false;
  const release = () => {
    if (released) return;
    released = true;
    killTimers(shell);
    if (stayOn) startTimer(shell, 10);
    else quiet(() => shell(OFF));
  };
  process.once("exit", release); // exit handler 只能做同步的事：shell() 是 execFileSync，可以
  for (const sig of ["SIGINT", "SIGTERM", "SIGBREAK", "SIGHUP"]) {
    process.once(sig, () => {
      release();
      process.exit(130);
    });
  }
  return release;
}

/**
 * 正式站的部署鎖（deploy.ps1 開始時寫 data/deploying.lock、結束刪掉）。部署最後會重啟 Next.js 幾秒，這時打到的頁面是錯誤頁
 * （2026-12-01 全站掃描：別的 session 幾分鐘內部署三次，/ask 剛好在重啟那幾秒，拍到「少々お待ちください」、console 錯誤 9）。
 * 鎖在正式站資料夾：從這支檔案往上找，第一個 .git 是「資料夾」的那層（worktree 的 .git 是檔案）
 */
function deployLockFile() {
  for (let dir = import.meta.dirname; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const git = path.join(dir, ".git");
    if (fs.existsSync(git) && fs.statSync(git).isDirectory()) return path.join(dir, "data", "deploying.lock");
  }
  return null;
}
/** 現在正在部署嗎（超過 30 分鐘的鎖當成上次部署當掉留下的，跟 test-server.js 同一套） */
export function deploying() {
  const lock = deployLockFile();
  return !!lock && fs.existsSync(lock) && Date.now() - fs.statSync(lock).mtimeMs < 30 * 60_000;
}
/** 正在部署就等它做完（最多 15 分鐘），回傳有沒有等。只對正式站有意義：打桌機測試站時呼叫端不要用 */
export async function waitForDeploy() {
  if (!deploying()) return false;
  process.stdout.write("（正式站正在部署，等部署做完再繼續…）");
  for (let i = 0; i < 180 && deploying(); i++) await new Promise((r) => setTimeout(r, 5000));
  await new Promise((r) => setTimeout(r, 3000)); // 重啟完讓 server 先暖一下
  console.log(" 好了");
  return true;
}

/** 包成帶 -s 的 adb／shell，外加幾個共用動作 */
export function device(d) {
  const adb = (...args) => run(["-s", d.id, ...args]);
  const shell = (cmd) => adb("shell", cmd);
  return {
    ...d,
    adb,
    shell,
    prop: (name) => shell(`getprop ${name}`),
    /** 測試期間保持亮著、結束（含出錯、Ctrl+C）關螢幕，見上面的 keepAwake */
    keepAwake: (opts) => keepAwake(shell, opts),
    /** 螢幕亮著、沒停在鎖定畫面。鎖定密碼我不會也不能輸入——鎖著就請使用者解鎖 */
    awake() {
      // Android 16（平板）是 mWakefulness=Awake、Android 11（A21s）是 getWakefulnessLocked()=Awake——只認前者的話 A21s 永遠被當成螢幕關著
      const power = shell("dumpsys power");
      if (!/(?:mWakefulness|getWakefulnessLocked\(\))=Awake/.test(power)) return { ok: false, why: "螢幕是關的" };
      const win = shell("dumpsys window");
      if (/isKeyguardShowing=true|mShowingLockscreen=true|mDreamingLockscreen=true/.test(win)) return { ok: false, why: "停在鎖定畫面" };
      return { ok: true };
    },
    chromeFocused: () => /mCurrentFocus=.*com\.android\.chrome/.test(shell("dumpsys window | grep mCurrentFocus")),
    /**
     * 螢幕上實際送出的影格（SurfaceFlinger），不是網頁主執行緒的 rAF：Android Chrome 的捲動在合成器做，
     * 主執行緒慢的時候畫面不一定卡。
     * 網頁內容在哪一層（2026-11-30 A21s 實測）：chrome://gpu 的 Surface Control 開著時是「com.android.chrome/ChromeChildSurface#0」
     * （捲動 1.5 秒 100 格），「SurfaceView - com.android.chrome/…」那層反而是 0 格；沒有 ChildSurface 才退回 SurfaceView。
     * 用法：const f = dev.frames(); f.clear(); …捲動…; f.read() → { fps, janky, maxMs, frames }
     */
    frames() {
      const layers = shell("dumpsys SurfaceFlinger --list")
        .split(/\r?\n/)
        .map((l) => l.trim());
      const layer = layers.find((l) => l.startsWith("com.android.chrome/ChromeChildSurface")) ?? layers.find((l) => l.startsWith("SurfaceView - com.android.chrome/"));
      if (!layer) return null;
      const q = `'${layer.replaceAll("'", "")}'`;
      return {
        layer,
        clear: () => shell("dumpsys SurfaceFlinger --latency-clear"), // 不帶名稱＝全部清（只是統計用的環狀緩衝，不影響畫面）
        read() {
          const lines = shell(`dumpsys SurfaceFlinger --latency ${q}`).split(/\r?\n/);
          const periodNs = Number(lines[0]) || 16_666_666;
          // 每行：desiredPresent actualPresent frameReady（ns）；還沒顯示的是 INT64_MAX，0 是空的格子。最多留最近 127 格
          const t = lines
            .slice(1)
            .map((l) => l.trim().split(/\s+/).map(Number))
            .filter((a) => a.length === 3 && a[1] > 0 && a[1] < 9e18)
            .map((a) => a[1])
            .toSorted((a, b) => a - b);
          if (t.length < 2) return { frames: t.length, fps: 0, janky: 0, maxMs: 0, stalls: 0 };
          const gaps = t.slice(1).map((x, i) => x - t[i]);
          return {
            frames: t.length,
            fps: Math.round((t.length - 1) / ((t.at(-1) - t[0]) / 1e9)),
            janky: gaps.filter((g) => g > periodNs * 1.5).length,
            maxMs: Math.round(Math.max(...gaps) / 1e6),
            stalls: gaps.filter((g) => g > 50e6).length, // 超過 50ms 沒有新畫面＝眼睛看得出的卡頓（按鈕動畫用這個看：Chrome 沒變化就不出影格，掉格數不準）
            refreshHz: Math.round(1e9 / periodNs),
          };
        },
      };
    },
    /** 拍真的螢幕（含狀態列、Chrome 網址列）。exec-out 直接拿 PNG 位元組，不經過手機上的暫存檔 */
    screencap(file) {
      fs.writeFileSync(file, execFileSync(ADB, ["-s", d.id, "exec-out", "screencap", "-p"], { windowsHide: true, timeout: 30_000, maxBuffer: 64 << 20 }));
    },
    /**
     * 別的程式是不是正連著這台的 Chrome DevTools：找 adb forward 到 chrome_devtools_remote 的 port，再看桌機有沒有 process 跟它 ESTABLISHED。
     * 2026-11-30 實際撞到：另一個 session 正用 tcp:9333 掃 sitemap 147 頁，同時再接上去 connectOverCDP 卡到逾時；
     * 就算接得上，低階手機兩邊互搶 CPU、前景分頁互換（背景分頁的 rAF 會停），量出來的數字也不能用。只留著沒人連的 forward 不算（之前的程式沒清掉）。
     */
    busy() {
      const ports = run(["forward", "--list"])
        .split(/\r?\n/)
        .filter((l) => l.startsWith(`${d.id} `) && l.includes("chrome_devtools_remote"))
        .map((l) => /tcp:(\d+)/.exec(l)?.[1])
        .filter(Boolean);
      if (!ports.length || process.platform !== "win32") return [];
      const net = execFileSync("netstat", ["-ano", "-p", "tcp"], { encoding: "utf8", windowsHide: true });
      const used = [];
      for (const port of ports) {
        const pids = [...net.matchAll(new RegExp(`127\\.0\\.0\\.1:\\d+\\s+127\\.0\\.0\\.1:${port}\\s+ESTABLISHED\\s+(\\d+)`, "g"))].map((m) => Number(m[1]));
        if (pids.length) used.push({ port: Number(port), pids: [...new Set(pids)] });
      }
      return used;
    },
    /** adb forward 到 Chrome 的 DevTools socket（chrome://inspect 同一條路），tcp:0 讓 adb 自己挑空的 port */
    forwardDevtools() {
      const port = Number(adb("forward", "tcp:0", "localabstract:chrome_devtools_remote"));
      return { port, remove: () => quiet(() => adb("forward", "--remove", `tcp:${port}`)) };
    },
    /** adb reverse：手機的 localhost:<port> 接到桌機的 localhost:<port>。不用聽區網、不用開防火牆 */
    reverse(port) {
      adb("reverse", `tcp:${port}`, `tcp:${port}`);
      return { remove: () => quiet(() => adb("reverse", "--remove", `tcp:${port}`)) };
    },
  };
}

/**
 * connectOverCDP 之前先跑：把手機 Chrome 裡「網址是空字串」的分頁導到 about:blank。
 * 2026-11-30 實測：手機上留著一個從沒導航過的空分頁（之前某次 newPage 開了沒用到），Playwright 連上時會等「每個既有分頁的第一次導航」
 * （crPage 的 _firstNonInitialNavigationCommittedPromise），那個分頁永遠不會導航 → connectOverCDP 一直卡到逾時，log 只看得到 <ws connected>。
 * 導到 about:blank 只是讓它有一次真的導航，分頁本來就是空的，不會弄丟東西。
 */
export async function unstickEmptyTabs(port) {
  const tabs = await fetch(`http://localhost:${port}/json/list`, { signal: AbortSignal.timeout(10_000) }).then((r) => r.json());
  const empty = tabs.filter((t) => t.type === "page" && t.url === "" && t.webSocketDebuggerUrl);
  for (const t of empty) {
    await new Promise((resolve) => {
      const ws = new WebSocket(t.webSocketDebuggerUrl);
      const done = () => {
        clearTimeout(timer);
        try {
          ws.close();
        } catch {}
        resolve();
      };
      const timer = setTimeout(done, 5000);
      ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Page.navigate", params: { url: "about:blank" } }));
      ws.onmessage = done;
      ws.onerror = done;
    });
  }
  return empty.length;
}

function quiet(fn) {
  try {
    fn();
  } catch {}
}
