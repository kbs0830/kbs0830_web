// 桌機「實機」：系統裝的 Chrome（不是 Playwright 內建的 Chromium）＋這台的顯卡，desktop-check.mjs／desktop-interact.mjs 共用
// （2026-12-01，使用者：「手機都可以跑測試了，電腦是不是也可以跑同一套東西？」）。對應手機那邊的 lib/android.mjs：
//
// | 手機（android.mjs）                         | 桌機（這支）                                                      |
// |---------------------------------------------|-------------------------------------------------------------------|
// | adb forward → connectOverCDP 手機上的 Chrome | launchPersistentContext 開系統的 Chrome（獨立設定檔，不碰你自己的） |
// | 螢幕影格：dumpsys SurfaceFlinger             | 螢幕影格：CDP 錄一段 trace，讀 Chrome 合成器每一格的結算            |
// | 觸控：Input.dispatchTouchEvent               | 滑鼠、鍵盤：Input.dispatchMouseEvent／KeyEvent（Playwright 的 mouse／keyboard） |
// | 真的慢 CPU                                   | 這台很快（i7-12700＋RTX 3070）→ `--cpu 4` 用 CDP 把主執行緒放慢 4 倍 |
// | 螢幕要亮著、解鎖；結束關螢幕                 | 不用：預設 headless（沒有視窗、不搶你的滑鼠），`--headed` 才開視窗   |
//
// 為什麼用系統 Chrome：Playwright 內建的 Chromium 少 dxcompiler.dll，WebGPU 拿得到 adapter 但 requestDevice 失敗（見 e2e/hero-webgpu.spec.ts）；
// 而且訪客用的是 Chrome，不是 Chromium。參數跟那支測試一樣（D3D11、開 GPU）。
//
// 設定檔放在 <暫存資料夾>/kbs0830-desktop/chrome-profile，每次沿用：跟手機一樣，不加 --cold 量的是「回訪」（有 HTTP 快取＋service worker）。
// 這台桌機同時是正式站：預設把自己跟 Chrome 降成低優先順序（BelowNormal，子程序會繼承），打正式站時看到部署鎖會等（在 page-check／interact 裡）。

import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { arg, flag } from "./cli.mjs";
import { openTab } from "./page-check.mjs";

const GPU_ARGS = ["--enable-unsafe-webgpu", "--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"];
const FRAME_CATEGORY = "disabled-by-default-devtools.timeline.frame";
const MARK = "__kbs_frames";

/** 桌機專用的命令列參數：--size 1366x768、--cpu 4、--headed、--channel chrome|msedge、--profile <資料夾>、--priority normal */
export function readDesktopOptions() {
  const m = /^(\d{3,4})x(\d{3,4})$/.exec(arg("size", "1366x768"));
  if (!m) throw new Error("--size 要寫成 寬x高，例如 1366x768、1920x1080");
  const cpu = Number(arg("cpu", "1"));
  if (!(cpu >= 1 && cpu <= 20)) throw new Error("--cpu 是放慢幾倍（1＝不放慢，4＝慢筆電）");
  return {
    width: Number(m[1]),
    height: Number(m[2]),
    cpu,
    headed: flag("headed"),
    channel: arg("channel", "chrome"),
    profile: arg("profile", path.join(os.tmpdir(), "kbs0830-desktop", "chrome-profile")),
    lowPriority: arg("priority", "low") !== "normal",
  };
}

/**
 * 開桌機的 Chrome。回傳 { context, info, target, close }：target 就是 page-check／interact 要的裝置那一層。
 * 同一個設定檔同時只能給一個 Chrome 用——另一輪桌機檢查還在跑的話這裡會丟錯（等它跑完，或用 --profile 換一個資料夾）
 */
export async function openDesktop({ width, height, cpu, headed, channel, profile, lowPriority }) {
  if (lowPriority) {
    try {
      os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL); // Windows：子程序（Chrome 跟它的 GPU／renderer）會繼承
    } catch {}
  }
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      channel,
      headless: !headed,
      viewport: { width, height },
      deviceScaleFactor: 1,
      args: [...GPU_ARGS, ...(headed ? [`--window-size=${width},${height + 140}`] : [])],
    });
  } catch (e) {
    const msg = String(e.message ?? e).split("\n")[0];
    throw new Error(
      /ProcessSingleton|already in use|profile.*(in use|lock)|Target page, context or browser has been closed/i.test(msg)
        ? `開不了 Chrome：設定檔 ${profile} 正被另一個 Chrome 用著（另一輪桌機檢查還在跑？）。等它跑完，或加 --profile <別的資料夾>。\n（${msg}）`
        : `開不了系統的 ${channel}：${msg}`,
    );
  }
  const version = context.browser()?.version() ?? "?";
  const info = {
    model: `桌機 ${os.cpus()[0]?.model.trim() ?? "?"}`,
    cores: os.cpus().length,
    ramGB: Math.round(os.totalmem() / 1024 ** 3),
    os: os.version(),
    chrome: version,
    channel,
    headless: !headed,
    viewport: `${width}×${height}`,
    cpuThrottle: cpu,
    priority: lowPriority ? "below-normal" : "normal",
  };
  /** @type {import("./page-check.mjs").PageTarget & import("./interact.mjs").InteractTarget & { cpu: number }} */
  const target = {
    kind: "desktop",
    gesture: "mouse",
    minFontPx: 10,
    heroGpu: true,
    cpu,
    newTab: (ctx) => openTab(ctx),
    frames: async (page, getCdp) => frameTracer(page, await getCdp()),
    // 主執行緒放慢 cpu 倍（合成器、GPU 不受影響，跟真的慢電腦不完全一樣，但水合晚到造成的版面位移、按下去的回應時間看得出來）
    beforeLoad: async (_page, getCdp) => {
      if (cpu > 1) await (await getCdp()).send("Emulation.setCPUThrottlingRate", { rate: cpu });
    },
    input: (page) => desktopInput(page, { width, height }),
  };
  return { context, info, target, close: () => context.close().catch(() => {}) };
}

/**
 * 桌機的「手」：真的滑鼠跟鍵盤事件（Playwright 的 mouse／keyboard 走 CDP Input.dispatchMouseEvent／KeyEvent，會觸發 :hover、pointer 事件）。
 * 跟手機那邊的 h（tap／tapXY）同一個介面，多了 hover、park（把滑鼠移到不會碰到東西的地方）、key、sweep。
 * 不會動到你真的滑鼠游標；headless 時你在用電腦也不會互相干擾
 */
function desktopInput(page, { width, height }) {
  const center = async (loc) => {
    await loc.scrollIntoViewIfNeeded({ timeout: 8000 });
    const b = await loc.boundingBox();
    if (!b) throw new Error("找不到要按的元素（不在畫面上）");
    return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)];
  };
  const h = {
    page,
    scratch: {}, // 步驟自己要記東西（例：Tab 走過哪些元素）放這裡
    async tapXY(x, y) {
      await page.mouse.move(x, y, { steps: 4 });
      await page.mouse.down();
      await sleep(40);
      await page.mouse.up();
    },
    tap: async (loc) => h.tapXY(...(await center(loc))),
    hover: async (loc) => page.mouse.move(...(await center(loc)), { steps: 8 }),
    park: () => page.mouse.move(1, Math.round(height / 2)), // 左邊緣中間：頁面的留白，不會壓在按鈕或連結上
    key: (k) => page.keyboard.press(k),
    /** 滑鼠沿著幾個點（畫面寬高的比例）等速移動，全程約 ms 毫秒 */
    async sweep(points, ms) {
      const px = points.map(([fx, fy]) => [Math.round(width * fx), Math.round(height * fy)]);
      const per = Math.max(1, Math.round(ms / 16 / Math.max(1, px.length - 1)));
      await page.mouse.move(...px[0]);
      for (let i = 1; i < px.length; i++) {
        for (let s = 1; s <= per; s++) {
          await page.mouse.move(px[i - 1][0] + ((px[i][0] - px[i - 1][0]) * s) / per, px[i - 1][1] + ((px[i][1] - px[i - 1][1]) * s) / per);
          await sleep(12);
        }
      }
    },
  };
  return h;
}

/**
 * 螢幕實際送出的影格（桌機版的 SurfaceFlinger）：錄一段 trace，讀 Chrome 合成器的 PipelineReporter——
 * 每一格 vsync 它都會結算一次：畫出來了（PRESENTED）、該畫卻沒畫到（DROPPED，Chrome 自己判定有沒有影響順暢度）、本來就沒東西要更新（NO_UPDATE_DESIRED）。
 * DevTools Performance 面板的 Frames 那一列讀的是同一批事件。
 * 用法跟手機的 dev.frames() 一樣：const f = frameTracer(page, cdp); await f.clear(); …動作…; await f.read()
 * trace 是整個瀏覽器的：開始錄的時候在頁面裡打一個 performance.mark，用它認出這一頁的 renderer process。
 */
export function frameTracer(page, cdp) {
  let recording = false;
  const stop = async () => {
    recording = false;
    const done = new Promise((resolve) => cdp.once("Tracing.tracingComplete", resolve));
    await cdp.send("Tracing.end");
    const { stream } = await done;
    let json = "";
    for (;;) {
      const chunk = await cdp.send("IO.read", { handle: stream });
      json += chunk.base64Encoded ? Buffer.from(chunk.data, "base64").toString("utf8") : chunk.data;
      if (chunk.eof) break;
    }
    await cdp.send("IO.close", { handle: stream }).catch(() => {});
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed : (parsed.traceEvents ?? []);
  };
  return {
    async clear() {
      try {
        if (recording) await stop();
        await cdp.send("Tracing.start", { transferMode: "ReturnAsStream", traceConfig: { includedCategories: [FRAME_CATEGORY, "blink.user_timing"] } });
        recording = true;
        await page.evaluate((m) => performance.mark(m), MARK);
      } catch {
        // 上一頁的 trace 沒收乾淨之類：這一段就不量螢幕影格，其他照跑
      }
    },
    async read() {
      if (!recording) return null;
      try {
        const events = await stop();
        const pid = events.find((e) => e.name === MARK)?.pid;
        return pid ? summarizeFrames(events, pid) : null;
      } catch {
        return null;
      }
    },
  };
}

/**
 * trace 事件 → 跟手機 dev.frames().read() 同樣形狀的數字（純函式，單元測試在 desktop.test.ts）。
 * 同一格 vsync（frame_sequence）通常有兩筆 PipelineReporter（主執行緒那份＋合成器 fork 出來的那份）：只要有一筆畫出來就算畫出來；
 * 沒有任何一筆畫出來、而且 Chrome 判定會影響順暢度（affects_smoothness）的才算掉格。
 * - frames／fps：畫出來的格數、每秒幾格（畫面沒變化時 Chrome 不出影格，按鈕動畫的 fps 參考就好）
 * - janky：掉格數；maxMs：最長一次「中間有掉格」的畫面更新間隔；stalls：這種間隔超過 50ms 的次數（眼睛看得出的卡頓）
 * - refreshHz：vsync 頻率（headless 用計時器模擬，會比螢幕的更新率低一點）
 */
export function summarizeFrames(events, pid) {
  const open = new Map();
  const bySeq = new Map();
  for (const e of events) {
    if (e.name !== "PipelineReporter" || e.pid !== pid) continue;
    const id = e.id2?.local ?? e.id2?.global ?? e.id;
    if (e.ph === "b") open.set(id, e);
    else if (e.ph === "e" && open.has(id)) {
      const b = open.get(id);
      open.delete(id);
      const a = b.args?.frame_reporter ?? b.args?.chrome_frame_reporter ?? {};
      const key = `${a.frame_source}:${a.frame_sequence}`;
      const f = bySeq.get(key) ?? { start: b.ts, end: e.ts, presented: false, dropped: false };
      f.start = Math.min(f.start, b.ts);
      const state = String(a.state ?? "");
      if (state.startsWith("STATE_PRESENTED")) {
        f.end = f.presented ? Math.min(f.end, e.ts) : e.ts; // 兩筆都畫出來：先上螢幕的那一筆算數
        f.presented = true;
      } else if (!f.presented) {
        f.end = Math.max(f.end, e.ts);
        if (state === "STATE_DROPPED" && a.affects_smoothness) f.dropped = true;
      }
      bySeq.set(key, f);
    }
  }
  const all = [...bySeq.values()].toSorted((x, y) => x.start - y.start);
  const presented = all.filter((f) => f.presented);
  if (presented.length < 2) return { frames: presented.length, fps: 0, janky: 0, maxMs: 0, stalls: 0 };
  const steps = all
    .slice(1)
    .map((f, i) => f.start - all[i].start)
    .filter((d) => d > 0)
    .toSorted((x, y) => x - y);
  const periodUs = steps.length ? steps[Math.floor(steps.length * 0.1)] : 16_667; // 取偏小的那一端：模擬的 vsync 只會晚、不會早
  // 「中間有掉格」的更新間隔：上一格畫出來（或本來就沒東西要更新）到下一格畫出來，中間至少掉一格
  const gaps = [];
  let lastEnd = null;
  let droppedSince = false;
  for (const f of all) {
    if (f.presented) {
      if (lastEnd !== null && droppedSince) gaps.push(f.end - lastEnd);
      lastEnd = f.end;
      droppedSince = false;
    } else if (f.dropped) droppedSince = true;
    else if (!droppedSince) lastEnd = f.end; // 沒東西要更新：畫面是最新的
  }
  const span = (presented.at(-1).end - presented[0].end) / 1e6;
  return {
    frames: presented.length,
    fps: span > 0 ? Math.round((presented.length - 1) / span) : 0,
    janky: all.filter((f) => !f.presented && f.dropped).length,
    maxMs: Math.round((gaps.length ? Math.max(...gaps) : periodUs) / 1000),
    stalls: gaps.filter((g) => g > 50_000).length,
    refreshHz: Math.round(1e6 / periodUs),
  };
}
