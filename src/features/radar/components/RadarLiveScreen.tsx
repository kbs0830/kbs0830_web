"use client";

import { useEffect, useRef, useState } from "react";
import coast from "@/features/radar/data/radar-map/coast.json";
import aviation from "@/features/radar/data/radar-map/aviation.json";
import counties from "@/features/radar/data/radar-map/counties.json";
import AtcMeter from "./AtcMeter";
import IdleCarousel from "./IdleCarousel";
import RadarPipButton from "./RadarPipButton";
import { twClock, twClockSec, twDateTime, twStamp } from "@/shared/format";

// /radar/live：給 OBS「瀏覽器來源」直播用的全螢幕雷達動畫（2026-11-27，使用者要直播到 YouTube，說明欄導流到網站）。
// 資料：/api/radar/live 每 15 秒一次，公開版是「5 分鐘前」的位置取樣（RADAR_LIVE_DELAY_MIN），網址帶 ?k=金鑰（OBS 用）才是即時；這裡用取樣之間的內插＋速度／航向外推，
// 把 2 秒一筆的資料播成連續的動畫（播放時間＝現在 − 延遲 − 10 秒緩衝，後面沒有取樣的部分用速度外推）。
//
// ⚠️ 隱私（使用者 2026-11-27 同意「粗略位置公開」；2026-11-29 改成延遲 1 分鐘，2026-12-03 公開版改回 5 分鐘、OBS 帶金鑰維持即時，並要求畫出機場與飛航設施、直播地點寫「高雄機場周圍」）：
//   - 地圖固定在高雄周邊，不以接收器為圓心；不畫距離圈、不標接收器、不寫涵蓋範圍
//   - 掃描線的圓心放在高雄市區（不是接收器）
//   - 機場、跑道、導航台是公開的航空資料（OurAirports，公有領域），畫出來；文字不寫行政區、不寫接收器離機場多近

type Row = [id: string, lat: number, lon: number, alt: number | null, speed: number | null, track: number | null, vrate: number | null];
type Ap = { i?: string; c?: string; n: string; e?: string; k?: string; kn?: string; la?: number; lo?: number; el?: number };
type Route = { fi?: string; cs?: string; o: Ap; d: Ap };
type Info = { f: string; al: string | null; an: string | null; ty: string | null; tn: string | null; rg?: string; mf?: string; ft?: string; ow?: string; cc?: string; rt?: Route };
type Frame = {
  now: number;
  delayMs: number;
  samples: { t: number; ok: boolean; p: Row[] }[];
  info: Record<string, Info>;
  recent?: Passed[];
  online: boolean;
  today?: { unique: number; flights?: number; peak: number; airlines: { code: string; name: string; n: number }[] };
  week?: { unique: number; uptime: number | null };
  lastAircraftAt?: number | null;
  /** 最近一班有正常班號的商用航班最後被看到的時間：跟「剛剛經過」同一個標準（lastAircraftAt 是任何訊號都算，會互相矛盾）。今天幾架一律用 today.unique／today.flights（跟網站 /radar 同一個來源） */
  lastFlightAt?: number | null;
  build?: string | null;
  music?: { title: string; artist: string } | null; // 正在播的背景音樂（OBS 才有；沒在播是 null）
};
const isFrame = (x: unknown): x is Frame => {
  if (typeof x !== "object" || x === null) return false;
  const f = x as { now?: unknown; delayMs?: unknown; samples?: unknown; info?: unknown; online?: unknown };
  return typeof f.now === "number" && typeof f.delayMs === "number" && Array.isArray(f.samples) && typeof f.info === "object" && f.info !== null && typeof f.online === "boolean";
};
/** 航線進度：已飛／剩下的直線距離（km，大圓估算）、走了幾成、預計抵達時間（ms 時間戳，慢到不像在飛就沒有） */
type Prog = { done: number; left: number; total: number; frac: number; eta: number | null };
type Shown = { id: string; alt: number | null; sp: number | null; tr: number | null; vr: number | null; info: Info; prog: Prog | null };
type Passed = { f: string; al: string | null; an: string | null; ty: string | null; tn: string | null; t: number; alt: number | null; sp: number | null; tr: number | null; rt?: Route };

// 地圖範圍：高雄周邊（緯度跨約 1.6 度），中心點偏左，右邊留給資訊欄
const LAT0 = 22.75;
const LON0 = 120.55;
const LAT_SPAN = 1.6;
const CITY = { lat: 22.627, lon: 120.301 }; // 高雄市區（掃描線的圓心）
const CITIES: { n: string; lat: number; lon: number }[] = [{ n: "高雄 Kaohsiung", lat: 22.627, lon: 120.301 }]; // 其他城市旁邊已經有機場代碼，不重複標
const TRAIL_MS = 5 * 60_000;
const RWY_SCALE = 2.6;
const MAIN_AIRPORTS = new Set(["RCKH", "RCNN", "RCKU", "RCQC", "RCFN"]); // 畫進場中心線與跑道編號的機場
const COMPASS = ["北", "東北", "東", "東南", "南", "西南", "西", "西北"];
/** 兩點的大圓距離（km） */
function kmBetween(la1: number, lo1: number, la2: number, lo2: number) {
  const r = Math.PI / 180;
  const h = Math.sin(((la2 - la1) * r) / 2) ** 2 + Math.cos(la1 * r) * Math.cos(la2 * r) * Math.sin(((lo2 - lo1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** 畫面上的主要班號：查得到航線就用旅客熟悉的兩碼班號（IT288），否則退回無線電的三碼呼號（TTW288） */
function mainNo(x: { f: string; rt?: Route }): string {
  return x.rt?.fi || x.f;
}
/** 這架現在在航線的哪裡：起飛點到目前位置（已飛）、目前位置到目的地（剩下）；機場座標缺一個就算不出來 */
function progressOf(rt: Route | undefined, lat: number, lon: number, sp: number | null, now: number): Prog | null {
  const o = rt?.o;
  const d = rt?.d;
  if (!o || !d || o.la == null || o.lo == null || d.la == null || d.lo == null) return null;
  const done = kmBetween(o.la, o.lo, lat, lon);
  const left = kmBetween(lat, lon, d.la, d.lo);
  const total = kmBetween(o.la, o.lo, d.la, d.lo);
  const frac = Math.min(1, Math.max(0, done / Math.max(1, done + left)));
  const kmh = sp == null ? 0 : sp * 1.852;
  // 預計抵達＝剩餘距離 ÷ 現在地速：剛起飛／爬升時地速只有巡航的一半，會算出隔天才到，所以低速不給時間
  // （地速 250 kt 以上才算；離目的地 100 km 內已在進場，慢是正常的，120 kt 以上就給）
  const cruising = sp != null && (sp >= 250 || (left <= 100 && sp >= 120));
  return { done, left, total, frac, eta: cruising ? now + (left / kmh) * 3600_000 : null };
}
const compass = (deg: number) => COMPASS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];
/** 地圖上的字：先用底色描一圈邊再填字，壓在海岸線、跑道、別的字上面也讀得出來（2026-11-30 美編：航班標籤原本跟機場名、跑道編號疊成一團） */
// sink：把這段字的範圍記下來（航班資料框要避開它，見 placeLabel）；wgt＝被蓋住有多嚴重（高雄機場的字 3、縣市名 0.5）
function haloText(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, k: number, sink?: Box[], wgt = 1) {
  ctx.save();
  ctx.strokeStyle = "rgba(11,22,32,0.88)";
  ctx.lineWidth = 4 * k;
  ctx.lineJoin = "round";
  ctx.strokeText(text, x, y);
  ctx.restore();
  ctx.fillText(text, x, y);
  if (sink) {
    const m = ctx.measureText(text);
    sink.push({ x0: x - m.actualBoundingBoxLeft - 2 * k, y0: y - m.actualBoundingBoxAscent - 2 * k, x1: x + m.actualBoundingBoxRight + 2 * k, y1: y + m.actualBoundingBoxDescent + 2 * k, w: wgt });
  }
}

/** 畫面上的一塊範圍（CSS px）；w＝被蓋住的嚴重程度 */
type Box = { x0: number; y0: number; x1: number; y1: number; w: number };
const overlap = (a: Box, b: Box) => Math.max(0, Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0)) * Math.max(0, Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0));

/**
 * 航班資料框的位置（2026-12-01 美編，使用者：「都做」）：原本固定在飛機右上，降落小港的飛機一定會壓在跑道、「RWY 09/27」、機場名上。
 * 改成從 8 個位置挑「蓋到最少」的：飛機的右上、右下、左上、左下，再加上同四個方向往外推一格（推遠的畫一條細線連回飛機）。
 * 要避開的：底圖上的字與跑道（staticBoxes）、標題／右欄／左下狀態／網址這些蓋在地圖上的 HTML（domBoxes）、畫面外、別架飛機與已經放好的資料框。
 * 回傳每個候選位置相對於飛機的 (dx, dy) 與分數；分數＝被蓋住的面積 × 嚴重程度＋位置本身的偏好（右上最優先、推遠的最後）
 */
function scoreSpots(px: number, py: number, bw: number, bh: number, k: number, obstacles: Box[], w: number, h: number) {
  const g = 15 * k; // 資料框跟飛機的距離
  const far = 46 * k; // 推遠一格
  const spots: [number, number, number][] = [
    [g, -26 * k, 0], // 右上（原本的位置）
    [-g - bw, -26 * k, 0.02], // 左上
    [g, 10 * k, 0.03], // 右下
    [-g - bw, 10 * k, 0.05], // 左下
    [g, -26 * k - far, 0.18],
    [-g - bw, -26 * k - far, 0.2],
    [g, 10 * k + far, 0.21],
    [-g - bw, 10 * k + far, 0.23],
  ];
  const area = bw * bh;
  return spots.map(([dx, dy, pref]) => {
    const b: Box = { x0: px + dx, y0: py + dy, x1: px + dx + bw, y1: py + dy + bh, w: 1 };
    let s = pref * area;
    for (const o of obstacles) s += overlap(b, o) * o.w;
    // 超出畫面的部分：看不到，跟蓋住一樣糟
    const inside = Math.max(0, Math.min(b.x1, w) - Math.max(b.x0, 0)) * Math.max(0, Math.min(b.y1, h) - Math.max(b.y0, 0));
    s += (area - inside) * 4;
    return { dx, dy, s };
  });
}
const BUFFER_MS = 4_000; // 播放時間再往前一點；取樣最多比播放時間早 30 秒（接收器暫時沒回應時），這段用速度外推
const POLL_MS = 2_000;
const KT_TO_DEG = 1 / 3600 / 60; // 1 節 = 1 海里/小時；1 度緯度 = 60 海里 → 每秒幾度（緯度方向）

const C = {
  bg: "#0b1620",
  land: "#122334",
  line: "rgba(45,90,142,0.9)",
  grid: "rgba(138,160,181,0.07)",
  plane: "#e8f0f8",
  trail: "111,160,216",
  text: "#e8f0f8",
  muted: "#8aa0b5",
};


/** 飛機剪影（朝上，單位約 ±1） */
const PLANE = "M0,-1 L0.14,-0.35 L1,0.15 L1,0.38 L0.14,0.12 L0.1,0.72 L0.38,0.92 L0.38,1 L0,0.9 L-0.38,1 L-0.38,0.92 L-0.1,0.72 L-0.14,0.12 L-1,0.38 L-1,0.15 L-0.14,-0.35 Z";

export default function RadarLiveScreen() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const frameRef = useRef<Frame | null>(null);
  const offsetRef = useRef(0); // 伺服器時間 − 這台時間
  const [frame, setFrame] = useState<Frame | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState<Shown[]>([]);
  const [clock, setClock] = useState<string>("");
  const [focusIdx, setFocusIdx] = useState(0);
  const focusRef = useRef<string | null>(null);
  const passedRef = useRef<HTMLUListElement>(null);
  const idleRef = useRef(false);
  const [passedFit, setPassedFit] = useState(5);
  const buildRef = useRef<string | null>(null);

  // 抓資料
  useEffect(() => {
    let alive = true;
    let ctrl: AbortController | null = null;
    let lastOk = Date.now();
    let fails = 0; // 連續失敗幾次：2 秒一次，連 5 次（10 秒）才顯示離線，一次逾時不閃「離線」（2026-12-02）
    // 自救：連續 40 秒都抓不到資料（伺服器重啟、頁面卡住、舊版程式檔不見），整頁重新載入；兩次重載至少隔 60 秒，免得伺服器沒回來時一直重載。
    // 24 小時掛在 OBS 上沒人看著，不能卡在「離線」或舊畫面出不來（2026-11-29，使用者：「03:44:08 就沒有切換回去」）
    const watchdog = setInterval(() => {
      if (document.hidden || Date.now() - lastOk < 40_000) return;
      let last = 0; // 讀不到（瀏覽器封鎖網站資料）就當 0，照樣重載
      try {
        last = Number(sessionStorage.getItem("live-reload-at") ?? 0);
      } catch {}
      if (Date.now() - last < 60_000) return;
      try {
        sessionStorage.setItem("live-reload-at", String(Date.now()));
      } catch {}
      location.reload();
    }, 10_000);
    const load = async () => {
      if (document.hidden) {
        lastOk = Date.now(); // 分頁在背景不抓資料，不算失聯
        return;
      }
      ctrl?.abort();
      ctrl = new AbortController();
      try {
        // 直播（OBS）網址帶 ?k=金鑰 才拿得到即時位置；金鑰放 header，不放 API 的網址（server.log 才不會有）。沒帶或錯的就是延遲版
        const key = new URLSearchParams(location.search).get("k");
        const res = await fetch("/api/radar/live", { signal: ctrl.signal, cache: "no-store", headers: key ? { "x-radar-live-key": key } : undefined });
        if (!res.ok) throw new Error(String(res.status));
        const f: Frame = await res.json();
        if (!alive) return;
        // 200 但欄位不對（例如 {}）：當成這次沒抓到，走原本的 fails → failed 離線流程（2026-12-06 邊界狀態掃描）
        if (!isFrame(f)) throw new Error("unexpected shape");
        // 部署了新版：OBS 的瀏覽器來源不會自己刷新，這裡偵測到 build 變了就重新載入（隨機等 0～8 秒，免得同時一起重載）
        if (f.build) {
          if (buildRef.current && buildRef.current !== f.build) {
            setTimeout(() => location.reload(), Math.random() * 8000);
          }
          buildRef.current ??= f.build;
        }
        offsetRef.current = f.now - Date.now();
        frameRef.current = f;
        setFrame(f);
        fails = 0;
        setFailed(false);
        lastOk = Date.now();
      } catch {
        if (alive && !ctrl?.signal.aborted && ++fails >= 5) setFailed(true);
      }
    };
    void load();
    const timer = setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
      clearInterval(watchdog);
      ctrl?.abort();
    };
  }, []);

  // 「剛剛經過」沒有上限：依清單區塊的高度算放得下幾列（一列約 2.0em：2026-11-30 手機字級放大後量到實際每列 1.95em，留一點餘裕），放不下的不顯示，不會被切一半或擋到別的東西
  useEffect(() => {
    const el = passedRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const em = parseFloat(getComputedStyle(el).fontSize) || 20;
      setPassedFit(Math.max(0, Math.floor(el.clientHeight / (em * 2.0))));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // 焦點航班每 12 秒換下一架（圈圈與資訊卡都是淡入淡出，不是瞬間切換）
  useEffect(() => {
    const t = setInterval(() => setFocusIdx((i) => i + 1), 12000);
    return () => {
      clearInterval(t);
    };
  }, []);

  // 畫面
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false, desynchronized: true });
    if (!ctx) return;
    let raf = 0;
    let w = 0;
    let h = 0;
    let dpr = 1;
    let land: Path2D | null = null;
    let lastPublish = 0;
    const ringAlpha = new Map<string, number>(); // 每架飛機的焦點圈透明度（0～1）
    // 資料框避讓（見 scoreSpots）：底圖上的字／跑道範圍在 rebuild 時記下；蓋在地圖上的 HTML 每秒量一次
    let staticBoxes: Box[] = [];
    let domBoxes: Box[] = [];
    // 每架的資料框現在的位置（相對飛機，會慢慢滑向目標，不瞬間跳）、目標是第幾個候選、上次換位置的時間
    const spot = new Map<string, { x: number; y: number; i: number; at: number }>();
    const measureDom = () => {
      const root = canvas.parentElement;
      if (!root) return;
      const cr = canvas.getBoundingClientRect();
      domBoxes = [...root.querySelectorAll<HTMLElement>("[data-avoid]")].map((el) => {
        const r = el.getBoundingClientRect();
        return { x0: r.left - cr.left - 6, y0: r.top - cr.top - 6, x1: r.right - cr.left + 6, y1: r.bottom - cr.top + 6, w: 4 };
      });
    };
    // canvas 的 font 不認 CSS 變數，要先讀出實際字型名稱
    const mono = getComputedStyle(canvas).getPropertyValue("--font-mono").trim() || "monospace";

    const proj = (lat: number, lon: number): [number, number] => {
      const ppd = h / LAT_SPAN;
      return [w * 0.38 + (lon - LON0) * ppd * Math.cos((LAT0 * Math.PI) / 180), h * 0.5 - (lat - LAT0) * ppd];
    };
    const buildLand = () => {
      const p = new Path2D();
      for (const ring of coast) {
        ring.forEach(([lon, lat], i) => {
          const [x, y] = proj(lat, lon);
          if (i === 0) p.moveTo(x, y);
          else p.lineTo(x, y);
        });
        p.closePath();
      }
      land = p;
    };
    const ro = new ResizeObserver(() => {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      buildLand();
      rebuild();
      measureDom();
    });
    ro.observe(canvas);

    // 靜態底圖（格線、陸地、縣市界、機場、導航台、城市名）只在尺寸改變時畫一次，每個畫格直接貼上去。
    // 2K60（2560×1440、每秒 60 格）時，如果每格都重畫幾百條路徑與上百個文字，CPU 會先撐不住（2026-11-29，使用者：「目前畫面是 2K60，網站要跟上」）
    let bg: HTMLCanvasElement | null = null;
    let bgBlur: HTMLCanvasElement | null = null; // 閒置時用的「模糊＋壓暗」底圖：預先畫一次，不用每格叫瀏覽器即時模糊整個螢幕（backdrop-filter 在 2K60 很重）
    let idleMix = 0; // 0＝清楚的地圖、1＝完全模糊壓暗；往目標慢慢靠近（約 1 秒）
    let wedge: HTMLCanvasElement | null = null; // 掃描線的扇形：預先畫好，每格只旋轉再貼（旋轉與合成交給顯卡）
    let wedgeH = 0;
    const planePath = new Path2D(PLANE);
    const paintStatic = (ctx: CanvasRenderingContext2D, k: number) => {
      ctx.fillStyle = C.bg;
      ctx.fillRect(0, 0, w, h);
      const L = land;
      if (!L) return;
      // 經緯線（每 0.5 度，很淡）
      ctx.strokeStyle = C.grid;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let lon = 118.5; lon <= 122.5; lon += 0.5) {
        const [x] = proj(LAT0, lon);
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
      }
      for (let lat = 21.5; lat <= 24; lat += 0.5) {
        const [, y] = proj(lat, LON0);
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
      }
      ctx.stroke();

      // 陸地
      ctx.fillStyle = C.land;
      ctx.fill(L);
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1.2 * k;
      ctx.lineJoin = "round";
      ctx.stroke(L);

      // 縣市界線（只畫縣市之間的內部界線，海岸線已經有了；虛線、很淡）＋縣市名
      ctx.strokeStyle = "rgba(138,160,181,0.38)";
      ctx.lineWidth = 1.4 * k;
      ctx.setLineDash([7 * k, 5 * k]);
      ctx.beginPath();
      for (const line of counties.lines) {
        line.forEach(([lon, lat], i) => {
          const [x, y] = proj(lat, lon);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        });
      }
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "rgba(138,160,181,0.5)";
      ctx.font = `${18 * k}px ${mono}`;
      for (const c of counties.labels) {
        const [x, y] = proj(c.la, c.lo);
        haloText(ctx, c.n, x - 27 * k, y, k, staticBoxes, 0.5);
      }

      // 飛航設施：機場。主要機場畫「深色外框＋亮色跑道＋中心線」、跑道編號、向兩端延伸的進場中心線（每 5 海里一個刻度）。
      // 資料是公開的航空資料（OurAirports）；跑道寬度是為了看得見而放大的，不是實際比例
      ctx.lineCap = "butt";
      const nm = h / LAT_SPAN / 60; // 1 海里（1 分緯度）的像素
      for (const ap of aviation.airports) {
        const khh = ap.id === "RCKH";
        const main = MAIN_AIRPORTS.has(ap.id);
        (ap.rwy as [number, number, number, number, string, string, number | null][]).forEach(([la1, lo1, la2, lo2, n1, n2, ft], ri) => {
          let [x1, y1] = proj(la1, lo1);
          let [x2, y2] = proj(la2, lo2);
          if (main) {
            // 這個縮放下 3 公里的跑道只有十幾像素：主要機場把跑道符號以中心為準放大 2.6 倍，才看得出方向與編號
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            [x1, y1, x2, y2] = [mx + (x1 - mx) * RWY_SCALE, my + (y1 - my) * RWY_SCALE, mx + (x2 - mx) * RWY_SCALE, my + (y2 - my) * RWY_SCALE];
          }
          const ang = Math.atan2(y2 - y1, x2 - x1);
          const ux = Math.cos(ang);
          const uy = Math.sin(ang);
          if (main) {
            // 進場中心線：兩端各 15 海里，虛線，每 5 海里一個小刻度
            ctx.strokeStyle = khh ? "rgba(232,240,248,0.30)" : "rgba(138,160,181,0.2)";
            ctx.lineWidth = 1.4 * k;
            ctx.setLineDash([9 * k, 7 * k]);
            ctx.beginPath();
            ctx.moveTo(x1, y1);
            ctx.lineTo(x1 - ux * 15 * nm, y1 - uy * 15 * nm);
            ctx.moveTo(x2, y2);
            ctx.lineTo(x2 + ux * 15 * nm, y2 + uy * 15 * nm);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            for (const d of [5, 10, 15]) {
              for (const sgn of [-1, 1]) {
                const [ex, ey] = sgn < 0 ? [x1, y1] : [x2, y2];
                const cx0 = ex + sgn * ux * d * nm;
                const cy0 = ey + sgn * uy * d * nm;
                ctx.moveTo(cx0 - uy * 6 * k, cy0 + ux * 6 * k);
                ctx.lineTo(cx0 + uy * 6 * k, cy0 - ux * 6 * k);
              }
            }
            ctx.stroke();
          }
          // 跑道本體：深色外框、亮色跑道、中心虛線
          const wOuter = (khh ? 11 : main ? 8 : 6) * k;
          if (main) staticBoxes.push({ x0: Math.min(x1, x2) - wOuter, y0: Math.min(y1, y2) - wOuter, x1: Math.max(x1, x2) + wOuter, y1: Math.max(y1, y2) + wOuter, w: khh ? 3 : 1 });
          ctx.strokeStyle = C.bg;
          ctx.lineWidth = wOuter;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          ctx.strokeStyle = khh ? "rgba(232,240,248,0.95)" : "rgba(138,160,181,0.85)";
          ctx.lineWidth = wOuter - 3 * k;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
          if (khh) {
            ctx.strokeStyle = "rgba(11,22,32,0.7)";
            ctx.lineWidth = 1.2 * k;
            ctx.setLineDash([6 * k, 5 * k]);
            ctx.beginPath();
            ctx.moveTo(x1 + ux * 6 * k, y1 + uy * 6 * k);
            ctx.lineTo(x2 - ux * 6 * k, y2 - uy * 6 * k);
            ctx.stroke();
            ctx.setLineDash([]);
          }
          // 跑道編號（兩端外側）
          if (main && ri === 0) {
            // 平行雙跑道在這個縮放下疊在一起，只標第一組（18L → 18）
            const bare = (n: string) => n.replace(/[LRC]$/, "");
            ctx.fillStyle = khh ? C.text : "rgba(138,160,181,0.85)";
            ctx.font = `600 ${(khh ? 15 : 12) * k}px ${mono}`;
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            haloText(ctx, bare(n1), x1 - ux * 22 * k, y1 - uy * 22 * k, k, staticBoxes, khh ? 3 : 1);
            haloText(ctx, bare(n2), x2 + ux * 22 * k, y2 + uy * 22 * k, k, staticBoxes, khh ? 3 : 1);
            ctx.textAlign = "start";
          }
          if (khh && ft) {
            ctx.fillStyle = C.muted;
            ctx.font = `${13 * k}px ${mono}`;
            haloText(ctx, `RWY ${n1}/${n2} · ${Math.round(ft * 0.3048).toLocaleString("en-US")} m`, (x1 + x2) / 2 - 62 * k, (y1 + y2) / 2 + 52 * k, k, staticBoxes, 3);
          }
        });
        const [ax, ay] = proj(ap.la, ap.lo);
        // 高雄機場的名字：比其他機場亮，但比航班標籤暗一階（2026-11-30 美編：原本跟航班一樣是 600 粗、純白，搶走飛機的焦點）
        ctx.fillStyle = khh ? "rgba(232,240,248,0.72)" : "rgba(138,160,181,0.85)";
        ctx.font = `${khh ? "500 " : ""}${(khh ? 17 : 14) * k}px ${mono}`;
        haloText(ctx, khh ? "高雄國際機場 RCKH / KHH" : ap.id + (ap.iata ? ` · ${ap.iata}` : ""), ax - (khh ? 100 : -12) * k, ay + (khh ? 34 : 16) * k, k, staticBoxes, khh ? 3 : 1);
        if (khh && ap.ft != null) {
          ctx.fillStyle = C.muted;
          ctx.font = `${13 * k}px ${mono}`;
          haloText(ctx, `標高 ${ap.ft} ft`, ax - 100 * k, ay + 72 * k, k, staticBoxes, 3);
        }
      }
      ctx.lineCap = "round";
      ctx.lineWidth = 1.6 * k;
      ctx.strokeStyle = "rgba(111,160,216,0.75)";
      ctx.fillStyle = "rgba(111,160,216,0.7)";
      ctx.font = `${12 * k}px ${mono}`;
      for (const n of aviation.navaids) {
        const [nx, ny] = proj(n.la, n.lo);
        const r = 5.5 * k;
        ctx.beginPath();
        if (n.t === "N") {
          ctx.setLineDash([2 * k, 2 * k]);
          ctx.arc(nx, ny, r, 0, Math.PI * 2);
        } else {
          ctx.setLineDash([]);
          for (let i = 0; i < 6; i++) ctx.lineTo(nx + r * Math.cos((i * Math.PI) / 3), ny + r * Math.sin((i * Math.PI) / 3));
          ctx.closePath();
        }
        ctx.stroke();
        ctx.setLineDash([]);
        if (n.t === "V") haloText(ctx, n.id, nx + 9 * k, ny - 7 * k, k, staticBoxes); // NDB 太密，只畫圖示
      }

      // 城市名
      ctx.font = `${17 * k}px ${mono}`;
      ctx.textBaseline = "middle";
      for (const c of CITIES) {
        const [x, y] = proj(c.lat, c.lon);
        ctx.fillStyle = "rgba(138,160,181,0.55)";
        ctx.beginPath();
        ctx.arc(x, y, 2.2 * k, 0, Math.PI * 2);
        ctx.fill();
        haloText(ctx, c.n, x + 10 * k, y, k, staticBoxes);
      }

    };
    const rebuild = () => {
      const k = h / 1080;
      bg = document.createElement("canvas");
      bg.width = Math.round(w * dpr);
      bg.height = Math.round(h * dpr);
      const bctx = bg.getContext("2d");
      if (bctx) {
        bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        staticBoxes = [];
        paintStatic(bctx, k);
      }
      bgBlur = document.createElement("canvas");
      bgBlur.width = bg.width;
      bgBlur.height = bg.height;
      const blctx = bgBlur.getContext("2d");
      if (blctx) {
        blctx.filter = `blur(${9 * dpr}px) brightness(0.72)`;
        blctx.drawImage(bg, 0, 0);
      }
      // 掃描線扇形：圓心放在高雄市區，很淡、12 秒一圈（原本每格都畫一個全螢幕的圓錐漸層）
      // 2026-11-30：最亮處 0.16 → 0.09。這一大塊每格都在動，YouTube 會把位元率花在它上面，手機 480p 時周圍容易出色塊
      const R = Math.hypot(w, h);
      const theta = Math.PI * 2 * 0.08;
      wedgeH = Math.ceil(R * Math.sin(theta)) + 2;
      wedge = document.createElement("canvas");
      wedge.width = Math.ceil(R);
      wedge.height = wedgeH;
      const wctx = wedge.getContext("2d");
      if (wctx && typeof wctx.createConicGradient === "function") {
        const g = wctx.createConicGradient(0, 0, wedgeH);
        g.addColorStop(0, "rgba(45,90,142,0)");
        g.addColorStop(0.92, "rgba(45,90,142,0)");
        g.addColorStop(1, "rgba(111,160,216,0.09)");
        wctx.fillStyle = g;
        wctx.fillRect(0, 0, wedge.width, wedge.height);
      } else {
        wedge = null;
      }
    };

    const draw = (tick: number) => {
      raf = requestAnimationFrame(draw);
      if (!w || !land || !bg) return;
      const k = h / 1080; // 文字、圖示大小跟著畫面高度
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(bg, 0, 0, w, h);
      idleMix += ((idleRef.current ? 1 : 0) - idleMix) * 0.06;
      if (idleMix > 0.01 && bgBlur) {
        ctx.globalAlpha = idleMix;
        ctx.drawImage(bgBlur, 0, 0, w, h);
        ctx.globalAlpha = 1;
      }
      if (wedge) {
        const [sx, sy] = proj(CITY.lat, CITY.lon);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(((tick / 12000) % 1) * Math.PI * 2 - Math.PI * 0.5);
        ctx.drawImage(wedge, 0, -wedgeH);
        ctx.restore();
      }
      ctx.textBaseline = "middle";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // 飛機
      const f = frameRef.current;
      const now = Date.now() + offsetRef.current;
      const P = now - (f?.delayMs ?? 60_000) - BUFFER_MS;
      const list: Shown[] = [];
      const planes: Box[] = []; // 每架飛機圖示的範圍（別架的資料框要避開）
      const labels: { id: string; px: number; py: number; no: string; line2: string }[] = [];
      const seen = new Set<string>();
      if (f && f.samples.length) {
        const ids = new Set<string>();
        for (const s of f.samples) for (const r of s.p) ids.add(r[0]);
        for (const id of ids) {
          // 這架在每個取樣的位置（沒有就跳過那一筆）
          const pts: { t: number; lat: number; lon: number; row: Row }[] = [];
          for (const s of f.samples) {
            const r = s.p.find((x) => x[0] === id);
            if (r) pts.push({ t: s.t, lat: r[1], lon: r[2], row: r });
          }
          let i = -1;
          for (let j = 0; j < pts.length; j++) if (pts[j].t <= P) i = j;
          if (i < 0) continue; // 播放時間還沒輪到它
          const a = pts[i];
          const b = pts[i + 1];
          let lat: number;
          let lon: number;
          if (b && b.t - a.t < 90_000) {
            const u = Math.min(1, Math.max(0, (P - a.t) / (b.t - a.t)));
            lat = a.lat + (b.lat - a.lat) * u;
            lon = a.lon + (b.lon - a.lon) * u;
          } else {
            // 後面沒有取樣：用速度＋航向外推，最多 75 秒（之後當作飛走了）
            const dt = (P - a.t) / 1000;
            if (dt > 75) continue;
            const [, , , , sp, tr] = a.row;
            const kt = sp ?? 0;
            const rad = (((tr ?? 0) * Math.PI) / 180);
            lat = a.lat + Math.cos(rad) * kt * KT_TO_DEG * dt;
            lon = a.lon + (Math.sin(rad) * kt * KT_TO_DEG * dt) / Math.cos((a.lat * Math.PI) / 180);
          }
          const track = a.row[5] ?? (b ? (Math.atan2((b.lon - a.lon) * Math.cos((a.lat * Math.PI) / 180), b.lat - a.lat) * 180) / Math.PI : 0);
          const info = f.info[id];
          list.push({ id, alt: a.row[3], sp: a.row[4], tr: a.row[5], vr: a.row[6] ?? null, info, prog: progressOf(info?.rt, lat, lon, a.row[4], P) });

          // 尾跡（5 分鐘，越舊越淡）
          const trail = pts.filter((q) => q.t <= P && q.t >= P - TRAIL_MS);
          const xy = trail.map((q) => proj(q.lat, q.lon));
          const [px, py] = proj(lat, lon);
          xy.push([px, py]);
          for (let j = 1; j < xy.length; j++) {
            const age = (P - trail[Math.min(j, trail.length - 1)].t) / TRAIL_MS;
            ctx.strokeStyle = `rgba(${C.trail},${(0.65 * (1 - Math.min(1, age))).toFixed(3)})`;
            ctx.lineWidth = 1.6 * k;
            ctx.beginPath();
            ctx.moveTo(xy[j - 1][0], xy[j - 1][1]);
            ctx.lineTo(xy[j][0], xy[j][1]);
            ctx.stroke();
          }

          if (px < -40 || px > w + 40 || py < -40 || py > h + 40) continue;
          const onGround = a.row[3] === 0;
          ctx.save();
          ctx.translate(px, py);
          ctx.rotate((track * Math.PI) / 180);
          ctx.scale(15 * k, 15 * k); // 2026-11-30 手機：13 → 15（480p 縮到手機上，原本的飛機只剩幾個像素）
          ctx.fillStyle = onGround ? "rgba(232,240,248,0.5)" : C.plane;
          ctx.fill(planePath);
          ctx.restore();
          // 焦點航班：細圈（資訊欄的詳細資料就是這一架）。換焦點時舊的慢慢淡出、新的慢慢淡入（不要瞬間跳）
          const ra = (ringAlpha.get(id) ?? 0) + ((id === focusRef.current ? 1 : 0) - (ringAlpha.get(id) ?? 0)) * 0.06;
          ringAlpha.set(id, ra);
          if (ra > 0.02) {
            ctx.strokeStyle = `rgba(111,160,216,${(0.95 * ra).toFixed(3)})`;
            ctx.lineWidth = 2 * k;
            ctx.beginPath();
            ctx.arc(px, py, 31 * k, 0, Math.PI * 2);
            ctx.stroke();
          }

          planes.push({ x0: px - 13 * k, y0: py - 13 * k, x1: px + 13 * k, y1: py + 13 * k, w: 4 });
          if (info?.f) {
            // 資料框（2026-11-30 美編）：班號＋高度底下墊一塊半透明的深色底，像管制雷達的 data block。
            // 高度跟右欄焦點卡同一個寫法（12,000 ft，有千分位）
            const alt = a.row[3] == null ? "" : onGround ? "地面" : `${(Math.round(a.row[3] / 100) * 100).toLocaleString("en-US")} ft`;
            labels.push({ id, px, py, no: mainNo(info), line2: [alt, info.tn].filter(Boolean).join(" · ") });
          }
        }

        // 資料框放在哪（見 scoreSpots）：等所有飛機都畫好才放，才知道別架飛機在哪；焦點航班先挑位置
        // 字級 2026-11-30 放大（手機看 YouTube：480p 再縮到手機橫放約 0.36 倍，原本 19／16 px 只剩 7／6 px）
        const f1 = `600 ${23 * k}px ${mono}`;
        const f2 = `500 ${19 * k}px ${mono}`;
        const placed: Box[] = [];
        labels.sort((x, y) => Number(y.id === focusRef.current) - Number(x.id === focusRef.current));
        for (const L of labels) {
          ctx.font = f1;
          const w1 = ctx.measureText(L.no).width;
          ctx.font = f2;
          const w2 = L.line2 ? ctx.measureText(L.line2).width : 0;
          const bw = Math.max(w1, w2) + 13 * k;
          const bh = (L.line2 ? 52 : 31) * k;
          const own = (b: Box) => b.x0 === L.px - 13 * k && b.y0 === L.py - 13 * k;
          const obstacles = [...staticBoxes, ...domBoxes, ...planes.filter((b) => !own(b)), ...placed];
          const sc = scoreSpots(L.px, L.py, bw, bh, k, obstacles, w, h);
          let best = 0;
          for (let i = 1; i < sc.length; i++) if (sc[i].s < sc[best].s) best = i;
          // 不要一直換來換去：現在的位置沒有明顯比較差（多蓋到不到資料框 15% 的面積）、或 2 秒內剛換過，就留在原地
          let st = spot.get(L.id);
          if (!st) {
            st = { x: sc[best].dx, y: sc[best].dy, i: best, at: tick };
            spot.set(L.id, st);
          } else if (best !== st.i && sc[st.i].s - sc[best].s > bw * bh * 0.15 && tick - st.at > 2000) {
            st.i = best;
            st.at = tick;
          }
          // 往目標位置慢慢滑過去（約半秒），不瞬間跳
          st.x += (sc[st.i].dx - st.x) * 0.12;
          st.y += (sc[st.i].dy - st.y) * 0.12;
          seen.add(L.id);
          const bx = L.px + st.x;
          const by = L.py + st.y;
          placed.push({ x0: bx - 4 * k, y0: by - 4 * k, x1: bx + bw + 4 * k, y1: by + bh + 4 * k, w: 4 });
          // 推遠的位置：從飛機拉一條細線到資料框最近的邊
          const nx = Math.max(bx, Math.min(L.px, bx + bw));
          const ny = Math.max(by, Math.min(L.py, by + bh));
          const dist = Math.hypot(nx - L.px, ny - L.py);
          if (dist > 24 * k) {
            const ux = (nx - L.px) / dist;
            const uy = (ny - L.py) / dist;
            ctx.strokeStyle = "rgba(138,160,181,0.7)";
            ctx.lineWidth = 1.4 * k;
            ctx.beginPath();
            ctx.moveTo(L.px + ux * 14 * k, L.py + uy * 14 * k);
            ctx.lineTo(nx, ny);
            ctx.stroke();
          }
          ctx.fillStyle = "rgba(11,22,32,0.84)";
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 3 * k);
          ctx.fill();
          ctx.fillStyle = C.text;
          ctx.font = f1;
          ctx.fillText(L.no, bx + 6 * k, by + 15 * k);
          if (L.line2) {
            ctx.fillStyle = C.muted;
            ctx.font = f2;
            ctx.fillText(L.line2, bx + 6 * k, by + 39 * k);
          }
        }
      }
      for (const id of spot.keys()) if (!seen.has(id)) spot.delete(id); // 飛走的不留

      // 資訊欄的內容一秒更新一次就好（不要每個畫格都叫 React 重畫）
      if (tick - lastPublish > 1000) {
        lastPublish = tick;
        list.sort((x, y) => (y.alt ?? -1) - (x.alt ?? -1));
        setShown(list);
        setClock(twClockSec(P));
        measureDom();
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  // 「離線」要看實際資料：frame.online 是看 FR24 餵送程式的狀態（卡在 shutdown、rx 斷線時是 false），但 dump1090 可能還在正常收飛機。
  // 畫面上明明有飛機在動就不算離線（2026-11-29 03:44 實例：右欄已經有航班，地圖卻還停在模糊的離線畫面）；
  // 連網站都連不上（failed）才一律算離線
  const offline = failed || (frame !== null && !frame.online && shown.length === 0);
  const quiet = frame !== null && !offline && shown.length === 0;
  // 閒置（沒有飛機或接收器離線）：背景模糊、拿掉左邊的音量條與圖例，改在中下方輪播四張卡片（見 IdleCarousel）
  const idle = offline || quiet;
  useEffect(() => {
    idleRef.current = idle;
  }, [idle]);
  const named = shown.filter((s) => s.info?.f);
  const focus = named.length ? named[focusIdx % named.length] : null;
  const passed = frame?.recent ?? [];
  const focusId = focus?.id ?? null;
  useEffect(() => {
    focusRef.current = focusId;
  }, [focusId]);

  return (
    <div className="group/live fixed inset-0 z-[200] overflow-hidden" style={{ background: C.bg, color: C.text, fontSize: "calc(100svh / 54)", fontFamily: "var(--font-geist-sans), sans-serif" }}>
      <canvas ref={canvasRef} className="absolute inset-0 size-full" aria-hidden />
      <RadarPipButton bg={C.bg} />

      {/* 空域安靜／離線時地圖會模糊並壓暗：在 canvas 裡用預先模糊好的底圖淡入（見 rebuild／idleMix），標題與右欄在它上面、不受影響 */}

      {/* 文字底下的暗角（2026-11-30 美編）：左上標題、下緣的狀態列與網址原本直接壓在地圖上（嘉義的機場名、跑道編號、蘭嶼都從字後面透出來），
          用兩片靜態漸層把那幾塊地圖壓暗，中間的空域不受影響。純 CSS 漸層、不會動，合成成本跟一張圖一樣 */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background: [
            "radial-gradient(ellipse 52em 16em at 0 0, rgba(11,22,32,0.94) 38%, rgba(11,22,32,0) 100%)",
            "linear-gradient(to top, rgba(11,22,32,0.92) 0, rgba(11,22,32,0.6) 4.5em, rgba(11,22,32,0) 9.5em)",
          ].join(","),
        }}
      />

      {/* 左上：標題。data-avoid＝地圖上的航班資料框要避開這塊（見 scoreSpots） */}
      <div data-avoid className="absolute left-[2.4em] top-[2em]">
        <h1 className="font-serif font-light tracking-[0.08em]" style={{ fontSize: "2.6em", lineHeight: 1.15 }}>
          高雄上空 · 即時飛機雷達
        </h1>
        <p className="mt-[0.5em] font-mono tracking-[0.18em]" style={{ color: C.muted, fontSize: "0.95em" }}>
          KAOHSIUNG ADS-B LIVE RADAR
        </p>
        <p className="mt-[0.35em]" style={{ color: C.muted, fontSize: "1em" }}>
          自己架的接收器（樹莓派＋SDR）· Self-built receiver
        </p>
      </div>

      {/* 左：塔台無線電音量條（網址有 ?audio=1 才啟動，只量音量，見 AtcMeter.tsx） */}
      {/* 有飛機時才看得到；閒置時淡出（一直掛著，不會斷線重連） */}
      <div className="absolute inset-0" style={{ opacity: idle ? 0 : 1, filter: idle ? "blur(6px)" : "none", transition: "opacity 1s ease, filter 1s ease", pointerEvents: "none" }} aria-hidden={idle}>
        <AtcMeter />
      </div>

      {/* 右：統計、焦點航班詳細資料、航班、剛剛經過 */}
      <aside
        data-avoid
        className="absolute right-[2em] top-[2em] bottom-[7.4em] flex w-[29em] flex-col rounded-sm border p-[1.4em]"
        style={{ background: "rgba(14,26,38,0.72)", borderColor: "rgba(255,255,255,0.08)" }}
      >
        <div className="flex items-end justify-between">
          <div>
            <p className="font-mono tracking-[0.18em]" style={{ color: C.muted, fontSize: "0.9em" }}>
              空中 · IN THE AIR
            </p>
            <p className="mt-[0.1em] font-serif font-light leading-none" style={{ fontSize: "3.6em" }}>
              {offline ? "–" : shown.length}
              <span className="ml-[0.2em] font-sans font-light" style={{ color: C.muted, fontSize: "0.3em" }}>
                架
              </span>
            </p>
          </div>
          <div className="flex gap-[1.2em] pb-[0.2em] text-right">
            <div>
              <p className="font-serif font-light leading-none" style={{ fontSize: "1.7em" }}>{frame?.today?.unique ?? "–"}</p>
              <p className="mt-[0.2em]" style={{ color: C.muted, fontSize: "0.85em" }}>今天收到 Today</p>
              <p className="mt-[0.1em]" style={{ color: C.muted, fontSize: "0.7em" }}>航班 {frame?.today?.flights ?? "–"}</p>
            </div>
            <div>
              <p className="font-serif font-light leading-none" style={{ fontSize: "1.7em" }}>{frame?.today?.peak ?? "–"}</p>
              <p className="mt-[0.2em]" style={{ color: C.muted, fontSize: "0.85em" }}>最多 Peak</p>
            </div>
          </div>
        </div>

        {/* 焦點航班：每 12 秒換下一架，地圖上會圈起來 */}
        <p className="mt-[0.9em] border-t pt-[0.6em] font-mono tracking-[0.18em]" style={{ color: C.muted, fontSize: "0.9em", borderColor: "rgba(255,255,255,0.08)" }}>
          焦點航班 · FOCUS{focus ? `　${(focusIdx % named.length) + 1}/${named.length}` : ""}
        </p>
        {focus ? (
          <div key={focus.id} className="enter-fade -mx-[0.9em] mt-[0.5em] rounded-sm px-[0.9em] py-[0.7em]" style={{ background: "rgba(45,90,142,0.18)", border: "1px solid rgba(111,160,216,0.35)", ["--enter-duration" as string]: "1.2s" }}>
            <p className="flex items-baseline justify-between gap-[0.6em]">
              <span className="font-mono font-semibold tabular-nums" style={{ fontSize: "1.55em" }}>
                {mainNo(focus.info)}
                {mainNo(focus.info) !== focus.info.f && (
                  <span className="ml-[0.5em] font-normal" style={{ color: C.muted, fontSize: "0.55em" }}>{focus.info.f}</span>
                )}
              </span>
              <span className="truncate" style={{ color: C.muted, fontSize: "1em" }}>{focus.info.an ?? focus.info.al ?? ""}</span>
            </p>
            {focus.info.rt && <RouteBlock rt={focus.info.rt} prog={focus.prog} />}
            <p className="mt-[0.4em] truncate" style={{ color: C.text, fontSize: "1.05em" }}>
              {typeLine(focus.info)}
              {focus.info.ty && <span className="ml-[0.5em] font-mono" style={{ color: C.muted, fontSize: "0.85em" }}>{focus.info.ty}</span>}
            </p>
            <p className="truncate font-mono" style={{ color: C.muted, fontSize: "0.9em" }}>
              {[focus.info.rg, focus.info.cc, focus.info.ow && focus.info.ow !== focus.info.an ? focus.info.ow : null].filter(Boolean).join(" · ") || "註冊資料查詢中"}
            </p>
            <dl className="mt-[0.6em] grid grid-cols-2 gap-x-[1em] gap-y-[0.45em] [&>div:nth-child(even)]:text-right" style={{ fontSize: "1.05em" }}>
              <Stat label="高度 Alt" value={focus.alt == null ? "–" : `${(Math.round(focus.alt / 100) * 100).toLocaleString("en-US")} ft`} />
              <Stat label={`地速 GS${focus.sp == null ? "" : ` · ${Math.round(focus.sp * 1.852)} km/h`}`} value={focus.sp == null ? "–" : `${focus.sp} kt`} />
              <Stat label="航向 Trk" value={focus.tr == null ? "–" : `${Math.round(focus.tr)}° ${compass(focus.tr)}`} />
              <Stat label="升降 V/S" value={focus.vr == null ? "–" : Math.abs(focus.vr) < 300 ? "→ 平飛 level" : `${focus.vr > 0 ? "↑ 爬升" : "↓ 下降"} ${Math.abs(Math.round(focus.vr / 50) * 50).toLocaleString("en-US")} ft/min`} />
              {focus.info.rt?.cs && <Stat label="無線電呼號 Callsign" value={focus.info.rt.cs} />}
              {focus.info.rt?.d.el != null && <Stat label="目的地海拔 Dest elev" value={`${Math.round(focus.info.rt.d.el * 3.281).toLocaleString("en-US")} ft`} />}
            </dl>
          </div>
        ) : (
          <p className="mt-[0.6em]" style={{ color: C.muted, fontSize: "1em" }}>目前沒有航班 · No flights</p>
        )}

        <p className="mt-[0.9em] border-t pt-[0.6em] font-mono tracking-[0.18em]" style={{ color: C.muted, fontSize: "0.9em", borderColor: "rgba(255,255,255,0.08)" }}>
          剛剛經過 · JUST PASSED
        </p>
        <ul ref={passedRef} className="mt-[0.4em] min-h-0 flex-1 space-y-[0.3em] overflow-hidden">
          {passed.length === 0 ? (
            <li style={{ color: C.muted, fontSize: "0.95em" }}>還沒有紀錄 · None yet</li>
          ) : (
            passed.slice(0, passedFit).map((p) => (
              <li key={p.f} className="enter-fade grid grid-cols-[4.8em_minmax(0,1fr)_auto] items-baseline gap-x-[1em]" style={{ ["--enter-duration" as string]: "1.2s" }}>
                {/* 2026-12-02 三欄對齊：班號（固定 4.8em，放得下 6 字元）｜航線（出發地、箭頭、目的地各固定寬）｜時間靠右。
                    原本航線直接黏在班號後面，班號長度不同（455、OZ708、7C2126）整排起點不齊 */}
                <span className="truncate font-mono font-semibold" style={{ fontSize: "1.1em" }}>{mainNo(p)}</span>
                <span className="min-w-0 truncate" style={{ color: C.muted, fontSize: "0.9em" }}>
                  {p.rt ? (
                    <span className="inline-grid grid-cols-[2.5em_1.4em_2.5em] items-baseline gap-x-[0.5em] font-mono">
                      <span>{p.rt.o.i ?? p.rt.o.c ?? p.rt.o.n}</span>
                      <span className="text-center" aria-hidden>→</span>
                      <span>{p.rt.d.i ?? p.rt.d.c ?? p.rt.d.n}</span>
                    </span>
                  ) : (
                    (p.an ?? p.al ?? "")
                  )}
                </span>
                <span className="font-mono" style={{ color: C.muted, fontSize: "0.9em" }}>{ago(passedAgoMs(frame, p))}</span>
              </li>
            ))
          )}
        </ul>
      </aside>

      {/* 左下：延遲說明＋資料時間 */}
      <div data-avoid className="absolute bottom-[2em] left-[2.4em] font-mono" style={{ color: C.muted, fontSize: "0.95em" }}>
        <p>
          <span className="mr-[0.6em] inline-block size-[0.55em] rounded-full align-middle" style={{ background: offline ? "#8a6d3b" : "#6fa0d8" }} />
          {(frame?.delayMs ?? 0) === 0 ? "即時 · Live" : `畫面延遲約 ${Math.round((frame?.delayMs ?? 0) / 60_000)} 分鐘 · Delayed`}
        </p>
        <p className="mt-[0.3em]">資料時間 {clock || "--:--:--"}（台灣 UTC+8）</p>
        {frame?.music && (
          <p className="mt-[0.3em] max-w-[34em] truncate" style={{ fontSize: "0.85em" }}>
            ♪ {frame.music.title}
            {frame.music.artist ? ` · ${frame.music.artist}` : ""}
          </p>
        )}
        <p className="mt-[0.3em]" style={{ fontSize: "0.85em", opacity: idle ? 0 : 1, transition: "opacity 1s ease, filter 1s ease" }}>
          ━ 跑道 Runway　⬡ 導航台 VOR/TACAN　◌ NDB　┄ 縣市界
        </p>
      </div>

      {/* 閒置時的輪播：小港起飛、小港降落、現在天氣、近三天雷達資料 */}
      <IdleCarousel
        visible={idle}
        headline={offline ? "接收器暫時離線 · Receiver offline" : "空域安靜中 · Quiet skies"}
        subline={
          offline
            ? "會自動重新連線 · Reconnecting automatically"
            : [lastFlightText(frame?.lastFlightAt, frame?.now), quietReason(frame?.now)].filter(Boolean).join(" · ")
        }
      />

      {/* 右下：導流 */}
      <div data-avoid className="absolute bottom-[2em] right-[2em] text-right">
        <p className="font-serif font-light tracking-[0.08em]" style={{ fontSize: "1.9em" }}>www.kbs0830.com/radar</p>
        <p className="mt-[0.2em]" style={{ color: C.muted, fontSize: "0.95em" }}>
          完整統計與怎麼架的，在說明欄連結 · Details in the description
        </p>
      </div>
    </div>
  );
}

/** 「上一班 00:42」：跟右欄「剛剛經過」第一筆同一個時間（有正常班號的商用航班）；不是今天的加「昨天」或月/日，不然半夜看會以為是剛剛 */
function lastFlightText(at: number | null | undefined, now: number | undefined): string | null {
  if (!at || now == null) return null;
  const day = (t: number) => twStamp(t).slice(0, 10);
  if (day(at) === day(now)) return `上一班 ${twClock(at)}`;
  return day(at) === day(now - 86_400_000) ? `上一班 昨天 ${twClock(at)}` : `上一班 ${twDateTime(at)}`;
}

/**
 * 空域安靜時的副標第二句（2026-12-01，使用者：「三個都修」）：原本不分時段都寫「夜間機場有宵禁」，早上 11 點也這樣寫。
 * 小港宵禁 00:00–06:30（公視 2026-07 報導颱風轉降時寫的時段；只有這一個來源，民航局公告沒查到）：這段時間才講宵禁，其他時間說明飛機一來就會切回地圖
 */
function quietReason(now: number | undefined): string {
  if (now == null) return "";
  const [h, m] = twClock(now).split(":").map(Number);
  return h * 60 + m < 6 * 60 + 30 ? "小港機場 0:00–6:30 宵禁，這段時間飛機很少" : "有飛機進入範圍就會自動切回地圖";
}

/** 焦點航班的航線：起降機場（代碼＋中文名＋國家）、進度條、已飛／剩下距離、預計抵達 */
function RouteBlock({ rt, prog }: { rt: Route; prog: Prog | null }) {
  const km = (v: number) => `${Math.round(v).toLocaleString("en-US")} km`;
  return (
    <div className="mt-[0.5em] border-t pt-[0.5em]" style={{ borderColor: "rgba(255,255,255,0.1)" }}>
      <div className="flex items-start justify-between gap-[0.6em]">
        <div className="min-w-0">
          <p className="font-serif font-light leading-none" style={{ fontSize: "1.8em" }}>{rt.o.i ?? rt.o.c ?? "–"}</p>
          <p className="mt-[0.2em] truncate" style={{ fontSize: "1em" }}>{rt.o.n}</p>
          {rt.o.kn && <p className="truncate font-mono" style={{ color: C.muted, fontSize: "0.85em" }}>{rt.o.kn}{rt.o.c ? ` · ${rt.o.c}` : ""}</p>}
        </div>
        <span className="pt-[0.3em]" style={{ color: "#6fa0d8", fontSize: "1.5em" }} aria-hidden>→</span>
        <div className="min-w-0 text-right">
          <p className="font-serif font-light leading-none" style={{ fontSize: "1.8em" }}>{rt.d.i ?? rt.d.c ?? "–"}</p>
          <p className="mt-[0.2em] truncate" style={{ fontSize: "1em" }}>{rt.d.n}</p>
          {rt.d.kn && <p className="truncate font-mono" style={{ color: C.muted, fontSize: "0.85em" }}>{rt.d.kn}{rt.d.c ? ` · ${rt.d.c}` : ""}</p>}
        </div>
      </div>
      {prog && (
        <>
          <div className="relative mt-[0.7em] h-[0.2em] rounded-full" style={{ background: "rgba(255,255,255,0.14)" }}>
            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${(prog.frac * 100).toFixed(1)}%`, background: "#6fa0d8", transition: "width 1s linear" }} />
            <div className="absolute top-1/2 size-[0.7em] -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ left: `${(prog.frac * 100).toFixed(1)}%`, background: C.text, transition: "left 1s linear" }} />
          </div>
          <p className="mt-[0.45em] flex justify-between font-mono" style={{ color: C.muted, fontSize: "0.9em" }}>
            <span>已飛 {km(prog.done)}</span>
            <span>剩 {km(prog.left)}</span>
          </p>
          <p className="font-mono" style={{ color: C.muted, fontSize: "0.85em" }}>
            {prog.eta ? `預計 ${twClock(prog.eta)} 抵達 · ` : ""}全程直線約 {km(prog.total)}
          </p>
        </>
      )}
    </div>
  );
}

/** 「Airbus A321-251NX」：型號沒有製造商就補上；adsbdb 沒有型號就用機型對照表 */
function typeLine(i: Info) {
  const mf = i.mf?.replace(/ (Aircraft|Company|Corporation|Industries|Commercial).*$/i, "");
  if (!i.ft) return i.tn ?? "機型查詢中 · type unknown";
  return mf && !i.ft.toLowerCase().includes(mf.split(" ")[0].toLowerCase()) ? `${mf} ${i.ft}` : i.ft;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt style={{ color: C.muted, fontSize: "0.8em" }}>{label}</dt>
      <dd className="font-mono tabular-nums">{value}</dd>
    </div>
  );
}

/** 這班「最後被看到」到畫面時間過了多久（毫秒） */
function passedAgoMs(frame: Frame | null, p: Passed) {
  return frame ? Math.max(0, frame.now - frame.delayMs - p.t) : 0;
}
const ago = (ms: number) => (ms < 90_000 ? "剛剛" : ms < 90 * 60_000 ? `${Math.round(ms / 60_000)} 分鐘前` : ms < 36 * 3600_000 ? `${Math.round(ms / 3600_000)} 小時前` : `${Math.round(ms / 86400_000)} 天前`);
