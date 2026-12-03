// 自家雷達「直播用」的飛機位置（2026-11-27，使用者要用 OBS 把 /radar/live 直播到 YouTube）。
//
// 跟 radar.js 的彙總是兩回事：這裡要存「座標」，所以隱私規則寫在前面——
//   1. 位置延遲才放出來（2026-11-27 使用者指定 5 分鐘；11-29 降到 1 分鐘再到 0；2026-12-03 使用者：「/api/radar/live 的座標API做延遲!」改回預設 5 分鐘）。
//      - 公開（沒帶金鑰、金鑰錯）：只回 now - liveDelayMs() 以前的取樣，預設 5 分鐘，`.env.local` 的 RADAR_LIVE_DELAY_MIN 可調（0～30 分鐘）。
//      - OBS 直播要即時：請求帶 header `x-radar-live-key`＝`.env.local` 的 RADAR_LIVE_KEY 才回延遲 0（keyMatches，timing-safe）；金鑰錯一律回延遲版、不回錯誤。
//        畫面網址是 /radar/live?k=<金鑰>，畫面把它放進 header（不放 API 的網址）；server.log 的 ?k= 會被遮掉（redact-url.js）。
//      /api/radar/live 是全站唯一回座標的 API；延遲讓它不能拿來即時追蹤，也很難用來反推接收器的覆蓋範圍。
//   2. 只留最近 KEEP_MS（20 分鐘）的取樣，寫在 data/radar-track.json（不進 git；會進每日備份，內容 20 分鐘就換光）。
//   3. 註冊號（rg）、所屬公司（ow）、製造商等「飛機本身」的資料，只給有正常航班代碼的商用航班；沒班號的（私人機、軍機）一個欄位都不帶。
//   4. 對外的 id 是 HMAC（啟動時隨機金鑰）取 8 碼，不是 ICAO hex；座標粗化到約 100 公尺（2026-11-29 使用者要求：1,000 ft 以下、地面、高度不明的位置也顯示，原本的高度過濾拿掉了）；對外沒有 hex、squawk、訊號強度。
//   5. 畫面的地圖固定在高雄周邊、不以接收器為圓心、不畫距離圈、不標接收器位置（見 RadarLiveScreen.tsx）。
// 離線／飛機 0 架時照樣記（空的取樣），不然畫面不知道「那段時間沒飛機」還是「沒資料」。

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { twDate } = require("./tw-time");
const { AIRPORT_ZH, COUNTRY_ZH } = require("./airport-zh");

const DELAY_MS = 5 * 60_000; // 公開版預設的位置延遲（RADAR_LIVE_DELAY_MIN 沒設就用這個）
const MAX_DELAY_MIN = 30; // 設定值上限：KEEP_MS 跟著變長，取樣數（5 秒一筆）不能超過 MAX_SAMPLES
const WINDOW_MS = 8 * 60_000; // 一次給畫面多久的取樣（5 分鐘軌跡＋2～3 分鐘播放緩衝）
/** 公開版的延遲（ms）：env 的 RADAR_LIVE_DELAY_MIN（分鐘，0～30，可小數），沒設或不合法用預設 5 分鐘 @param {Record<string, string | undefined>} [env] */
function liveDelayMs(env = process.env) {
  const raw = env.RADAR_LIVE_DELAY_MIN;
  if (raw === undefined || raw.trim() === "") return DELAY_MS;
  const min = Number(raw);
  return Number.isFinite(min) && min >= 0 ? Math.round(Math.min(min, MAX_DELAY_MIN) * 60_000) : DELAY_MS;
}
const keepMs = () => Math.max(DELAY_MS, liveDelayMs()) + WINDOW_MS + 60_000;
/**
 * 直播金鑰比對（timing-safe）：兩邊先各自 SHA-256 變一樣長再比，不洩漏長度也不洩漏哪一位不同。
 * 沒設金鑰（expected 空）一律 false——不能「沒設就放行」。
 * @param {unknown} provided @param {string | undefined} expected
 */
function keyMatches(provided, expected) {
  if (typeof provided !== "string" || !provided || !expected) return false;
  const h = (/** @type {string} */ s) => crypto.createHash("sha256").update(s).digest();
  return crypto.timingSafeEqual(h(provided), h(expected));
}
const POS_FRESH_S = 30; // 位置超過 30 秒沒更新的不畫（aircraft.json 會留著舊的）
const MAX_SAMPLES = 700; // 2 秒一筆 × 20 分鐘 = 600
const RECENT_KEEP_MS = 24 * 60 * 60_000; // 剛剛經過的紀錄留 24 小時（半夜沒飛機時，列表還有前一天的班次）
const RECENT_GONE_MS = 60_000; // 最後被看到的時間比「畫面時間」早這麼久，才算「剛剛經過」（還在畫面上的不算）
const CALLSIGN = /^[A-Z]{2,3}\d{1,4}[A-Z]{0,2}$/;

const num = (v, digits = 0) => (typeof v === "number" && Number.isFinite(v) ? Math.round(v * 10 ** digits) / 10 ** digits : null);

/** 一次讀取的結果併進軌跡。prev＝上一份檔案內容（null 也行），回傳新的物件。ok＝接收器正常 */
function recordTrack(prev, sample, now) {
  const keep = (prev && Array.isArray(prev.samples) ? prev.samples : []).filter((s) => now - s.t <= keepMs());
  const ok = Boolean(sample && sample.reachable && sample.rxConnected && !sample.shutdown);
  const ac = ok
    ? (sample.aircraft || [])
        .filter((a) => a && a.hex && typeof a.lat === "number" && typeof a.lon === "number" && (a.seen_pos ?? a.seen ?? 0) <= POS_FRESH_S)
        .map((a) => ({
          h: String(a.hex).toLowerCase(),
          f: String(a.flight || "").trim().toUpperCase(),
          la: num(a.lat, 4),
          lo: num(a.lon, 4),
          al: a.alt === "ground" ? 0 : num(a.alt),
          sp: num(a.speed),
          tr: num(a.track),
          vr: num(a.vert_rate),
        }))
    : [];
  keep.push({ t: now, ok, ac });
  // 「剛剛經過」：每架（有正常呼號、高度夠）最後一次被看到的時間與狀態，留 24 小時、最多 60 筆（超過 20 分鐘的取樣已經丟了，這份另外留）
  const recent = Object.fromEntries(Object.entries((prev && prev.recent) || {}).filter(([, e]) => now - e.t <= RECENT_KEEP_MS));
  // 今天（台灣日期）出現過的商用航班（有正常班號）：recent 只留 60 筆，一天的架次要另外記，才不會漏算。換日就清掉。只存 hex（留在檔案裡，不對外）
  const date = twDate(now);
  const flights = prev && prev.flights && prev.flights.date === date ? { date, h: { ...prev.flights.h } } : { date, h: {} };
  // 沒解出座標的（只收到部分訊號）也算（使用者問「00:55、00:57 的飛機怎麼沒紀錄」）：有正常班號就列進去，只是畫不到地圖上。
  // 高度不限（使用者 2026-11-29 要求低空、地面、高度不明的也顯示）
  for (const a of ok ? sample.aircraft || [] : []) {
    if (!a || !a.hex || (a.seen ?? 0) > POS_FRESH_S * 2) continue;
    const f = String(a.flight || "").trim().toUpperCase();
    if (!CALLSIGN.test(f)) continue;
    const al = a.alt === "ground" ? 0 : num(a.alt);
    recent[String(a.hex).toLowerCase()] = { f, t: now, al, sp: num(a.speed), tr: num(a.track), vr: num(a.vert_rate) };
    flights.h[String(a.hex).toLowerCase()] = 1;
  }
  const recentKept = Object.fromEntries(Object.entries(recent).sort((x, y) => y[1].t - x[1].t).slice(0, 60));
  return { samples: keep.slice(-MAX_SAMPLES), recent: recentKept, flights, best: recordBest(prev && prev.best, keep, now) };
}

// 「今天之最」（2026-12-01，直播閒置輪播的一張卡）：今天（台灣日期）飛最高、地速最快的商用航班。只記班號、數值、時間、hex（hex 留在檔案裡給 API 查機型，不對外）。
// ADS-B 偶爾會有一筆跳針的高度／速度：要連續兩筆取樣都差不多（高度差 ≤ 1,500 ft、速度差 ≤ 25 kt）才算數，也擋掉不合理的值
const BEST_MAX = { al: 51_000, sp: 750 };
const BEST_STEADY = { al: 1500, sp: 25 };
/** @param {any} prevBest @param {{ t: number, ac: { h: string, f: string, al: number | null, sp: number | null }[] }[]} samples 已經含這一筆 @param {number} now */
function recordBest(prevBest, samples, now) {
  const date = twDate(now);
  const best = prevBest && prevBest.date === date ? { ...prevBest } : { date };
  const cur = samples.at(-1);
  const before = samples.at(-2);
  if (!cur || !before) return best;
  const last = new Map(before.ac.map((a) => [a.h, a]));
  for (const a of cur.ac) {
    if (!CALLSIGN.test(a.f)) continue;
    const p = last.get(a.h);
    if (!p) continue;
    for (const key of /** @type {const} */ (["al", "sp"])) {
      const v = a[key];
      const pv = p[key];
      if (v == null || pv == null || v <= 0 || v > BEST_MAX[key] || Math.abs(v - pv) > BEST_STEADY[key]) continue;
      const slot = key === "al" ? "hi" : "fast";
      if (!best[slot] || v > best[slot].v) best[slot] = { f: a.f, v, t: now, h: a.h };
    }
  }
  return best;
}

const toRad = (d) => (d * Math.PI) / 180;
/** 兩點的大圓距離（km） */
function gcKm(la1, lo1, la2, lo2) {
  const a = Math.sin(toRad(la2 - la1) / 2) ** 2 + Math.cos(toRad(la1)) * Math.cos(toRad(la2)) * Math.sin(toRad(lo2 - lo1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

// adsbdb 的航線偶爾是錯的（2026-12-01：UAL838 成田→舊金山 8,228 km 被當成「今天航線最遠」）。
// 航線的大圓路徑要經過地圖中心（高雄）約 1,000 km 以內才採用，不然當成查不到。HVN431 仁川→峴港偏離直線約 620 km 是正常的
const ROUTE_NEAR_KM = 1000;
const MAP_CENTER = { la: 22.627, lo: 120.301 };
/** 航線（兩端機場的大圓路徑）離地圖中心最近多少 km；沿路徑取 80 段，誤差遠小於門檻 */
function routeMinKm(o, d) {
  const v = (la, lo) => [Math.cos(toRad(la)) * Math.cos(toRad(lo)), Math.cos(toRad(la)) * Math.sin(toRad(lo)), Math.sin(toRad(la))];
  const a = v(o.la, o.lo);
  const b = v(d.la, d.lo);
  const w = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
  let min = Infinity;
  for (let i = 0; i <= 80; i++) {
    const f = i / 80;
    const k1 = w < 1e-9 ? 1 - f : Math.sin((1 - f) * w) / Math.sin(w);
    const k2 = w < 1e-9 ? f : Math.sin(f * w) / Math.sin(w);
    const x = a.map((c, j) => k1 * c + k2 * b[j]);
    const la = (Math.atan2(x[2], Math.hypot(x[0], x[1])) * 180) / Math.PI;
    const lo = (Math.atan2(x[1], x[0]) * 180) / Math.PI;
    min = Math.min(min, gcKm(MAP_CENTER.la, MAP_CENTER.lo, la, lo));
  }
  return min;
}

/**
 * 直播閒置輪播「今天之最」卡片的資料：飛最高、地速最快（recordBest）、航線最遠（今天經過的班次裡，起降機場直線距離最長的）。
 * 只有班號、航空公司、機型、數值、起降機場——跟「剛剛經過」列表同一批公開資料，沒有位置。今天什麼都沒有就回 null
 * @param track readTrack(radar-track.json) @param types 機型快取 @param names 對照表 @param routes 航線快取 @param {number} now
 */
function todayBest(track, types, names, routes, now) {
  const date = twDate(now);
  const who = (f, h) => {
    const no = (routeOf(routes, f) || {}).fi || f; // 旅客看的班號（BR145），查不到航線退回無線電呼號，跟畫面其他地方一致
    const airline = (f.match(/^([A-Z]{3})\d/) || [])[1] || null;
    const ty = h && types && types[h] && types[h].t ? types[h].t : null;
    return { f: no, an: airline ? names.airlines[airline] || null : null, tn: ty ? names.types[ty] || ty : null };
  };
  const b = track && track.best && track.best.date === date ? track.best : null;
  const hi = b && b.hi ? { ...who(b.hi.f, b.hi.h), v: b.hi.v } : null;
  const fast = b && b.fast ? { ...who(b.fast.f, b.fast.h), v: b.fast.v } : null;
  let far = null;
  for (const [hex, e] of Object.entries((track && track.recent) || {})) {
    if (twDate(e.t) !== date || !CALLSIGN.test(e.f)) continue;
    const rt = routeOf(routes, e.f);
    if (!rt || rt.o.la == null || rt.d.la == null) continue;
    const km = Math.round(gcKm(rt.o.la, rt.o.lo, rt.d.la, rt.d.lo));
    if (!far || km > far.km) far = { ...who(e.f, hex), o: rt.o.i || rt.o.c || rt.o.n, on: rt.o.n, d: rt.d.i || rt.d.c || rt.d.n, dn: rt.d.n, km };
  }
  return hi || fast || far ? { hi, fast, far } : null;
}

// id：HMAC＋每次啟動隨機產生的金鑰（hex 只有 24 位元，單純雜湊可以暴力還原）；金鑰只在記憶體，重啟後 id 換一批（畫面上的尾跡斷一次，無妨）
const SECRET = crypto.randomBytes(16);
/** 飛機本身的公開資料（註冊號、製造商、機型全名、所屬公司、國別）。沒有的欄位不出現。機齡沒做：試過 OpenSky 資料庫，接收器看過的 552 架只有 8 架有出廠年份（台灣、日韓都是 0） */
function detailOf(d) {
  const o = {};
  if (d.r) o.rg = d.r;
  if (d.m) o.mf = d.m;
  if (d.n) o.ft = d.n;
  if (d.o) o.ow = d.o;
  if (d.c) o.cc = d.c;
  return o;
}

/**
 * 航線（radar.js 的 lookupRoutes 查的 data/flight-routes.json）整理成畫面用的小物件：
 * { fi 旅客班號, cs 無線電呼號, o／d: { i IATA, c ICAO, n 中文名（沒有就退回英文城市名）, e 英文名, k 國碼, kn 國名, la, lo, el } }。
 * 只有「班號層級」的資料（機場、航空公司），沒有飛機位置；查不到航線就回 null
 * @param {Record<string, any> | null | undefined} routes @param {string} callsign
 */
function routeOf(routes, callsign) {
  const r = routes && routes[callsign];
  if (!r || r.miss || !r.o || !r.d) return null;
  // 兩端座標都有才查得出路徑；路徑沒經過地圖附近的是錯資料（座標缺的沒辦法驗，照舊放行）
  if (r.o.la != null && r.o.lo != null && r.d.la != null && r.d.lo != null && routeMinKm(r.o, r.d) > ROUTE_NEAR_KM) return null;
  const ap = (a) => ({
    ...(a.i ? { i: a.i } : {}),
    ...(a.c ? { c: a.c } : {}),
    n: (a.i && AIRPORT_ZH[a.i]) || a.m || a.n || a.i || a.c || "",
    ...(a.n ? { e: a.n } : {}),
    ...(a.k ? { k: a.k, kn: COUNTRY_ZH[a.k] || a.k } : {}),
    ...(a.la != null && a.lo != null ? { la: a.la, lo: a.lo } : {}),
    ...(a.el != null ? { el: a.el } : {}),
  });
  return { ...(r.fi ? { fi: r.fi } : {}), ...(r.cs ? { cs: r.cs } : {}), o: ap(r.o), d: ap(r.d) };
}

const idOf = (hex, date) => crypto.createHmac("sha256", SECRET).update(`${hex}|${date}`).digest("hex").slice(0, 8);

const coarse = (v) => Math.round(v * 1000) / 1000; // 對外座標 3 位小數（約 100 公尺）

/**
 * 「剛剛經過」的完整清單（沒切 20 筆）：有正常班號、最後被看到的時間在畫面時間之前、同班號只留最新一筆，新的在前。
 * 已經不在地圖上才算：最後看到超過 RECENT_GONE_MS，或者「只收到部分訊號、一直沒有座標」的（不在最新一筆取樣的地圖上，不然它既不在地圖、也不在列表，觀眾看不到）。
 * 畫面的列表、「上一班」、閒置輪播的「上一架經過」都用這一份，三個數字才不會互相矛盾
 * @returns {[string, any][]} [hex, 紀錄]
 */
function passedEntries(track, cutoff) {
  const samples = track && Array.isArray(track.samples) ? track.samples : [];
  const last = samples.filter((s) => s.t <= cutoff).at(-1);
  const onMap = new Set(last && cutoff - last.t < POS_FRESH_S * 1000 ? last.ac.map((a) => a.h) : []);
  const seenF = new Set();
  return Object.entries((track && track.recent) || {})
    .filter(([hex, e]) => e.t <= cutoff && CALLSIGN.test(e.f) && (e.t <= cutoff - RECENT_GONE_MS || !onMap.has(hex)))
    .sort((x, y) => y[1].t - x[1].t)
    .filter(([, e]) => (seenF.has(e.f) ? false : (seenF.add(e.f), true)));
}

/** 今天（台灣日期）出現過幾班有正常班號的商用航班。剛部署當天 flights 只從部署後開始記，所以跟 recent 裡今天的班次取較大的 */
function todayFlightCount(track, now) {
  const date = twDate(now);
  const inRecent = Object.values((track && track.recent) || {}).filter((e) => CALLSIGN.test(e.f) && twDate(e.t) === date).length;
  return Math.max(inRecent, track && track.flights && track.flights.date === date ? Object.keys(track.flights.h).length : 0);
}

/**
 * 給 /radar/live 畫面的資料：只含 now - delayMs 以前的取樣（delayMs 預設＝公開版延遲；有金鑰的直播畫面由呼叫端傳 0）。
 * @param track  readState(radar-track.json)
 * @param types  機型快取（hex → { t }），可 null
 * @param names  { airlines: {CAL:"中華航空"}, types: {A321:"A321"} }（radar.js 的對照表）
 * @param {Record<string, any> | null} [routes] 航線快取（班號 → 航線，見 routeOf），可省略
 */
function buildFrame(track, types, names, now, routes = null, delayMs = liveDelayMs()) {
  const cutoff = now - delayMs;
  const date = twDate(now);
  // 最近 2 分鐘留完整取樣（5 秒一筆，動畫用），更早的每 3 筆留 1 筆（只拿來畫尾跡）
  const samples = (track && Array.isArray(track.samples) ? track.samples : [])
    .filter((s) => s.t <= cutoff && s.t >= cutoff - WINDOW_MS)
    .filter((s, i) => cutoff - s.t <= 120_000 || i % 3 === 0);
  const info = {};
  const out = samples.map((s) => ({
    t: s.t,
    ok: s.ok,
    p: s.ac.map((a) => {
      const id = idOf(a.h, date);
      const airline = (a.f.match(/^([A-Z]{3})\d{1,4}[A-Z]{0,2}$/) || [])[1] || null;
      const ty = types && types[a.h] && types[a.h].t ? types[a.h].t : null;
      const d = (types && types[a.h]) || {};
      info[id] = {
        f: /^[A-Z]{2,3}\d{1,4}[A-Z]{0,2}$/.test(a.f) ? a.f : "",
        al: airline,
        an: airline ? (names.airlines[airline] || null) : null,
        ty,
        tn: ty ? (names.types[ty] || ty) : null,
        // 詳細資料只給「有正常航班代碼」的商用航班：註冊號跟 hex 一樣是飛機的公開識別碼，私人機的所屬人可能是個人姓名，沒班號的一律不帶
        ...(/^[A-Z]{2,3}\d{1,4}[A-Z]{0,2}$/.test(a.f) ? detailOf(d) : {}),
        ...(CALLSIGN.test(a.f) && routeOf(routes, a.f) ? { rt: routeOf(routes, a.f) } : {}),
      };
      return [id, coarse(a.la), coarse(a.lo), a.al, a.sp, a.tr, a.vr ?? null];
    }),
  }));
  // 剛剛經過（最多 20 班，畫面放得下幾列就顯示幾列；2026-11-30 美編：原本 12 班，1080p 沒飛機時右欄下面空出約 4 列）：最後被看到的時間在畫面時間之前 RECENT_GONE_MS 以上；同班號只留最新一筆
  const recent = passedEntries(track, cutoff)
    .slice(0, 20)
    .map(([hex, e]) => {
      const airline = (e.f.match(/^([A-Z]{3})\d/) || [])[1] || null;
      const ty = types && types[hex] && types[hex].t ? types[hex].t : null;
      return { f: e.f, al: airline, an: airline ? names.airlines[airline] || null : null, ty, tn: ty ? names.types[ty] || ty : null, t: e.t, alt: e.al, sp: e.sp, tr: e.tr, ...detailOf((types && types[hex]) || {}), ...(routeOf(routes, e.f) ? { rt: routeOf(routes, e.f) } : {}) };
    });
  // 「上一班」「今天幾班」：跟上面「剛剛經過」同一個標準（有正常班號的商用航班，含只收到部分訊號、畫不到地圖的），畫面上三個數字才不會互相矛盾。
  // 原本用 radar.js 的 lastAircraftAt／today.unique：那是「任何有收到訊號的飛機」（沒呼號的、軍機、只有 Mode-S 的也算），
  // 所以會出現「上一架 00:42」但列表最新一筆是 64 分鐘前、「今天 3」但列表沒有今天的班次
  const lastFlightAt = passedEntries(track, cutoff)[0]?.[1].t ?? null;
  const todayFlights = todayFlightCount(track, now);
  return { now, delayMs, samples: out, info, recent, lastFlightAt, todayFlights };
}

function readTrack(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/**
 * 寫檔：先寫 .tmp 再改名（API 隨時在讀，不要讀到寫一半的）。
 * 暫存檔名帶 pid：同時有兩個 server.js 在跑（正式站＋沒關雷達的 32xx 測試 server）時共用同一個 .tmp，
 * 一邊改名後另一邊就 ENOENT／EPERM（2026-11-29 server.log 一小時幾十筆 RADAR poll error）
 */
function writeTrack(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value));
  fs.renameSync(tmp, file);
}

module.exports = { passedEntries, todayFlightCount, ROUTE_NEAR_KM, DELAY_MS, liveDelayMs, keyMatches, WINDOW_MS, recordTrack, recordBest, todayBest, buildFrame, routeOf, readTrack, writeTrack, idOf };
