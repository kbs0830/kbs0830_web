// @ts-check
// 自家雷達 → MQTT 事件（2026-12-15，期末專題；broker 在 lib/mqtt-broker.js，給組員的說明在 docs/mqtt.md）。
//
// lib/radar.js 的輪詢（2 秒一次）每輪呼叫 onTick，這裡判斷要不要發：
//   kbs/radar/status         接收站上線／離線（變了才發，retain）。離線要連續 30 秒讀不到（跟 /radar 的 ONLINE_GRACE_MS 一樣，Pi 的 WiFi 抖一下不算）
//   kbs/radar/stats          每分鐘：現在幾架、今天幾架（不重複）、今天航班數、今天最多同時（retain）
//   kbs/radar/aircraft/new   新出現的飛機（同一架 5 分鐘沒收到才算下一次）。呼號通常晚幾秒才到：等到呼號再發，60 秒還沒有就發 callsign null
//   kbs/radar/emergency      Squawk 7500／7600／7700（連續兩輪都收到才發，避免單筆解碼錯誤；同一架同一個碼 30 分鐘內只發一次；開機第一輪也照發）
//   kbs/radar/khh            小港起飛／降落（radar-phase.js 的同一套規則：階段 takeoff／landing＋跑道航向或航線對得上 RCKH；同一架 30 分鐘內只發一次；
//                            一樣等呼號，最多等到架次開始後 60 秒）
//
// ⚠️ 隱私（接收站在使用者家）：payload **不帶座標、距離、方位、ICAO 識別碼**；高度四捨五入到 1,000 ft（跟 /radar「現在收到的航班」一樣）。
//   座標只准出現在 /api/radar/live（延遲 5 分鐘那份）。改 payload 時 radar-mqtt.test.ts 會檢查沒有 lat／lon／hex 之類的欄位。
// 剛開機（前門重啟）或接收站離線後回來的第一輪：當下天上的飛機、已經判斷成起降的架次只記下來、不發，免得一次噴十幾筆「新飛機」。
"use strict";

const { summarize, airlineOf, AIRLINE_NAMES, TYPE_NAMES } = require("./radar");
const { classifyPhase, inferRunway, khhOperation } = require("./radar-phase");
const { twIso, twDate } = require("./tw-time");

const RECENT_SECONDS = 60; // 跟 radar.js 一樣：seen ≤ 60 秒才算「現在在天上」
const GONE_MS = 5 * 60_000; // 跟 radar-flights.js 的 SESSION_GAP_MS 一樣
const ONLINE_GRACE_MS = 30_000;
const CALLSIGN_WAIT_MS = 60_000;
const REPEAT_MS = 30 * 60_000;
const STATS_MS = 60_000;
const CALLSIGN = /^[A-Z0-9]{2,8}$/;
const EMERGENCY = /** @type {Record<string, string>} */ ({ 7500: "劫機", 7600: "無線電失效", 7700: "一般緊急" });

const TOPIC = /** @type {const} */ ({
  status: "kbs/radar/status",
  stats: "kbs/radar/stats",
  newAircraft: "kbs/radar/aircraft/new",
  emergency: "kbs/radar/emergency",
  khh: "kbs/radar/khh",
});

/** 高度：地面 0、其他四捨五入到 1,000 ft；沒有 null @param {unknown} alt */
function roundAlt(alt) {
  if (alt === "ground") return 0;
  return typeof alt === "number" && Number.isFinite(alt) ? Math.max(0, Math.round(alt / 1000) * 1000) : null;
}

/** @param {unknown} v */
const callsignOf = (v) => {
  const s = String(v ?? "").trim().toUpperCase();
  return CALLSIGN.test(s) ? s : null;
};

/** 呼號、航空公司、機型（共用欄位）。types：識別碼 → { t }（radar.js 的機型快取） @param {string | null} cs @param {string} hex @param {Record<string, any> | undefined} types */
function who(cs, hex, types) {
  const airline = cs ? airlineOf(cs) : null;
  const t = types && types[hex] && types[hex].t ? String(types[hex].t) : null;
  return {
    callsign: cs,
    airline,
    airlineName: airline ? /** @type {Record<string, string>} */ (AIRLINE_NAMES)[airline] || null : null,
    type: t,
    typeName: t ? /** @type {Record<string, string>} */ (TYPE_NAMES)[t] || t : null,
  };
}

/**
 * @param {{ publish: (topic: string, payload: Record<string, any>, o?: { retain?: boolean }) => unknown, log?: (line: string) => void }} p
 */
function createRadarEvents({ publish, log }) {
  /** @type {Map<string, { firstAt: number, lastAt: number, announced: boolean }>} */
  const aircraft = new Map();
  /** @type {Map<string, { n: number, lastAt: number, sentAt: number }>} 識別碼＋squawk */
  const emerg = new Map();
  /** @type {Map<string, number>} 識別碼 → 發過小港起降的時間 */
  const khhSent = new Map();
  /** @type {boolean | null} */
  let online = null;
  let lastOkAt = 0;
  let nextStatsAt = 0;
  let baseline = true; // 下一輪 ok 的讀取只記錄、不發

  /** 發布本身不能讓輪詢出錯 @param {string} topic @param {Record<string, any>} payload @param {boolean} [retain] */
  function emit(topic, payload, retain) {
    try {
      publish(topic, { v: 1, ...payload }, { retain });
    } catch (e) {
      if (log) log(`MQTT publish ${topic} error: ${e && /** @type {any} */ (e).message}`);
    }
  }

  /**
   * @param {{ reachable?: boolean, rxConnected?: boolean, shutdown?: boolean, aircraft?: any[] }} sample
   * @param {number} now
   * @param {{ state?: any, open?: Record<string, any>, types?: Record<string, any>, routes?: Record<string, any> }} ctx
   */
  function onTick(sample, now, ctx = {}) {
    const ok = Boolean(sample.reachable && sample.rxConnected && !sample.shutdown);
    if (ok) lastOkAt = now;
    const isOnline = ok || (lastOkAt > 0 && now - lastOkAt < ONLINE_GRACE_MS);
    if (isOnline !== online) {
      const reason = isOnline ? null : !sample.reachable ? "unreachable" : sample.shutdown ? "shutdown" : "receiver-disconnected";
      emit(TOPIC.status, { online: isOnline, reason, since: twIso(now), t: now }, true);
      if (online !== null && log) log(`MQTT radar status → ${isOnline ? "online" : `offline (${reason})`}`);
      if (!isOnline) baseline = true; // 回來的第一輪不要把當下天上的全部當新飛機
      online = isOnline;
    }

    if (now >= nextStatsAt && ctx.state) {
      nextStatsAt = now + STATS_MS;
      const s = summarize(ctx.state, now);
      if (s.configured && s.today) {
        emit(TOPIC.stats, {
          online: isOnline,
          aircraftNow: s.aircraftNow,
          today: { date: twDate(now), unique: s.today.unique, flights: s.today.flights, peak: s.today.peak },
          at: twIso(now),
          t: now,
        }, true);
      }
    }

    const types = ctx.types;
    const current = ok ? (sample.aircraft || []).filter((a) => a && a.hex && (a.seen ?? 0) <= RECENT_SECONDS) : [];
    const quiet = baseline;
    if (ok) baseline = false;

    // 新飛機
    for (const a of current) {
      const hex = String(a.hex).toLowerCase();
      let e = aircraft.get(hex);
      if (!e || now - e.lastAt > GONE_MS) {
        e = { firstAt: now - Math.round((a.seen ?? 0) * 1000), lastAt: now, announced: quiet };
        aircraft.set(hex, e);
      }
      e.lastAt = now;
      if (e.announced) continue;
      const cs = callsignOf(a.flight);
      if (!cs && now - e.firstAt < CALLSIGN_WAIT_MS) continue;
      e.announced = true;
      const s = ctx.open && ctx.open[hex];
      emit(TOPIC.newAircraft, { ...who(cs, hex, types), alt: roundAlt(a.alt), phase: s ? classifyPhase(s) || null : null, at: twIso(e.firstAt), t: e.firstAt });
    }

    // 緊急代碼
    const seenNow = new Set();
    for (const a of current) {
      const sq = String(a.squawk ?? "").trim();
      if (!EMERGENCY[sq]) continue;
      const hex = String(a.hex).toLowerCase();
      const key = `${hex}:${sq}`;
      seenNow.add(key);
      const e = emerg.get(key) || { n: 0, lastAt: 0, sentAt: 0 };
      e.n = now - e.lastAt <= 10_000 ? e.n + 1 : 1; // 連續的輪詢（2 秒一次，容許漏一兩輪）
      e.lastAt = now;
      emerg.set(key, e);
      if (e.n >= 2 && now - e.sentAt > REPEAT_MS) {
        e.sentAt = now;
        const s = ctx.open && ctx.open[hex];
        emit(TOPIC.emergency, { squawk: sq, meaning: EMERGENCY[sq], ...who(callsignOf(a.flight), hex, types), alt: roundAlt(a.alt), phase: s ? classifyPhase(s) || null : null, at: twIso(now), t: now });
      }
    }

    // 小港起降：用 radar-flights.js 正在累積的架次（open）
    if (ctx.open) {
      for (const [hex, s] of Object.entries(ctx.open)) {
        if (!s || now - (s.last || 0) > RECENT_SECONDS * 1000) continue;
        const sent = khhSent.get(hex);
        if (sent && now - sent < REPEAT_MS) continue;
        const phase = classifyPhase(s);
        if (phase !== "takeoff" && phase !== "landing") continue;
        const runway = inferRunway(s, phase);
        const cs = callsignOf(s.flight);
        const route = cs && ctx.routes ? ctx.routes[cs] : null;
        const r = route && !route.miss ? route : null;
        const op = khhOperation(s, phase, runway, r ? { o: r.o && r.o.c, d: r.d && r.d.c } : null);
        if (!op) continue;
        // 呼號常常晚幾秒才到（起飛時第一次收到就在爬升）：等到呼號再發，架次開始 60 秒還沒有就發 null
        if (!cs && now - (s.first || now) < CALLSIGN_WAIT_MS && !quiet) continue;
        khhSent.set(hex, now);
        if (quiet) continue;
        emit(TOPIC.khh, {
          op,
          opZh: op === "departure" ? "起飛" : "降落",
          ...who(cs, hex, types),
          runway: runway || null,
          phase,
          alt: roundAlt(s.alt1),
          from: r && r.o && r.o.i ? r.o.i : null,
          to: r && r.d && r.d.i ? r.d.i : null,
          at: twIso(now),
          t: now,
        });
      }
    }

    // 清掉很久沒收到的
    for (const [hex, e] of aircraft) if (now - e.lastAt > GONE_MS) aircraft.delete(hex);
    for (const [k, e] of emerg) if (!seenNow.has(k) && now - e.lastAt > REPEAT_MS) emerg.delete(k);
    for (const [hex, at] of khhSent) if (now - at > REPEAT_MS) khhSent.delete(hex);
  }

  return { onTick };
}

module.exports = { createRadarEvents, roundAlt, TOPIC, EMERGENCY };
