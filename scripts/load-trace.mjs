// 載入時主執行緒在忙什麼（2026-12-04）：開一頁、錄 Chrome trace，列出「導覽開始到 LCP」之間主執行緒各類事件各花多少 ms，
// 跟 EvaluateScript 最花時間的 script 檔。load-check.mjs 告訴你「多慢」，這支告訴你「慢在哪」。
// 用法：node scripts/load-trace.mjs [--base https://kbs0830.com] [--path /] [--cpu 4] [--net slow4g|fast4g|none] [--desktop] [--tasks]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "@playwright/test";
import { arg, flag } from "./lib/cli.mjs";

const base = arg("base", "https://kbs0830.com").replace(/\/$/, "");
const p = arg("path", "/");
const cpu = Number(arg("cpu", "4"));
const NET = {
  slow4g: { latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 },
  fast4g: { latency: 170, downloadThroughput: (9 * 1024 * 1024) / 8, uploadThroughput: (1.5 * 1024 * 1024) / 8 },
}[arg("net", "slow4g")];
const desktop = flag("desktop");
const rewrite = arg("rewrite", ""); // 實驗：改寫文件本體（例：--rewrite 'local("Georgia")=>local("Nope")'，=> 前後是 找／換，可用 ;; 分隔多組）
const extraCss = arg("css", ""); // 實驗：載入前注入的樣式（例：--css "*{font-family:Arial!important}"）
// --tasks：另外列出導覽起點到 LCP 後 3 秒內每個 ≥ 50 ms 的主執行緒工作（RunTask），拆成裡面最花時間的事件／script 檔——找「長工作是誰」用（2026-12-12）
const showTasks = flag("tasks");
const vp = desktop ? { width: 1366, height: 768 } : { width: 390, height: 844 };

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "kbs-lt-"));
const context = await chromium.launchPersistentContext(profile, { channel: "chrome", headless: true, viewport: vp, deviceScaleFactor: desktop ? 1 : 2, isMobile: !desktop, hasTouch: !desktop, args: ["--enable-gpu", "--use-angle=d3d11", "--ignore-gpu-blocklist"] });
try {
  const page = await context.newPage();
  await page.route("**/api/web-vitals", (r) => r.fulfill({ status: 204, body: "" }));
  if (extraCss) await page.addInitScript((css) => {
    const add = () => { const st = document.createElement("style"); st.textContent = css; (document.head || document.documentElement).append(st); };
    if (document.head) add(); else new MutationObserver((_, o) => { if (document.head) { o.disconnect(); add(); } }).observe(document.documentElement, { childList: true });
  }, extraCss);
  await page.addInitScript(() => {
    try {
      localStorage.setItem("kbs-not-me", "1");
    } catch {}
    window.__lcp = 0;
    new PerformanceObserver((l) => l.getEntries().forEach((e) => (window.__lcp = e.startTime))).observe({ type: "largest-contentful-paint", buffered: true });
  });
  if (rewrite) {
    const pairs = rewrite.split(";;").map((x) => x.split("=>"));
    await page.route(base + p, async (route) => {
      const res = await route.fetch();
      let body = await res.text();
      for (const [a, b] of pairs) body = body.split(a).join(b ?? "");
      await route.fulfill({ response: res, body });
    });
  }
  const cdp = await context.newCDPSession(page);
  await cdp.send("Network.enable");
  if (NET) await cdp.send("Network.emulateNetworkConditions", { offline: false, ...NET });
  if (cpu > 1) await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpu });
  await cdp.send("Tracing.start", { transferMode: "ReturnAsStream", traceConfig: { includedCategories: ["devtools.timeline", "disabled-by-default-devtools.timeline", "v8.execute", "blink.user_timing", "loading"] } });
  await page.goto(base + p, { waitUntil: "load", timeout: 90_000 });
  await sleep(2500);
  const lcp = await page.evaluate(() => window.__lcp);
  const done = new Promise((resolve) => cdp.once("Tracing.tracingComplete", resolve));
  await cdp.send("Tracing.end");
  const { stream } = await done;
  let json = "";
  for (;;) {
    const c = await cdp.send("IO.read", { handle: stream });
    json += c.base64Encoded ? Buffer.from(c.data, "base64").toString("utf8") : c.data;
    if (c.eof) break;
  }
  const events = JSON.parse(json).traceEvents ?? JSON.parse(json);
  // renderer 主執行緒：找 ResourceSendRequest 的 pid／tid → 取 CrRendererMain
  const nav = events.find((e) => e.name === "navigationStart" || e.name === "NavigationBodyLoader::StartLoadingBody") ?? events.find((e) => e.name === "ResourceSendRequest");
  const mainMeta = events.filter((e) => e.ph === "M" && e.name === "thread_name" && e.args?.name === "CrRendererMain");
  const t0 = events.find((e) => e.name === "navigationStart")?.ts ?? nav?.ts ?? 0;
  const tLcp = t0 + lcp * 1000;
  const agg = new Map();
  const scripts = new Map();
  const interesting = new Set(["ParseHTML", "UpdateLayoutTree", "Layout", "PrePaint", "Paint", "Layerize", "Commit", "FunctionCall", "EvaluateScript", "v8.compile", "V8.CompileCode", "V8.Compile", "FireAnimationFrame", "TimerFire", "RunTask", "ParseAuthorStyleSheet", "HitTest", "IntersectionObserverController::computeIntersections", "RunMicrotasks", "MinorGC", "MajorGC", "V8.GC_MC_BACKGROUND_MARKING", "DecodeImage", "ImageDecodeTask", "FontCachePurge", "V8.DeoptimizeCode"]);
  for (const meta of mainMeta) {
    const evs = events.filter((e) => e.pid === meta.pid && e.tid === meta.tid && e.ph === "X" && e.ts >= t0 && e.ts + e.dur <= tLcp + 1);
    // 取最外層 RunTask 的子事件：用「不被別的 interesting 事件包住」會漏；簡化：只算 name 在 interesting 且 dur 彙總（巢狀會重複，所以另外列 RunTask 總和當上限）
    for (const e of evs) {
      if (!interesting.has(e.name)) continue;
      const a = agg.get(e.name) ?? { n: 0, ms: 0, max: 0 };
      a.n++;
      a.ms += e.dur / 1000;
      a.max = Math.max(a.max, e.dur / 1000);
      agg.set(e.name, a);
      if (e.name === "EvaluateScript" || e.name === "v8.compile" || e.name === "V8.CompileCode") {
        const u = (e.args?.data?.url ?? e.args?.fileName ?? "").split("/").pop().slice(0, 40) || "(inline)";
        const s = scripts.get(`${e.name}:${u}`) ?? 0;
        scripts.set(`${e.name}:${u}`, s + e.dur / 1000);
      }
    }
  }
  for (const meta of mainMeta) {
    const lay = events.filter((e) => e.pid === meta.pid && e.tid === meta.tid && e.ph === "X" && e.name === "Layout" && e.ts >= t0 && e.ts <= tLcp + 1);
    for (const e of lay) console.log(`  Layout @${Math.round((e.ts - t0) / 1000)}ms dur ${Math.round(e.dur / 1000)}ms total=${e.args?.beginData?.totalObjects ?? "?"} dirty=${e.args?.beginData?.dirtyObjects ?? "?"} root=${e.args?.endData?.root?.slice?.(0, 0) ?? ""}`);
  }
  if (showTasks) {
    for (const meta of mainMeta) {
      const all = events.filter((e) => e.pid === meta.pid && e.tid === meta.tid && e.ph === "X" && e.ts >= t0 && e.ts <= tLcp + 3_000_000);
      const fcp = events.find((e) => e.name === "firstContentfulPaint" && e.pid === meta.pid);
      if (fcp) console.log(`  FCP @${Math.round((fcp.ts - t0) / 1000)}ms`);
      for (const t of all.filter((e) => e.name === "RunTask" && e.dur >= 50_000)) {
        const kids = all.filter((e) => e !== t && e.ts >= t.ts && e.ts + e.dur <= t.ts + t.dur && interesting.has(e.name) && e.name !== "RunTask");
        const by = new Map();
        for (const k of kids) {
          const u = k.name === "EvaluateScript" || k.name === "FunctionCall" ? `${k.name}:${(k.args?.data?.url ?? k.args?.data?.functionName ?? "").split("/").pop().slice(0, 30) || "(inline)"}` : k.name;
          by.set(u, (by.get(u) ?? 0) + k.dur / 1000);
        }
        const top = [...by].toSorted((x, y) => y[1] - x[1]).slice(0, 5).map(([k, v]) => `${k} ${v.toFixed(0)}`).join("、");
        console.log(`  長工作 @${Math.round((t.ts - t0) / 1000)}ms ${Math.round(t.dur / 1000)}ms：${top}`);
      }
    }
  }
  console.log(`${p} LCP ${Math.round(lcp)}ms（導覽起點到 LCP 之間，主執行緒；巢狀事件會重複計，RunTask 是上限）`);
  for (const [k, v] of [...agg].toSorted((a, b) => b[1].ms - a[1].ms)) console.log(`  ${k.padEnd(34)} ×${String(v.n).padStart(4)}  合計 ${v.ms.toFixed(0).padStart(5)}ms  最長 ${v.max.toFixed(0)}ms`);
  console.log("  — script（EvaluateScript／compile）最花時間：");
  for (const [k, v] of [...scripts].toSorted((a, b) => b[1] - a[1]).slice(0, 12)) console.log(`    ${v.toFixed(0).padStart(5)}ms ${k}`);
} finally {
  await context.close().catch(() => {});
  fs.rmSync(profile, { recursive: true, force: true });
}
